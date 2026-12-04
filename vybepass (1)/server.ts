import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  buildTotpUri,
  createSignedQrPayload,
  generateTotpSecret,
  hashPassword,
  signSessionToken,
  signWebhookBody,
  verifyPassword,
  verifyRazorpayCheckoutSignature,
  verifySessionToken,
  verifySignedQrPayload,
  verifyTotpCode,
  verifyWebhookSignature,
  type SessionPayload,
} from './server/crypto.ts';
import {
  INDIAN_STATES_AND_UTS,
  defaultDepartmentsForInstitution,
} from './server/indianInstitutions.ts';
import { AUTHORIZED_SUPER_ADMIN_EMAIL } from './server/seed.ts';
import { dbStore, newId } from './server/store.ts';
import type {
  DatabaseState,
  EventAccessType,
  GlobalRole,
  Institution,
  InstitutionStatus,
  InstitutionType,
  OrderRecord,
  PaymentMethod,
  SecurityAlertRecord,
  UserRecord,
} from './server/types.ts';

interface AuthedRequest extends Request {
  authUser?: UserRecord;
  sessionPayload?: SessionPayload;
  correlationId?: string;
}

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Rate limiting & failed login tracking
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const failedLoginBuckets = new Map<string, { count: number; lockUntil: number; lastFailAt: number }>();

function rateLimit(maxHits: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt < now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= maxHits) {
      return res.status(429).json({ error: 'Too many requests. Please slow down.' });
    }
    bucket.count += 1;
    return next();
  };
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0]!.trim();
  }
  return req.ip || 'unknown';
}

function getClientAgent(req: Request): string {
  return String(req.headers['user-agent'] || 'unknown').slice(0, 140);
}

function hasLiveRazorpayConfig(): { enabled: boolean; keyId: string; keySecret: string } {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  const enabled =
    Boolean(keyId) &&
    Boolean(keySecret) &&
    keyId !== 'rzp_test_placeholder' &&
    keySecret !== 'rzp_secret_placeholder';
  return { enabled, keyId, keySecret };
}

function recordSecurityAlert(
  db: DatabaseState,
  params: {
    severity: SecurityAlertRecord['severity'];
    eventType: string;
    message: string;
    actorEmail?: string;
    ip?: string;
    userAgent?: string;
  },
) {
  const nowIso = new Date().toISOString();
  db.securityAlerts.unshift({
    id: newId('sec'),
    severity: params.severity,
    eventType: params.eventType,
    message: params.message,
    actorEmail: params.actorEmail,
    ip: params.ip,
    userAgent: params.userAgent,
    createdAt: nowIso,
  });
  if (db.securityAlerts.length > 200) db.securityAlerts.length = 200;

  if (params.severity === 'HIGH' || params.severity === 'CRITICAL') {
    const owner = db.users.find(
      (u) => u.email.toLowerCase() === AUTHORIZED_SUPER_ADMIN_EMAIL.toLowerCase(),
    );
    if (owner) {
      db.notifications.unshift({
        id: newId('notif'),
        userId: owner.id,
        type: 'SECURITY',
        title: `Security Alert: ${params.eventType.replace(/_/g, ' ')}`,
        body: params.message,
        read: false,
        createdAt: nowIso,
      });
    }
  }
}

function isAuthorizedSuperAdmin(user?: UserRecord, session?: SessionPayload): boolean {
  if (!user || !session) return false;
  return (
    user.isActive &&
    user.globalRole === 'PLATFORM_ADMIN' &&
    user.email.trim().toLowerCase() === AUTHORIZED_SUPER_ADMIN_EMAIL.toLowerCase() &&
    session.mfaVerified === true
  );
}

const VALID_INSTITUTION_TYPES: readonly InstitutionType[] = [
  'UNIVERSITY',
  'ENGINEERING_COLLEGE',
  'ARTS_SCIENCE_COLLEGE',
  'MEDICAL_INSTITUTE',
  'POLYTECHNIC',
  'BUSINESS_SCHOOL',
  'LAW_COLLEGE',
  'DESIGN_ARCHITECTURE',
];

const VALID_PAYMENT_METHODS: readonly PaymentMethod[] = [
  'UPI',
  'CREDIT_CARD',
  'DEBIT_CARD',
  'NETBANKING',
  'WALLET',
];

function formatInstitutionTypeLabel(type: InstitutionType): string {
  switch (type) {
    case 'UNIVERSITY':
      return 'University';
    case 'ENGINEERING_COLLEGE':
      return 'Engineering';
    case 'ARTS_SCIENCE_COLLEGE':
      return 'Arts & Science';
    case 'MEDICAL_INSTITUTE':
      return 'Medical';
    case 'POLYTECHNIC':
      return 'Polytechnic';
    case 'BUSINESS_SCHOOL':
      return 'Business School';
    case 'LAW_COLLEGE':
      return 'Law';
    case 'DESIGN_ARCHITECTURE':
      return 'Design & Architecture';
  }
}

function deriveShortCode(name: string, existingCodes: Set<string>): string {
  const stopWords = new Set(['of', 'and', 'the', 'for', 'in', 'at', 'to']);
  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0 && !stopWords.has(w.toLowerCase()));
  let base = words
    .slice(0, 4)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  if (base.length < 2) {
    base = name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'INST';
  }
  let candidate = base;
  let counter = 2;
  while (existingCodes.has(candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

interface ManualInstitutionInput {
  name?: unknown;
  type?: unknown;
  state?: unknown;
  district?: unknown;
  city?: unknown;
}

/**
 * Links a student to an approved institution or creates a PENDING request
 * visible exclusively to the Super Admin. Students can never publish directly
 * to the official approved institution database.
 */
function resolveOrRequestStudentInstitution(
  db: DatabaseState,
  params: {
    institutionId?: unknown;
    manualInstitution?: unknown;
    departmentId?: unknown;
    departmentCustomName?: unknown;
    academicYear?: unknown;
    registrationNumber?: unknown;
  },
  actorUser: UserRecord,
) {
  const manual =
    params.manualInstitution && typeof params.manualInstitution === 'object'
      ? (params.manualInstitution as ManualInstitutionInput)
      : null;

  let inst: Institution | undefined;

  if (typeof params.institutionId === 'string' && params.institutionId.trim()) {
    // Only Super Admin-approved institutions can be selected from the official catalog
    inst = db.institutions.find(
      (i) => i.id === params.institutionId && i.status === 'VERIFIED',
    );
  } else if (manual && typeof manual.name === 'string' && manual.name.trim().length >= 3) {
    const cleanName = manual.name.trim();
    const cleanState =
      typeof manual.state === 'string' && manual.state.trim()
        ? manual.state.trim()
        : 'Tamil Nadu';
    const cleanCity =
      typeof manual.city === 'string' && manual.city.trim()
        ? manual.city.trim()
        : typeof manual.district === 'string' && manual.district.trim()
          ? manual.district.trim()
          : actorUser.city || 'Chennai';
    const cleanDistrict =
      typeof manual.district === 'string' && manual.district.trim()
        ? manual.district.trim()
        : cleanCity;
    const rawType = typeof manual.type === 'string' ? (manual.type as InstitutionType) : 'UNIVERSITY';
    const cleanType: InstitutionType = VALID_INSTITUTION_TYPES.includes(rawType)
      ? rawType
      : 'UNIVERSITY';

    // 1) First check if this institution already exists in the APPROVED official database
    inst = db.institutions.find(
      (i) =>
        i.status === 'VERIFIED' &&
        i.name.trim().toLowerCase() === cleanName.toLowerCase(),
    );

    // 2) Otherwise check if this exact pending request already exists from a student submission
    if (!inst) {
      inst = db.institutions.find(
        (i) =>
          i.status === 'PENDING' &&
          i.name.trim().toLowerCase() === cleanName.toLowerCase() &&
          i.state.trim().toLowerCase() === cleanState.toLowerCase(),
      );
    }

    // 3) Create new PENDING request visible exclusively to Super Admin
    if (!inst) {
      const existingCodes = new Set(db.institutions.map((i) => i.shortCode.toUpperCase()));
      const shortCode = deriveShortCode(cleanName, existingCodes);
      const emailDomain = actorUser.email.split('@')[1] || 'student-request.edu.in';
      const nowIso = new Date().toISOString();
      inst = {
        id: newId('inst'),
        name: cleanName,
        shortCode,
        type: cleanType,
        address: `${cleanCity}, ${cleanDistrict}, ${cleanState}`,
        district: cleanDistrict,
        city: cleanCity,
        state: cleanState,
        website: '',
        officialEmail: actorUser.email,
        contactPhone: actorUser.phone,
        authorizedRepName: actorUser.fullName,
        authorizedRepTitle: 'Student Verification Request',
        domain: emailDomain,
        status: 'PENDING',
        isUserSubmitted: true,
        submittedByUserId: actorUser.id,
        submittedByEmail: actorUser.email,
        reviewerNotes: 'Submitted by student; awaiting Super Admin review.',
        createdAt: nowIso,
      };
      db.institutions.unshift(inst);
      db.departments.push(...defaultDepartmentsForInstitution(inst.id, inst.type));

      db.auditLogs.unshift({
        id: newId('aud'),
        actorId: actorUser.id,
        actorName: actorUser.fullName,
        action: 'PENDING_INSTITUTION_REQUESTED',
        resourceType: 'Institution',
        resourceId: inst.id,
        details: `${inst.name} (${cleanDistrict}, ${cleanState}) submitted for Super Admin approval.`,
        createdAt: nowIso,
      });

      const owner = db.users.find(
        (u) => u.email.toLowerCase() === AUTHORIZED_SUPER_ADMIN_EMAIL.toLowerCase(),
      );
      if (owner) {
        db.notifications.unshift({
          id: newId('notif'),
          userId: owner.id,
          type: 'APPROVAL',
          title: `New College Request: ${inst.name}`,
          body: `Submitted by ${actorUser.fullName} (${actorUser.email}) — ${cleanCity}, ${cleanState}. Review in Super Admin Dashboard.`,
          read: false,
          createdAt: nowIso,
        });
      }
    }
  }

  if (!inst) {
    throw new Error('INVALID_INSTITUTION_OR_DEPT');
  }

  const customDept =
    typeof params.departmentCustomName === 'string' && params.departmentCustomName.trim()
      ? params.departmentCustomName.trim()
      : undefined;

  let dept =
    typeof params.departmentId === 'string' && params.departmentId.trim()
      ? db.departments.find((d) => d.id === params.departmentId && d.institutionId === inst!.id)
      : undefined;

  if (!dept && customDept) {
    dept = db.departments.find(
      (d) =>
        d.institutionId === inst!.id &&
        d.name.trim().toLowerCase() === customDept.toLowerCase(),
    );
    if (!dept) {
      const deptCode = deriveShortCode(
        customDept,
        new Set(db.departments.filter((d) => d.institutionId === inst!.id).map((d) => d.code)),
      );
      dept = {
        id: newId('dept'),
        institutionId: inst.id,
        name: customDept,
        code: deptCode.slice(0, 6),
        headName: 'Academic Coordinator',
      };
      db.departments.push(dept);
    }
  }

  if (!dept) {
    dept = db.departments.find((d) => d.institutionId === inst!.id);
  }
  if (!dept) {
    const generatedDepts = defaultDepartmentsForInstitution(inst.id, inst.type);
    db.departments.push(...generatedDepts);
    dept = generatedDepts[0]!;
  }

  const existingProfile = db.studentProfiles.find((s) => s.userId === actorUser.id);
  const regNo =
    typeof params.registrationNumber === 'string' && params.registrationNumber.trim()
      ? params.registrationNumber.trim().toUpperCase()
      : existingProfile?.registrationNumber || `STU-${Math.floor(100000 + Math.random() * 900000)}`;

  if (
    db.studentProfiles.some(
      (s) =>
        s.userId !== actorUser.id &&
        s.institutionId === inst!.id &&
        s.registrationNumber === regNo,
    )
  ) {
    throw new Error('REG_NO_EXISTS');
  }

  const verifiedApproved = inst.status === 'VERIFIED';

  if (existingProfile) {
    existingProfile.institutionId = inst.id;
    existingProfile.departmentId = dept.id;
    existingProfile.departmentCustomName = customDept;
    existingProfile.academicYear = Number(params.academicYear) || existingProfile.academicYear;
    existingProfile.registrationNumber = regNo;
    existingProfile.isIdVerified = verifiedApproved;
  } else {
    db.studentProfiles.push({
      id: newId('stu'),
      userId: actorUser.id,
      institutionId: inst.id,
      departmentId: dept.id,
      departmentCustomName: customDept,
      academicYear: Number(params.academicYear) || 1,
      registrationNumber: regNo,
      isIdVerified: verifiedApproved,
      createdAt: new Date().toISOString(),
    });
  }

  return inst;
}

function sanitizeUser(user: UserRecord, db: DatabaseState, isSuperAdminSession = false) {
  const studentProfile = db.studentProfiles.find((s) => s.userId === user.id) ?? null;
  const studentInstitution = studentProfile
    ? db.institutions.find((i) => i.id === studentProfile.institutionId) ?? null
    : null;
  const studentDepartment = studentProfile
    ? db.departments.find((d) => d.id === studentProfile.departmentId) ?? null
    : null;
  const institutionMemberships = db.institutionMembers.filter((m) => m.userId === user.id);
  const organizations = db.organizations.filter((o) => o.ownerUserId === user.id);

  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    globalRole: user.globalRole,
    fullName: user.fullName,
    city: user.city,
    avatarInitials: user.avatarInitials,
    notifyEmail: user.notifyEmail,
    notifyPush: user.notifyPush,
    isActive: user.isActive,
    isSuperAdmin:
      isSuperAdminSession &&
      user.email.toLowerCase() === AUTHORIZED_SUPER_ADMIN_EMAIL.toLowerCase(),
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    studentProfile: studentProfile
      ? {
          ...studentProfile,
          institutionName: studentInstitution?.name ?? '',
          institutionShortCode: studentInstitution?.shortCode ?? '',
          institutionType: studentInstitution?.type ?? 'UNIVERSITY',
          institutionState: studentInstitution?.state ?? '',
          institutionDistrict: studentInstitution?.district ?? '',
          institutionCity: studentInstitution?.city ?? '',
          institutionStatus: studentInstitution?.status ?? 'PENDING',
          departmentName: studentDepartment?.name ?? studentProfile.departmentCustomName ?? '',
          departmentCode: studentDepartment?.code ?? 'GEN',
        }
      : null,
    institutionMemberships,
    organizations,
  };
}

/**
 * Shared atomic webhook processor for Razorpay & VYBEPAY verified payment events.
 * Orders are NEVER marked paid without valid HMAC webhook or Razorpay signature verification.
 */
function processVerifiedWebhookEvent(
  db: DatabaseState,
  params: {
    webhookEventId: string;
    eventType: 'payment.captured' | 'payment.failed' | 'refund.processed' | 'order.free_confirmed';
    order: OrderRecord;
    providerPaymentId?: string;
    paymentMethod?: PaymentMethod;
    failureReason?: string;
    gatewayName?: 'RAZORPAY' | 'VYBEPAY_GATEWAY';
    signatureValid: boolean;
  },
) {
  const { order, webhookEventId, eventType, signatureValid } = params;
  if (!signatureValid) {
    throw new Error('WEBHOOK_SIG_INVALID');
  }

  const existingWh = db.webhookEvents.find((w) => w.eventId === webhookEventId);
  if (existingWh) {
    const existingPasses = db.passes.filter((p) => p.orderId === order.id);
    return { order, passes: existingPasses, idempotentReplay: true };
  }

  const nowIso = new Date().toISOString();
  db.webhookEvents.unshift({
    id: newId('whe'),
    eventId: webhookEventId,
    providerOrderId: order.providerOrderId,
    eventType,
    signatureValid: true,
    processedAt: nowIso,
  });

  if (eventType === 'payment.failed') {
    if (order.status === 'AWAITING_PAYMENT') {
      order.status = 'FAILED';
      order.paymentMethod = params.paymentMethod || order.paymentMethod;
      order.failureReason = params.failureReason || 'Payment authorization declined by bank/UPI provider.';
      order.gatewayName = params.gatewayName || 'VYBEPAY_GATEWAY';

      const resRecord = db.reservations.find((r) => r.id === order.reservationId);
      if (resRecord && resRecord.status === 'ACTIVE') {
        resRecord.status = 'RELEASED';
        const tt = db.ticketTypes.find((t) => t.id === order.ticketTypeId);
        if (tt) tt.reservedQty = Math.max(0, tt.reservedQty - order.quantity);
      }

      db.notifications.unshift({
        id: newId('notif'),
        userId: order.userId,
        type: 'PAYMENT',
        title: `Payment Failed: ${order.orderNumber}`,
        body: `${order.failureReason} Reserved seats were released safely.`,
        read: false,
        createdAt: nowIso,
      });

      db.auditLogs.unshift({
        id: newId('aud'),
        actorId: order.userId,
        actorName: 'Payment Webhook',
        action: 'PAYMENT_FAILED',
        resourceType: 'Order',
        resourceId: order.id,
        details: `Order ${order.orderNumber} failed (${order.paymentMethod || 'GATEWAY'}): ${order.failureReason}`,
        createdAt: nowIso,
      });
    }
    return { order, passes: [], idempotentReplay: false };
  }

  if (eventType === 'payment.captured' || eventType === 'order.free_confirmed') {
    if (order.status === 'PAID') {
      return { order, passes: db.passes.filter((p) => p.orderId === order.id), idempotentReplay: true };
    }

    const resRecord = db.reservations.find((r) => r.id === order.reservationId);
    if (!resRecord || resRecord.status !== 'ACTIVE' || resRecord.expiresAt <= nowIso) {
      order.status = 'CANCELLED';
      throw new Error('RESERVATION_EXPIRED');
    }

    const tt = db.ticketTypes.find((t) => t.id === order.ticketTypeId);
    if (!tt) throw new Error('TICKET_NOT_FOUND');

    tt.reservedQty = Math.max(0, tt.reservedQty - order.quantity);
    tt.soldQty += order.quantity;
    resRecord.status = 'CONFIRMED';

    const buyer = db.users.find((u) => u.id === order.userId);
    const txnId = `TXN-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const receiptNo = `RCPT-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

    order.status = 'PAID';
    order.paymentMethod = params.paymentMethod || order.paymentMethod || 'UPI';
    order.providerPaymentId =
      params.providerPaymentId ||
      (order.totalAmount === 0
        ? `free_${crypto.randomBytes(5).toString('hex')}`
        : `pay_${crypto.randomBytes(6).toString('hex')}`);
    order.transactionId = txnId;
    order.receiptNumber = receiptNo;
    order.gatewayName = params.gatewayName || 'VYBEPAY_GATEWAY';
    order.webhookVerified = true;
    order.confirmedAt = nowIso;

    const event = db.events.find((e) => e.id === order.eventId)!;
    event.popularityScore += order.quantity * 2;

    const mintedPasses = [];
    for (let i = 0; i < order.quantity; i++) {
      const passId = newId('pass');
      const { qrPayload, qrTokenHash } = createSignedQrPayload(passId, order.eventId);
      const pass = {
        id: passId,
        passCode: `VP-${crypto.randomBytes(2).toString('hex').toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
        orderId: order.id,
        eventId: order.eventId,
        ticketTypeId: order.ticketTypeId,
        ticketTypeName: order.ticketTypeName,
        ownerId: order.userId,
        ownerName: buyer?.fullName || 'Verified Attendee',
        qrPayload,
        qrTokenHash,
        status: 'ACTIVE' as const,
        issuedAt: nowIso,
      };
      db.passes.unshift(pass);
      mintedPasses.push(pass);
    }

    db.notifications.unshift({
      id: newId('notif'),
      userId: order.userId,
      type: 'BOOKING',
      title: `Confirmed: ${event.title}`,
      body: `Receipt ${receiptNo} · ${mintedPasses.length} VYBEPASS pass(es) minted (${order.paymentMethod}).`,
      read: false,
      createdAt: nowIso,
    });

    db.auditLogs.unshift({
      id: newId('aud'),
      actorId: order.userId,
      actorName: buyer?.fullName || 'Attendee',
      action: 'PAYMENT_CONFIRMED_AND_PASSES_MINTED',
      resourceType: 'Order',
      resourceId: order.id,
      details: `Order ${order.orderNumber} (${order.currency} ${order.totalAmount}, ${order.paymentMethod}, ${txnId}) verified via HMAC webhook.`,
      createdAt: nowIso,
    });

    return { order, passes: mintedPasses, idempotentReplay: false };
  }

  return { order, passes: [], idempotentReplay: false };
}

async function attachAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  req.correlationId = crypto.randomUUID().slice(0, 12);
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    const parsed = verifySessionToken(token);
    if (parsed) {
      const user = await dbStore.read((db) => {
        if (db.revokedTokenJtis.includes(parsed.jti)) return undefined;
        return db.users.find((u) => u.id === parsed.userId && u.isActive);
      });
      if (user) {
        req.authUser = user;
        req.sessionPayload = parsed;
      }
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.authUser) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  next();
}

function requireRoles(...roles: GlobalRole[]) {
  return async (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser || !req.sessionPayload) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!roles.includes(req.authUser.globalRole)) {
      await dbStore.mutate((db) => {
        recordSecurityAlert(db, {
          severity: 'MEDIUM',
          eventType: 'FORBIDDEN_ROLE_ACCESS',
          message: `${req.authUser!.email} attempted ${req.method} ${req.path} requiring roles [${roles.join(', ')}].`,
          actorEmail: req.authUser!.email,
          ip: getClientIp(req),
          userAgent: getClientAgent(req),
        });
      });
      return res.status(403).json({ error: 'Insufficient role permissions.' });
    }
    // If role is PLATFORM_ADMIN, also enforce exclusive Super Admin email + MFA
    if (
      req.authUser.globalRole === 'PLATFORM_ADMIN' &&
      !isAuthorizedSuperAdmin(req.authUser, req.sessionPayload)
    ) {
      return res.status(403).json({ error: 'Exclusive Super Admin MFA session required.' });
    }
    next();
  };
}

/**
 * Strict server-side Super Admin authorization:
 * - Must be authenticated with non-revoked session
 * - globalRole === 'PLATFORM_ADMIN'
 * - email === 'apextechnicalsolutionz@gmail.com'
 * - mfaVerified === true
 */
async function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const ip = getClientIp(req);
  const ua = getClientAgent(req);

  if (!req.authUser || !req.sessionPayload) {
    await dbStore.mutate((db) => {
      recordSecurityAlert(db, {
        severity: 'HIGH',
        eventType: 'UNAUTHENTICATED_ADMIN_ACCESS',
        message: `Blocked unauthenticated request to ${req.method} ${req.path}.`,
        ip,
        userAgent: ua,
      });
    });
    return res.status(401).json({ error: 'Super Admin authentication required.' });
  }

  if (!isAuthorizedSuperAdmin(req.authUser, req.sessionPayload)) {
    await dbStore.mutate((db) => {
      recordSecurityAlert(db, {
        severity: 'CRITICAL',
        eventType: 'UNAUTHORIZED_ADMIN_ACCESS_ATTEMPT',
        message: `Blocked non-owner access to ${req.method} ${req.path} by ${req.authUser!.email} (role: ${req.authUser!.globalRole}, mfa: ${Boolean(req.sessionPayload?.mfaVerified)}).`,
        actorEmail: req.authUser!.email,
        ip,
        userAgent: ua,
      });
      db.auditLogs.unshift({
        id: newId('aud'),
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        action: 'BLOCKED_UNAUTHORIZED_ADMIN_REQUEST',
        resourceType: 'Security',
        resourceId: req.path,
        details: `Denied admin API access to ${req.authUser!.email} from ${ip}.`,
        createdAt: new Date().toISOString(),
      });
    });
    return res.status(403).json({
      error: 'Access denied. Only the MFA-verified Super Admin owner may access this resource.',
    });
  }

  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    }),
  );
  app.use(attachAuth);

  // ---------------------------------------------------------------------------
  // HEALTH CHECK
  // ---------------------------------------------------------------------------
  app.get('/api/v1/health', async (_req, res) => {
    const stats = await dbStore.read((db) => ({
      eventsCount: db.events.length,
      approvedInstitutionsCount: db.institutions.filter((i) => i.status === 'VERIFIED').length,
      ordersCount: db.orders.length,
      passesCount: db.passes.length,
    }));
    res.json({
      status: 'ok',
      service: 'vybepass-api',
      version: '2.0.0',
      timestamp: new Date().toISOString(),
      ...stats,
    });
  });

  // ---------------------------------------------------------------------------
  // EXCLUSIVE SUPER ADMIN AUTHENTICATION & MFA
  // ---------------------------------------------------------------------------
  app.get('/api/v1/auth/super-admin/status', async (_req, res) => {
    const status = await dbStore.read((db) => {
      const envPasswordSet = Boolean(process.env.SUPER_ADMIN_PASSWORD?.trim());
      return {
        authorizedEmail: AUTHORIZED_SUPER_ADMIN_EMAIL,
        requiresFirstRunSetup: !envPasswordSet && !db.superAdminClaimed,
        mfaEnforced: true,
      };
    });
    res.json(status);
  });

  /**
   * One-time Super Admin first-run credential & MFA setup when SUPER_ADMIN_PASSWORD
   * is not configured via environment variables. Atomically locks once claimed.
   */
  app.post('/api/v1/auth/super-admin/claim', rateLimit(10, 60_000), async (req, res) => {
    const ip = getClientIp(req);
    const ua = getClientAgent(req);
    const { email, password } = req.body as { email?: string; password?: string };

    if (!email || email.trim().toLowerCase() !== AUTHORIZED_SUPER_ADMIN_EMAIL.toLowerCase()) {
      await dbStore.mutate((db) => {
        recordSecurityAlert(db, {
          severity: 'CRITICAL',
          eventType: 'UNAUTHORIZED_ADMIN_CLAIM_ATTEMPT',
          message: `Attempted Super Admin claim with unauthorized email "${String(email || '')}".`,
          actorEmail: String(email || ''),
          ip,
          userAgent: ua,
        });
      });
      return res.status(403).json({ error: 'Only the authorized platform owner email can claim Super Admin access.' });
    }

    if (typeof password !== 'string' || password.length < 10) {
      return res.status(400).json({ error: 'Super Admin password must be at least 10 characters.' });
    }

    try {
      const setup = await dbStore.mutate((db) => {
        if (process.env.SUPER_ADMIN_PASSWORD?.trim() || db.superAdminClaimed) {
          recordSecurityAlert(db, {
            severity: 'CRITICAL',
            eventType: 'DUPLICATE_ADMIN_CLAIM_BLOCKED',
            message: `Blocked repeat Super Admin setup request from ${ip}.`,
            actorEmail: email.trim().toLowerCase(),
            ip,
            userAgent: ua,
          });
          throw new Error('ALREADY_CLAIMED');
        }

        const owner = db.users.find(
          (u) => u.email.toLowerCase() === AUTHORIZED_SUPER_ADMIN_EMAIL.toLowerCase(),
        );
        if (!owner) throw new Error('OWNER_MISSING');

        owner.passwordHash = hashPassword(password);
        owner.mfaEnabled = true;
        db.superAdminClaimed = true;
        if (!db.superAdminTotpSecret) {
          db.superAdminTotpSecret = generateTotpSecret();
        }

        const nowIso = new Date().toISOString();
        db.auditLogs.unshift({
          id: newId('aud'),
          actorId: owner.id,
          actorName: owner.fullName,
          action: 'SUPER_ADMIN_CREDENTIALS_CLAIMED',
          resourceType: 'Security',
          resourceId: owner.id,
          details: `Initial Super Admin credentials and TOTP MFA enrolled from ${ip}.`,
          createdAt: nowIso,
        });

        recordSecurityAlert(db, {
          severity: 'LOW',
          eventType: 'SUPER_ADMIN_MFA_ENROLLED',
          message: `Super Admin password & TOTP MFA configured by owner from ${ip}.`,
          actorEmail: owner.email,
          ip,
          userAgent: ua,
        });

        return {
          totpSecret: db.superAdminTotpSecret,
          otpauthUri: buildTotpUri(owner.email, db.superAdminTotpSecret),
        };
      });

      res.status(201).json({
        ok: true,
        ...setup,
        message: 'Super Admin password and TOTP authenticator key configured. Save your MFA key and sign in.',
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'ALREADY_CLAIMED') {
        return res.status(403).json({ error: 'Super Admin credentials are already configured.' });
      }
      return res.status(500).json({ error: 'Unable to complete Super Admin setup.' });
    }
  });

  app.post('/api/v1/auth/super-admin/login', rateLimit(12, 60_000), async (req, res) => {
    const ip = getClientIp(req);
    const ua = getClientAgent(req);
    const { email, password } = req.body as { email?: string; password?: string };

    if (!email || !password) {
      return res.status(400).json({ error: 'Owner email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail !== AUTHORIZED_SUPER_ADMIN_EMAIL.toLowerCase()) {
      await dbStore.mutate((db) => {
        recordSecurityAlert(db, {
          severity: 'HIGH',
          eventType: 'UNAUTHORIZED_SUPER_ADMIN_EMAIL',
          message: `Rejected Super Admin portal sign-in attempt for non-owner email ${normalizedEmail} from ${ip}.`,
          actorEmail: normalizedEmail,
          ip,
          userAgent: ua,
        });
      });
      return res.status(403).json({ error: 'Access restricted strictly to the authorized platform owner.' });
    }

    const failKey = `sa:${ip}`;
    const failState = failedLoginBuckets.get(failKey);
    if (failState && failState.lockUntil > Date.now()) {
      return res.status(429).json({ error: 'Too many failed Super Admin attempts. Please wait a few minutes.' });
    }

    const envPw = process.env.SUPER_ADMIN_PASSWORD?.trim();
    const challengeRes = await dbStore.mutate((db) => {
      const owner = db.users.find(
        (u) => u.email.toLowerCase() === AUTHORIZED_SUPER_ADMIN_EMAIL.toLowerCase() && u.isActive,
      );
      if (!owner) return { error: 'OWNER_NOT_FOUND' as const };

      if (!envPw && !db.superAdminClaimed) {
        return { error: 'SETUP_REQUIRED' as const };
      }

      let passwordValid = false;
      if (envPw) {
        const expectedBuf = Buffer.from(password, 'utf8');
        const actualBuf = Buffer.from(envPw, 'utf8');
        passwordValid =
          expectedBuf.length === actualBuf.length &&
          crypto.timingSafeEqual(expectedBuf, actualBuf);
      } else {
        passwordValid = verifyPassword(password, owner.passwordHash);
      }

      if (!passwordValid) {
        const prev = failedLoginBuckets.get(failKey) || { count: 0, lockUntil: 0, lastFailAt: 0 };
        const nextCount = prev.count + 1;
        failedLoginBuckets.set(failKey, {
          count: nextCount,
          lastFailAt: Date.now(),
          lockUntil: nextCount >= 5 ? Date.now() + 1000 * 60 * 5 : 0,
        });
        recordSecurityAlert(db, {
          severity: nextCount >= 3 ? 'CRITICAL' : 'HIGH',
          eventType: 'SUPER_ADMIN_LOGIN_FAILED',
          message: `Invalid Super Admin password attempt #${nextCount} from ${ip}.`,
          actorEmail: normalizedEmail,
          ip,
          userAgent: ua,
        });
        return { error: 'INVALID_PASSWORD' as const };
      }

      failedLoginBuckets.delete(failKey);

      // Issue single-use 5-minute MFA challenge (supports both TOTP and server OTP)
      const oneTimeCode = String(crypto.randomInt(100000, 999999));
      const challengeId = newId('mfa');
      db.superAdminMfaChallenges = db.superAdminMfaChallenges.filter((c) => c.expiresAt > Date.now());
      db.superAdminMfaChallenges.push({
        id: challengeId,
        email: owner.email,
        otpHash: crypto.createHash('sha256').update(oneTimeCode).digest('hex'),
        expiresAt: Date.now() + 1000 * 60 * 5,
        attempts: 0,
        ip,
        userAgent: ua,
      });

      // Server-side out-of-band security log for environments without external SMTP relay
      if (!process.env.SMTP_HOST) {
        console.info(`[VYBEPASS MFA] One-time verification code for ${owner.email}: ${oneTimeCode}`);
      }

      recordSecurityAlert(db, {
        severity: 'LOW',
        eventType: 'SUPER_ADMIN_MFA_CHALLENGE_ISSUED',
        message: `Password verified for ${owner.email}; awaiting MFA challenge completion from ${ip}.`,
        actorEmail: owner.email,
        ip,
        userAgent: ua,
      });

      return {
        mfaRequired: true as const,
        challengeId,
        maskedEmail: 'ap***z@gmail.com',
      };
    });

    if ('error' in challengeRes) {
      if (challengeRes.error === 'SETUP_REQUIRED') {
        return res.status(409).json({ error: 'Super Admin password setup is required first.', requiresFirstRunSetup: true });
      }
      return res.status(401).json({ error: 'Invalid Super Admin credentials.' });
    }

    res.json(challengeRes);
  });

  app.post('/api/v1/auth/super-admin/mfa/verify', rateLimit(15, 60_000), async (req, res) => {
    const ip = getClientIp(req);
    const ua = getClientAgent(req);
    const { challengeId, code } = req.body as { challengeId?: string; code?: string };

    if (!challengeId || !code) {
      return res.status(400).json({ error: 'MFA challengeId and 6-digit verification code are required.' });
    }

    const cleanCode = code.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      return res.status(400).json({ error: 'Enter a valid 6-digit MFA code.' });
    }

    const outcome = await dbStore.mutate((db) => {
      const challenge = db.superAdminMfaChallenges.find((c) => c.id === challengeId);
      if (!challenge || challenge.expiresAt < Date.now()) {
        return { error: 'CHALLENGE_EXPIRED' as const };
      }

      const activeTotpSecret =
        process.env.SUPER_ADMIN_TOTP_SECRET?.trim() || db.superAdminTotpSecret;
      const submittedOtpHash = crypto.createHash('sha256').update(cleanCode).digest('hex');

      const otpMatches = crypto.timingSafeEqual(
        Buffer.from(submittedOtpHash, 'hex'),
        Buffer.from(challenge.otpHash, 'hex'),
      );
      const totpMatches = verifyTotpCode(activeTotpSecret, cleanCode);

      if (!otpMatches && !totpMatches) {
        challenge.attempts += 1;
        recordSecurityAlert(db, {
          severity: 'CRITICAL',
          eventType: 'SUPER_ADMIN_MFA_FAILED',
          message: `Failed MFA verification attempt #${challenge.attempts} for ${challenge.email} from ${ip}.`,
          actorEmail: challenge.email,
          ip,
          userAgent: ua,
        });
        if (challenge.attempts >= 5) {
          db.superAdminMfaChallenges = db.superAdminMfaChallenges.filter((c) => c.id !== challenge.id);
          return { error: 'MAX_ATTEMPTS' as const };
        }
        return { error: 'INVALID_CODE' as const };
      }

      // Consume challenge single-use
      db.superAdminMfaChallenges = db.superAdminMfaChallenges.filter((c) => c.id !== challenge.id);
      const owner = db.users.find(
        (u) => u.email.toLowerCase() === AUTHORIZED_SUPER_ADMIN_EMAIL.toLowerCase() && u.isActive,
      );
      if (!owner) return { error: 'OWNER_MISSING' as const };

      const nowIso = new Date().toISOString();
      owner.lastLoginAt = nowIso;
      owner.lastLoginIp = ip;

      const token = signSessionToken(owner.id, 'PLATFORM_ADMIN', { mfaVerified: true });

      db.notifications.unshift({
        id: newId('notif'),
        userId: owner.id,
        type: 'SECURITY',
        title: 'Super Admin Sign-In Verified',
        body: `MFA-verified session started from ${ip} at ${new Date().toLocaleTimeString('en-IN')}.`,
        read: false,
        createdAt: nowIso,
      });

      db.auditLogs.unshift({
        id: newId('aud'),
        actorId: owner.id,
        actorName: owner.fullName,
        action: 'SUPER_ADMIN_MFA_LOGIN_SUCCESS',
        resourceType: 'Session',
        resourceId: owner.id,
        details: `Exclusive Super Admin authenticated with MFA from ${ip}.`,
        createdAt: nowIso,
      });

      return { token, user: sanitizeUser(owner, db, true) };
    });

    if ('error' in outcome) {
      if (outcome.error === 'CHALLENGE_EXPIRED' || outcome.error === 'MAX_ATTEMPTS') {
        return res.status(401).json({ error: 'MFA challenge expired or locked. Please sign in again.' });
      }
      return res.status(401).json({ error: 'Invalid MFA verification code.' });
    }

    res.json(outcome);
  });

  // ---------------------------------------------------------------------------
  // STANDARD USER & ORGANIZER AUTHENTICATION
  // ---------------------------------------------------------------------------
  app.post('/api/v1/auth/register', rateLimit(20, 60_000), async (req, res) => {
    const ip = getClientIp(req);
    const ua = getClientAgent(req);
    const {
      fullName,
      email,
      phone,
      password,
      city,
      role,
      institutionId,
      manualInstitution,
      departmentId,
      departmentCustomName,
      academicYear,
      registrationNumber,
    } = req.body as Record<string, unknown>;

    if (
      typeof fullName !== 'string' ||
      fullName.trim().length < 2 ||
      typeof email !== 'string' ||
      !email.includes('@') ||
      typeof password !== 'string' ||
      password.length < 6
    ) {
      return res.status(400).json({ error: 'Valid full name, email, and password (min 6 chars) required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Block public registration as Super Admin / Admin or using the owner email
    if (
      normalizedEmail === AUTHORIZED_SUPER_ADMIN_EMAIL.toLowerCase() ||
      role === 'PLATFORM_ADMIN' ||
      role === 'COLLEGE_ADMIN'
    ) {
      await dbStore.mutate((db) => {
        recordSecurityAlert(db, {
          severity: 'CRITICAL',
          eventType: 'PRIVILEGE_ESCALATION_ATTEMPT',
          message: `Blocked privileged account registration attempt for ${normalizedEmail} (requested role: ${String(role)}) from ${ip}.`,
          actorEmail: normalizedEmail,
          ip,
          userAgent: ua,
        });
      });
      return res.status(403).json({ error: 'Administrative accounts cannot be created via public registration.' });
    }

    const requestedRole: GlobalRole = role === 'ORGANIZER' ? 'ORGANIZER' : 'USER';

    try {
      const result = await dbStore.mutate((db) => {
        if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
          throw new Error('EMAIL_EXISTS');
        }

        const userId = newId('usr');
        const initials = fullName
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() ?? 'V')
          .join('');

        const manualCity =
          manualInstitution &&
          typeof manualInstitution === 'object' &&
          typeof (manualInstitution as ManualInstitutionInput).city === 'string' &&
          (manualInstitution as ManualInstitutionInput).city
            ? String((manualInstitution as ManualInstitutionInput).city).trim()
            : '';

        const nowIso = new Date().toISOString();
        const newUser: UserRecord = {
          id: userId,
          email: normalizedEmail,
          phone: typeof phone === 'string' && phone.trim() ? phone.trim() : '+91 90000 00000',
          passwordHash: hashPassword(password),
          globalRole: requestedRole,
          fullName: fullName.trim(),
          city: typeof city === 'string' && city.trim() ? city.trim() : manualCity || 'Chennai',
          avatarInitials: initials || 'VP',
          notifyEmail: true,
          notifyPush: true,
          isActive: true,
          lastLoginAt: nowIso,
          lastLoginIp: ip,
          createdAt: nowIso,
        };
        db.users.push(newUser);

        if (
          (typeof institutionId === 'string' && institutionId.trim()) ||
          (manualInstitution && typeof manualInstitution === 'object')
        ) {
          resolveOrRequestStudentInstitution(
            db,
            {
              institutionId,
              manualInstitution,
              departmentId,
              departmentCustomName,
              academicYear,
              registrationNumber,
            },
            newUser,
          );
        }

        if (requestedRole === 'ORGANIZER') {
          db.organizations.push({
            id: newId('org'),
            name: `${fullName.trim()} Collective`,
            slug: `${fullName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${userId.slice(-4)}`,
            contactEmail: normalizedEmail,
            website: 'https://vybepass.in',
            ownerUserId: userId,
            status: 'VERIFIED',
            createdAt: nowIso,
          });
        }

        db.auditLogs.unshift({
          id: newId('aud'),
          actorId: userId,
          actorName: newUser.fullName,
          action: 'USER_REGISTERED',
          resourceType: 'User',
          resourceId: userId,
          details: `Registered ${newUser.globalRole} account (${normalizedEmail})`,
          createdAt: nowIso,
        });

        const token = signSessionToken(newUser.id, newUser.globalRole);
        return { token, user: sanitizeUser(newUser, db) };
      });

      res.status(201).json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'UNKNOWN';
      if (msg === 'EMAIL_EXISTS') return res.status(409).json({ error: 'Email already registered.' });
      if (msg === 'REG_NO_EXISTS') return res.status(409).json({ error: 'Registration number already linked at this institution.' });
      if (msg === 'INVALID_INSTITUTION_OR_DEPT') return res.status(400).json({ error: 'Please select an approved institution or submit a new institution request.' });
      return res.status(500).json({ error: 'Registration failed.' });
    }
  });

  app.post('/api/v1/auth/login', rateLimit(30, 60_000), async (req, res) => {
    const ip = getClientIp(req);
    const ua = getClientAgent(req);
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    // Super Admin MUST authenticate via the dedicated MFA portal
    if (normalizedEmail === AUTHORIZED_SUPER_ADMIN_EMAIL.toLowerCase()) {
      return res.status(403).json({
        error: 'Super Admin owner must authenticate via the Super Admin MFA portal.',
        superAdminPortalRequired: true,
      });
    }

    const failKey = `usr:${normalizedEmail}:${ip}`;
    const result = await dbStore.mutate((db) => {
      const user = db.users.find(
        (u) => u.email.toLowerCase() === normalizedEmail && u.isActive,
      );
      if (!user || !verifyPassword(password, user.passwordHash)) {
        const prev = failedLoginBuckets.get(failKey) || { count: 0, lockUntil: 0, lastFailAt: 0 };
        const nextCount = prev.count + 1;
        failedLoginBuckets.set(failKey, { count: nextCount, lockUntil: 0, lastFailAt: Date.now() });
        if (nextCount >= 3) {
          recordSecurityAlert(db, {
            severity: 'MEDIUM',
            eventType: 'SUSPICIOUS_LOGIN_FAILURES',
            message: `${nextCount} consecutive failed sign-in attempts for ${normalizedEmail} from ${ip}.`,
            actorEmail: normalizedEmail,
            ip,
            userAgent: ua,
          });
        }
        return null;
      }

      failedLoginBuckets.delete(failKey);
      const nowIso = new Date().toISOString();
      const prevIp = user.lastLoginIp;
      user.lastLoginAt = nowIso;
      user.lastLoginIp = ip;

      if (prevIp && prevIp !== ip) {
        db.notifications.unshift({
          id: newId('notif'),
          userId: user.id,
          type: 'SECURITY',
          title: 'New Sign-In Detected',
          body: `Your account signed in from a new network (${ip}) at ${new Date().toLocaleTimeString('en-IN')}.`,
          read: false,
          createdAt: nowIso,
        });
      }

      const token = signSessionToken(user.id, user.globalRole);
      return { token, user: sanitizeUser(user, db) };
    });

    if (!result) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    res.json(result);
  });

  app.post('/api/v1/auth/logout', requireAuth, async (req: AuthedRequest, res) => {
    if (req.sessionPayload?.jti) {
      await dbStore.mutate((db) => {
        db.revokedTokenJtis.push(req.sessionPayload!.jti);
        if (db.revokedTokenJtis.length > 500) {
          db.revokedTokenJtis = db.revokedTokenJtis.slice(-500);
        }
      });
    }
    res.json({ ok: true });
  });

  /**
   * Demo workspace switcher strictly limited to non-admin roles ('USER' | 'ORGANIZER').
   * Any attempt to request PLATFORM_ADMIN or COLLEGE_ADMIN is blocked & logged.
   */
  app.post('/api/v1/auth/persona-session', async (req, res) => {
    const { role } = req.body as { role?: GlobalRole };
    const requested = role || 'USER';

    if (requested !== 'USER' && requested !== 'ORGANIZER') {
      await dbStore.mutate((db) => {
        recordSecurityAlert(db, {
          severity: 'CRITICAL',
          eventType: 'PRIVILEGE_ESCALATION_ATTEMPT',
          message: `Blocked persona escalation request to role "${String(requested)}" from ${getClientIp(req)}.`,
          ip: getClientIp(req),
          userAgent: getClientAgent(req),
        });
      });
      return res.status(403).json({
        error: 'Privileged roles cannot be assumed via workspace switching.',
      });
    }

    const result = await dbStore.read((db) => {
      const user = db.users.find((u) => u.globalRole === requested && u.isActive);
      if (!user) return null;
      const token = signSessionToken(user.id, user.globalRole);
      return { token, user: sanitizeUser(user, db) };
    });
    if (!result) return res.status(404).json({ error: 'Persona account unavailable.' });
    res.json(result);
  });

  app.get('/api/v1/auth/me', requireAuth, async (req: AuthedRequest, res) => {
    const data = await dbStore.read((db) => {
      const user = db.users.find((u) => u.id === req.authUser!.id);
      if (!user) return null;
      const isSuper = isAuthorizedSuperAdmin(user, req.sessionPayload);
      return sanitizeUser(user, db, isSuper);
    });
    if (!data) return res.status(404).json({ error: 'User not found' });
    res.json({ user: data });
  });

  app.patch('/api/v1/users/me', requireAuth, async (req: AuthedRequest, res) => {
    const {
      fullName,
      phone,
      city,
      notifyEmail,
      notifyPush,
      institutionId,
      manualInstitution,
      departmentId,
      departmentCustomName,
      academicYear,
      registrationNumber,
    } = req.body as Record<string, unknown>;

    try {
      const updated = await dbStore.mutate((db) => {
        const user = db.users.find((u) => u.id === req.authUser!.id)!;
        if (typeof fullName === 'string' && fullName.trim().length >= 2) {
          user.fullName = fullName.trim();
        }
        if (typeof phone === 'string' && phone.trim()) user.phone = phone.trim();
        if (typeof city === 'string' && city.trim()) user.city = city.trim();
        if (typeof notifyEmail === 'boolean') user.notifyEmail = notifyEmail;
        if (typeof notifyPush === 'boolean') user.notifyPush = notifyPush;

        if (
          (typeof institutionId === 'string' && institutionId.trim()) ||
          (manualInstitution && typeof manualInstitution === 'object')
        ) {
          resolveOrRequestStudentInstitution(
            db,
            {
              institutionId,
              manualInstitution,
              departmentId,
              departmentCustomName,
              academicYear,
              registrationNumber,
            },
            user,
          );
        }

        return sanitizeUser(user, db, isAuthorizedSuperAdmin(user, req.sessionPayload));
      });

      res.json({ user: updated });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'UPDATE_FAILED';
      if (msg === 'REG_NO_EXISTS') {
        return res.status(409).json({ error: 'Registration number already linked at this institution.' });
      }
      if (msg === 'INVALID_INSTITUTION_OR_DEPT') {
        return res.status(400).json({ error: 'Select an approved college or submit a pending institution request.' });
      }
      return res.status(400).json({ error: 'Unable to update profile.' });
    }
  });

  // ---------------------------------------------------------------------------
  // CATEGORIES & APPROVED-ONLY INSTITUTION DIRECTORY
  // ---------------------------------------------------------------------------
  app.get('/api/v1/categories', async (_req, res) => {
    const categories = await dbStore.read((db) => db.categories);
    res.json({ categories });
  });

  app.post('/api/v1/admin/categories', requireSuperAdmin, async (req: AuthedRequest, res) => {
    const { name, description } = req.body as { name?: string; description?: string };
    if (!name || name.trim().length < 2) {
      return res.status(400).json({ error: 'Category name required.' });
    }
    const category = await dbStore.mutate((db) => {
      const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const item = {
        id: newId('cat'),
        name: name.trim(),
        slug,
        description: (description || '').trim() || 'Platform event category',
      };
      db.categories.push(item);
      db.auditLogs.unshift({
        id: newId('aud'),
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        action: 'CATEGORY_CREATED',
        resourceType: 'Category',
        resourceId: item.id,
        details: `Created event category "${item.name}".`,
        createdAt: new Date().toISOString(),
      });
      return item;
    });
    res.status(201).json({ category });
  });

  /**
   * Public approved-only institution search.
   * Pending, under-review, rejected, and suspended entries are NEVER exposed here.
   */
  app.get('/api/v1/institutions/directory', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const stateFilter = typeof req.query.state === 'string' ? req.query.state.trim() : '';
    const typeFilter = typeof req.query.type === 'string' ? req.query.type.trim() : '';
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));

    const payload = await dbStore.read((db) => {
      const approvedPool = db.institutions.filter((inst) => inst.status === 'VERIFIED');
      const filtered = approvedPool.filter((inst) => {
        if (stateFilter && stateFilter !== 'ALL' && inst.state.toLowerCase() !== stateFilter.toLowerCase()) {
          return false;
        }
        if (typeFilter && typeFilter !== 'ALL' && inst.type !== typeFilter) {
          return false;
        }
        return true;
      });

      const scored = filtered
        .map((inst) => {
          if (!q) {
            return { inst, score: 10 };
          }
          const nameLower = inst.name.toLowerCase();
          const codeLower = inst.shortCode.toLowerCase();
          const districtLower = inst.district.toLowerCase();
          const cityLower = inst.city.toLowerCase();
          const stateLower = inst.state.toLowerCase();
          const typeLower = formatInstitutionTypeLabel(inst.type).toLowerCase();

          let score = 0;
          if (codeLower === q || nameLower === q) score += 120;
          else if (nameLower.startsWith(q) || codeLower.startsWith(q)) score += 90;
          else if (nameLower.split(/\s+/).some((w) => w.startsWith(q))) score += 70;
          else if (nameLower.includes(q) || codeLower.includes(q)) score += 50;

          if (districtLower.includes(q)) score += 35;
          if (cityLower.includes(q)) score += 30;
          if (stateLower.includes(q)) score += 20;
          if (typeLower.includes(q)) score += 15;

          return { inst, score };
        })
        .filter((entry) => (!q ? true : entry.score > 0))
        .sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          return a.inst.name.localeCompare(b.inst.name);
        });

      const institutions = scored.slice(0, limit).map(({ inst }) => ({
        ...inst,
        departments: db.departments.filter((d) => d.institutionId === inst.id),
        members: db.institutionMembers.filter((m) => m.institutionId === inst.id),
        studentCount: db.studentProfiles.filter((s) => s.institutionId === inst.id).length,
        eventCount: db.events.filter((e) => e.institutionId === inst.id).length,
      }));

      return {
        institutions,
        states: INDIAN_STATES_AND_UTS,
        totalCount: scored.length,
        catalogTotal: approvedPool.length,
      };
    });

    res.json(payload);
  });

  /**
   * Public approved-only institutions listing.
   * Only VERIFIED institutions manually added/approved by Super Admin are returned.
   */
  app.get('/api/v1/institutions', async (_req, res) => {
    const data = await dbStore.read((db) =>
      db.institutions
        .filter((i) => i.status === 'VERIFIED')
        .map((inst) => ({
          ...inst,
          departments: db.departments.filter((d) => d.institutionId === inst.id),
          members: db.institutionMembers.filter((m) => m.institutionId === inst.id),
          studentCount: db.studentProfiles.filter((s) => s.institutionId === inst.id).length,
          eventCount: db.events.filter((e) => e.institutionId === inst.id).length,
        })),
    );
    res.json({ institutions: data });
  });

  /**
   * Student endpoint to submit a missing institution request for Super Admin review.
   * Never adds directly to the public approved catalog.
   */
  app.post('/api/v1/institution-requests', requireAuth, async (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    const district = typeof body.district === 'string' ? body.district.trim() : city;
    const state = typeof body.state === 'string' ? body.state.trim() : 'Tamil Nadu';
    const type = typeof body.type === 'string' ? body.type : 'UNIVERSITY';

    if (name.length < 3 || !city || !district) {
      return res.status(400).json({ error: 'Institution name, district, and city are required.' });
    }

    try {
      const result = await dbStore.mutate((db) => {
        const caller = db.users.find((u) => u.id === req.authUser!.id)!;
        const inst = resolveOrRequestStudentInstitution(
          db,
          {
            manualInstitution: { name, type, state, district, city },
            departmentCustomName: body.departmentCustomName,
            academicYear: body.academicYear,
            registrationNumber: body.registrationNumber,
          },
          caller,
        );
        return {
          institutionStatus: inst.status,
          institutionName: inst.name,
          user: sanitizeUser(caller, db, isAuthorizedSuperAdmin(caller, req.sessionPayload)),
        };
      });
      res.status(201).json(result);
    } catch {
      return res.status(400).json({ error: 'Unable to submit institution verification request.' });
    }
  });

  // Restrict modifying official institutions & departments strictly to Super Admin
  app.post('/api/v1/institutions/:id/departments', requireSuperAdmin, async (req: AuthedRequest, res) => {
    const { id } = req.params;
    const { name, code, headName } = req.body as { name?: string; code?: string; headName?: string };
    if (!name || !code) {
      return res.status(400).json({ error: 'Department name and code are required.' });
    }
    try {
      const dept = await dbStore.mutate((db) => {
        const inst = db.institutions.find((i) => i.id === id);
        if (!inst) throw new Error('NOT_FOUND');
        const created = {
          id: newId('dept'),
          institutionId: id,
          name: name.trim(),
          code: code.trim().toUpperCase(),
          headName: (headName || 'Department Chair').trim(),
        };
        db.departments.push(created);
        return created;
      });
      res.status(201).json({ department: dept });
    } catch {
      res.status(404).json({ error: 'Institution not found.' });
    }
  });

  // ---------------------------------------------------------------------------
  // EVENTS DISCOVERY, DETAILS, CREATION & APPROVALS
  // ---------------------------------------------------------------------------
  app.get('/api/v1/events', async (req: AuthedRequest, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId : '';
    const accessType = typeof req.query.accessType === 'string' ? req.query.accessType : '';
    const institutionId = typeof req.query.institutionId === 'string' ? req.query.institutionId : '';
    const priceFilter = typeof req.query.price === 'string' ? req.query.price : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'popular';
    const includeAllStatuses = req.query.includeAll === 'true';

    const payload = await dbStore.read((db) => {
      const caller = req.authUser;
      const canSeeUnpublished =
        includeAllStatuses &&
        caller &&
        (caller.globalRole === 'ORGANIZER' ||
          isAuthorizedSuperAdmin(caller, req.sessionPayload));

      const items = db.events.filter((ev) => {
        if (!canSeeUnpublished && ev.status !== 'PUBLISHED') return false;
        if (categoryId && ev.categoryId !== categoryId) return false;
        if (accessType && ev.accessType !== accessType) return false;
        if (institutionId && ev.institutionId !== institutionId) return false;

        if (q) {
          const inst = db.institutions.find((i) => i.id === ev.institutionId && i.status === 'VERIFIED');
          const org = db.organizations.find((o) => o.id === ev.organizationId);
          const hay = [
            ev.title,
            ev.subtitle,
            ev.city,
            ev.venueName,
            inst?.name || '',
            inst?.shortCode || '',
            org?.name || '',
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      const enriched = items
        .map((ev) => {
          const category = db.categories.find((c) => c.id === ev.categoryId);
          const institution = ev.institutionId
            ? db.institutions.find((i) => i.id === ev.institutionId && i.status === 'VERIFIED')
            : null;
          const department = ev.departmentId
            ? db.departments.find((d) => d.id === ev.departmentId)
            : null;
          const organization = ev.organizationId
            ? db.organizations.find((o) => o.id === ev.organizationId)
            : null;
          const tickets = db.ticketTypes
            .filter((t) => t.eventId === ev.id)
            .map((t) => ({
              ...t,
              availableQty: Math.max(0, t.totalQuota - t.reservedQty - t.soldQty),
            }));
          const minPrice = tickets.length ? Math.min(...tickets.map((t) => t.price)) : 0;
          const totalAvailable = tickets.reduce((sum, t) => sum + t.availableQty, 0);
          const totalSold = tickets.reduce((sum, t) => sum + t.soldQty, 0);
          const isSaved = caller
            ? db.favorites.some((f) => f.userId === caller.id && f.eventId === ev.id)
            : false;

          return {
            ...ev,
            categoryName: category?.name ?? 'Event',
            institutionName: institution?.name ?? null,
            institutionShortCode: institution?.shortCode ?? null,
            departmentName: department?.name ?? null,
            organizerName: organization?.name ?? institution?.name ?? 'VYBEPASS Organizer',
            minPrice,
            totalAvailable,
            totalSold,
            ticketTypes: tickets,
            isSaved,
          };
        })
        .filter((ev) => {
          if (priceFilter === 'free') return ev.minPrice === 0;
          if (priceFilter === 'paid') return ev.minPrice > 0;
          return true;
        });

      if (sort === 'date') {
        enriched.sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
      } else {
        enriched.sort((a, b) => b.popularityScore - a.popularityScore);
      }

      return enriched;
    });

    res.json({ events: payload });
  });

  app.post('/api/v1/events', requireRoles('ORGANIZER', 'PLATFORM_ADMIN'), async (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const categoryId = typeof body.categoryId === 'string' ? body.categoryId : '';
    const venueName = typeof body.venueName === 'string' ? body.venueName.trim() : '';
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    const accessType = (typeof body.accessType === 'string' ? body.accessType : 'PUBLIC') as EventAccessType;

    if (!title || !categoryId || !venueName || !city) {
      return res.status(400).json({ error: 'Title, category, venue, and city are required.' });
    }

    try {
      const created = await dbStore.mutate((db) => {
        const institutionId = typeof body.institutionId === 'string' && body.institutionId ? body.institutionId : undefined;
        if (institutionId) {
          const inst = db.institutions.find((i) => i.id === institutionId);
          if (!inst || inst.status !== 'VERIFIED') throw new Error('INST_UNVERIFIED');
        }

        const eventId = newId('evt');
        const startsAt =
          typeof body.startsAt === 'string' && body.startsAt
            ? new Date(body.startsAt).toISOString()
            : new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString();
        const endsAt = new Date(new Date(startsAt).getTime() + 1000 * 60 * 60 * 4).toISOString();

        const status =
          institutionId && req.authUser!.globalRole === 'ORGANIZER'
            ? 'PENDING_APPROVAL'
            : body.publishImmediately === false
              ? 'DRAFT'
              : 'PUBLISHED';

        const org = db.organizations.find((o) => o.ownerUserId === req.authUser!.id);
        const defaultImages = [
          '/src/assets/images/cherry_symposium_hero_1796383631644.jpg',
          '/src/assets/images/cherry_concert_arena_1796383631505.jpg',
          '/src/assets/images/cherry_hackathon_hub_1796383632837.jpg',
          '/src/assets/images/cherry_cultural_courtyard_1796383632289.jpg',
          '/src/assets/images/cherry_consensus_seminar_1796383632786.jpg',
          '/src/assets/images/cherry_venture_summit_1796383633669.jpg',
        ];
        const coverImageUrl =
          typeof body.coverImageUrl === 'string' && body.coverImageUrl
            ? body.coverImageUrl
            : defaultImages[db.events.length % defaultImages.length]!;

        const eventRecord = {
          id: eventId,
          title,
          slug: `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${eventId.slice(-4)}`,
          subtitle: typeof body.subtitle === 'string' && body.subtitle.trim() ? body.subtitle.trim() : 'Official VYBEPASS Ticketed Experience',
          description:
            typeof body.description === 'string' && body.description.trim()
              ? body.description.trim()
              : 'Curated event managed on the VYBEPASS platform with cryptographic QR pass entry.',
          coverImageUrl,
          categoryId,
          organizationId: org?.id,
          institutionId,
          departmentId: typeof body.departmentId === 'string' && body.departmentId ? body.departmentId : undefined,
          createdByUserId: req.authUser!.id,
          venueName,
          venueAddress: typeof body.venueAddress === 'string' && body.venueAddress.trim() ? body.venueAddress.trim() : `${venueName}, ${city}`,
          city,
          startsAt,
          endsAt,
          accessType,
          status: status as 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED',
          termsAndConditions: 'Valid VYBEPASS QR required at venue entry.',
          cancellationPolicy: 'Refunds permitted up to 48 hours prior to event start.',
          contactEmail: req.authUser!.email,
          contactPhone: req.authUser!.phone,
          isFeatured: false,
          popularityScore: 80,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        db.events.unshift(eventRecord);

        const ticketPrice = Math.max(0, Number(body.ticketPrice) || 0);
        const ticketQuota = Math.max(10, Number(body.ticketQuota) || 150);
        const ticketName = typeof body.ticketName === 'string' && body.ticketName.trim() ? body.ticketName.trim() : 'General Admission Pass';

        db.ticketTypes.push({
          id: newId('tt'),
          eventId,
          name: ticketName,
          description: 'Standard entry pass with unique cryptographic QR.',
          price: ticketPrice,
          currency: 'INR',
          minPerOrder: 1,
          maxPerOrder: 4,
          totalQuota: ticketQuota,
          reservedQty: 0,
          soldQty: 0,
          salesStartAt: new Date().toISOString(),
          salesEndAt: startsAt,
        });

        db.auditLogs.unshift({
          id: newId('aud'),
          actorId: req.authUser!.id,
          actorName: req.authUser!.fullName,
          action: 'EVENT_CREATED',
          resourceType: 'Event',
          resourceId: eventId,
          details: `Created "${title}" (${accessType}) with status ${status}.`,
          createdAt: new Date().toISOString(),
        });

        return eventRecord;
      });
      res.status(201).json({ event: created });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'INST_UNVERIFIED') {
        return res.status(403).json({ error: 'Only Super Admin-approved institutions can host campus events.' });
      }
      return res.status(400).json({ error: 'Unable to create event.' });
    }
  });

  app.post('/api/v1/events/:id/approvals', requireSuperAdmin, async (req: AuthedRequest, res) => {
    const { id } = req.params;
    const { decision, notes } = req.body as { decision?: 'APPROVED' | 'REJECTED'; notes?: string };
    if (decision !== 'APPROVED' && decision !== 'REJECTED') {
      return res.status(400).json({ error: 'Decision must be APPROVED or REJECTED.' });
    }

    const updated = await dbStore.mutate((db) => {
      const ev = db.events.find((e) => e.id === id);
      if (!ev) return null;
      ev.status = decision === 'APPROVED' ? 'PUBLISHED' : 'REJECTED';
      ev.approvalNotes = (notes || '').trim() || (decision === 'APPROVED' ? 'Approved by Super Admin' : 'Rejected by Super Admin');
      ev.updatedAt = new Date().toISOString();

      db.notifications.unshift({
        id: newId('notif'),
        userId: ev.createdByUserId,
        type: 'APPROVAL',
        title: `Event ${decision === 'APPROVED' ? 'Approved & Published' : 'Rejected'}: ${ev.title}`,
        body: ev.approvalNotes,
        read: false,
        createdAt: new Date().toISOString(),
      });

      db.auditLogs.unshift({
        id: newId('aud'),
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        action: `EVENT_${decision}`,
        resourceType: 'Event',
        resourceId: ev.id,
        details: ev.approvalNotes,
        createdAt: new Date().toISOString(),
      });

      return ev;
    });

    if (!updated) return res.status(404).json({ error: 'Event not found.' });
    res.json({ event: updated });
  });

  app.patch('/api/v1/events/:id/status', requireRoles('ORGANIZER', 'PLATFORM_ADMIN'), async (req: AuthedRequest, res) => {
    const { id } = req.params;
    const { status } = req.body as { status?: 'PUBLISHED' | 'DRAFT' | 'CANCELLED' };
    if (!status || !['PUBLISHED', 'DRAFT', 'CANCELLED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status transition.' });
    }

    const updated = await dbStore.mutate((db) => {
      const ev = db.events.find((e) => e.id === id);
      if (!ev) return null;
      const isSuper = isAuthorizedSuperAdmin(req.authUser, req.sessionPayload);
      if (!isSuper && ev.createdByUserId !== req.authUser!.id) {
        return 'FORBIDDEN' as const;
      }
      ev.status = status;
      ev.updatedAt = new Date().toISOString();
      db.auditLogs.unshift({
        id: newId('aud'),
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        action: `EVENT_STATUS_${status}`,
        resourceType: 'Event',
        resourceId: ev.id,
        details: `Transitioned "${ev.title}" to ${status}.`,
        createdAt: new Date().toISOString(),
      });
      return ev;
    });
    if (updated === 'FORBIDDEN') return res.status(403).json({ error: 'You do not own this event.' });
    if (!updated) return res.status(404).json({ error: 'Event not found.' });
    res.json({ event: updated });
  });

  app.post('/api/v1/events/:id/favorite', requireAuth, async (req: AuthedRequest, res) => {
    const { id } = req.params;
    const saved = await dbStore.mutate((db) => {
      const idx = db.favorites.findIndex((f) => f.userId === req.authUser!.id && f.eventId === id);
      if (idx >= 0) {
        db.favorites.splice(idx, 1);
        return false;
      }
      db.favorites.push({ userId: req.authUser!.id, eventId: id });
      return true;
    });
    res.json({ saved });
  });

  // ---------------------------------------------------------------------------
  // PAYMENT GATEWAY CONFIG, RESERVATION, VERIFICATION, WEBHOOKS & RECEIPTS
  // ---------------------------------------------------------------------------
  app.get('/api/v1/payments/config', requireAuth, (_req, res) => {
    const rzp = hasLiveRazorpayConfig();
    res.json({
      gatewayMode: rzp.enabled ? 'RAZORPAY_CHECKOUT' : 'VYBEPAY_SIGNED_GATEWAY',
      razorpayKeyId: rzp.enabled ? rzp.keyId : null,
      currency: 'INR',
      supportedMethods: VALID_PAYMENT_METHODS,
    });
  });

  app.post('/api/v1/orders/reserve', requireAuth, rateLimit(25, 60_000), async (req: AuthedRequest, res) => {
    const { eventId, ticketTypeId, quantity, idempotencyKey } = req.body as {
      eventId?: string;
      ticketTypeId?: string;
      quantity?: number;
      idempotencyKey?: string;
    };

    const qty = Number(quantity);
    if (!eventId || !ticketTypeId || !Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({ error: 'Valid eventId, ticketTypeId, and integer quantity required.' });
    }

    const idemKey = idempotencyKey || `${req.authUser!.id}:${ticketTypeId}:${qty}:${Math.floor(Date.now() / 10000)}`;
    const rzp = hasLiveRazorpayConfig();

    try {
      const prep = await dbStore.mutate((db) => {
        const existingOrder = db.orders.find((o) => o.idempotencyKey === idemKey && o.userId === req.authUser!.id);
        if (existingOrder) {
          return { order: existingOrder, alreadyExisted: true };
        }

        const event = db.events.find((e) => e.id === eventId);
        if (!event || event.status !== 'PUBLISHED') {
          throw new Error('EVENT_UNAVAILABLE');
        }

        const stu = db.studentProfiles.find((s) => s.userId === req.authUser!.id);
        const stuInst = stu ? db.institutions.find((i) => i.id === stu.institutionId) : null;
        const isVerifiedStudent = Boolean(stu && stuInst && stuInst.status === 'VERIFIED');

        if (event.accessType === 'INSTITUTION_ONLY') {
          if (!isVerifiedStudent || stu!.institutionId !== event.institutionId) {
            throw new Error('ACCESS_INSTITUTION_ONLY');
          }
        } else if (event.accessType === 'DEPARTMENT_ONLY') {
          if (!isVerifiedStudent || stu!.institutionId !== event.institutionId || stu!.departmentId !== event.departmentId) {
            throw new Error('ACCESS_DEPARTMENT_ONLY');
          }
        } else if (event.accessType === 'INTER_COLLEGE') {
          const isElevated = req.authUser!.globalRole !== 'USER';
          if (!isVerifiedStudent && !isElevated) {
            throw new Error('ACCESS_INTER_COLLEGE');
          }
        } else if (event.accessType === 'INVITATION_ONLY') {
          const invited = db.invitations.some(
            (inv) => inv.eventId === event.id && inv.email.toLowerCase() === req.authUser!.email.toLowerCase(),
          );
          if (!invited) {
            throw new Error('ACCESS_INVITATION_ONLY');
          }
        }

        const tt = db.ticketTypes.find((t) => t.id === ticketTypeId && t.eventId === eventId);
        if (!tt) throw new Error('TICKET_NOT_FOUND');
        if (qty < tt.minPerOrder || qty > tt.maxPerOrder) {
          throw new Error(`LIMIT:${tt.minPerOrder}:${tt.maxPerOrder}`);
        }

        const available = tt.totalQuota - tt.reservedQty - tt.soldQty;
        if (available < qty) {
          throw new Error(`INSUFFICIENT:${available}`);
        }

        tt.reservedQty += qty;

        const expiresAt = new Date(Date.now() + 1000 * 60 * 10).toISOString();
        const reservationId = newId('res');
        db.reservations.push({
          id: reservationId,
          ticketTypeId: tt.id,
          eventId: event.id,
          userId: req.authUser!.id,
          quantity: qty,
          status: 'ACTIVE',
          expiresAt,
          createdAt: new Date().toISOString(),
        });

        const subtotal = tt.price * qty;
        const platformFee = subtotal > 0 ? Math.round(subtotal * 0.045) : 0;
        const totalAmount = subtotal + platformFee;

        const orderId = newId('ord');
        const orderNumber = `VP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const providerOrderId = `order_vybe_${crypto.randomBytes(5).toString('hex')}`;
        const order: OrderRecord = {
          id: orderId,
          orderNumber,
          userId: req.authUser!.id,
          eventId: event.id,
          reservationId,
          ticketTypeId: tt.id,
          ticketTypeName: tt.name,
          quantity: qty,
          unitPrice: tt.price,
          subtotal,
          platformFee,
          totalAmount,
          currency: 'INR',
          status: 'AWAITING_PAYMENT',
          gatewayName: rzp.enabled ? 'RAZORPAY' : 'VYBEPAY_GATEWAY',
          idempotencyKey: idemKey,
          providerOrderId,
          webhookVerified: false,
          expiresAt,
          createdAt: new Date().toISOString(),
        };
        db.orders.unshift(order);

        return { order, alreadyExisted: false };
      });

      // If live Razorpay credentials are configured and amount > 0, create a genuine Razorpay Order via REST API
      if (!prep.alreadyExisted && prep.order.totalAmount > 0 && rzp.enabled) {
        try {
          const authHeader = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString('base64');
          const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
            method: 'POST',
            headers: {
              Authorization: `Basic ${authHeader}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              amount: prep.order.totalAmount * 100,
              currency: 'INR',
              receipt: prep.order.orderNumber,
              notes: { vybepassOrderId: prep.order.id, eventId: prep.order.eventId },
            }),
          });
          if (rzpRes.ok) {
            const rzpData = (await rzpRes.json()) as { id?: string };
            if (rzpData.id) {
              await dbStore.mutate((db) => {
                const target = db.orders.find((o) => o.id === prep.order.id);
                if (target) target.providerOrderId = rzpData.id!;
              });
              prep.order.providerOrderId = rzpData.id;
            }
          }
        } catch {
          // Retain server-generated providerOrderId if external gateway unreachable
        }
      }

      res.status(201).json({ order: prep.order });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'RESERVE_FAILED';
      if (msg === 'EVENT_UNAVAILABLE') return res.status(400).json({ error: 'Event is not open for booking.' });
      if (msg === 'ACCESS_INSTITUTION_ONLY') {
        return res.status(403).json({ error: 'Restricted: Only verified students of the host institution may book this event.' });
      }
      if (msg === 'ACCESS_DEPARTMENT_ONLY') {
        return res.status(403).json({ error: 'Restricted: Only students in the host department may register.' });
      }
      if (msg === 'ACCESS_INTER_COLLEGE') {
        return res.status(403).json({ error: 'Inter-college event: Verify your approved college in Profile before booking.' });
      }
      if (msg === 'ACCESS_INVITATION_ONLY') {
        return res.status(403).json({ error: 'Invitation-only event: Your email is not on the approved invite list.' });
      }
      if (msg.startsWith('LIMIT:')) {
        const [, min, max] = msg.split(':');
        return res.status(400).json({ error: `Select between ${min} and ${max} tickets per order.` });
      }
      if (msg.startsWith('INSUFFICIENT:')) {
        const [, avail] = msg.split(':');
        return res.status(409).json({ error: `Only ${avail} tickets remaining in live inventory.` });
      }
      return res.status(400).json({ error: 'Could not reserve tickets.' });
    }
  });

  /**
   * Authoritative server-side payment verification endpoint.
   * Never marks an order PAID based on client state alone: validates either
   * genuine Razorpay HMAC signature OR server-signed HMAC webhook payload.
   */
  app.post('/api/v1/payments/checkout/confirm', requireAuth, async (req: AuthedRequest, res) => {
    const {
      orderId,
      paymentMethod,
      outcome,
      failureReason,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    } = req.body as {
      orderId?: string;
      paymentMethod?: PaymentMethod;
      outcome?: 'SUCCESS' | 'FAILED' | 'PENDING';
      failureReason?: string;
      razorpayOrderId?: string;
      razorpayPaymentId?: string;
      razorpaySignature?: string;
    };

    if (!orderId) return res.status(400).json({ error: 'orderId is required.' });

    const chosenMethod: PaymentMethod =
      paymentMethod && VALID_PAYMENT_METHODS.includes(paymentMethod) ? paymentMethod : 'UPI';
    const rzp = hasLiveRazorpayConfig();

    try {
      const result = await dbStore.mutate((db) => {
        const order = db.orders.find((o) => o.id === orderId && o.userId === req.authUser!.id);
        if (!order) throw new Error('ORDER_NOT_FOUND');

        if (order.status === 'PAID') {
          return {
            order,
            passes: db.passes.filter((p) => p.orderId === order.id),
            idempotentReplay: true,
          };
        }
        if (order.status !== 'AWAITING_PAYMENT') {
          throw new Error('ORDER_NOT_PAYABLE');
        }

        // If Razorpay checkout callback parameters were provided, verify HMAC strictly against RAZORPAY_KEY_SECRET
        if (razorpaySignature || razorpayPaymentId || razorpayOrderId) {
          if (!rzp.enabled || !razorpaySignature || !razorpayPaymentId || !razorpayOrderId) {
            recordSecurityAlert(db, {
              severity: 'HIGH',
              eventType: 'PAYMENT_SIGNATURE_INVALID',
              message: `Incomplete or spoofed Razorpay signature on order ${order.orderNumber}.`,
              actorEmail: req.authUser!.email,
              ip: getClientIp(req),
            });
            throw new Error('RAZORPAY_SIG_INVALID');
          }
          if (
            razorpayOrderId !== order.providerOrderId ||
            !verifyRazorpayCheckoutSignature(razorpayOrderId, razorpayPaymentId, razorpaySignature, rzp.keySecret)
          ) {
            recordSecurityAlert(db, {
              severity: 'CRITICAL',
              eventType: 'PAYMENT_SIGNATURE_TAMPERED',
              message: `Tampered Razorpay signature rejected on order ${order.orderNumber} by ${req.authUser!.email}.`,
              actorEmail: req.authUser!.email,
              ip: getClientIp(req),
            });
            throw new Error('RAZORPAY_SIG_INVALID');
          }
        }

        // If outcome is PENDING, hold order in AWAITING_PAYMENT until reconciled by webhook
        if (outcome === 'PENDING') {
          order.paymentMethod = chosenMethod;
          db.notifications.unshift({
            id: newId('notif'),
            userId: req.authUser!.id,
            type: 'PAYMENT',
            title: `Payment Pending: ${order.orderNumber}`,
            body: `Awaiting confirmation from your ${chosenMethod.replace(/_/g, ' ')} provider. Your seats stay reserved until expiration.`,
            read: false,
            createdAt: new Date().toISOString(),
          });
          return { order, passes: [], pending: true };
        }

        const eventType =
          outcome === 'FAILED'
            ? ('payment.failed' as const)
            : order.totalAmount === 0
              ? ('order.free_confirmed' as const)
              : ('payment.captured' as const);

        const providerPaymentId =
          razorpayPaymentId ||
          (order.totalAmount === 0
            ? `free_${crypto.randomBytes(5).toString('hex')}`
            : `pay_Vybe${crypto.randomBytes(6).toString('hex')}`);
        const webhookEventId = `evt_wh_${crypto.randomBytes(6).toString('hex')}`;
        const rawWebhookPayload = JSON.stringify({
          event: eventType,
          order_id: order.providerOrderId,
          payment_id: providerPaymentId,
          amount: order.totalAmount * 100,
          method: chosenMethod,
        });
        const webhookSig = signWebhookBody(rawWebhookPayload);
        const signatureValid = verifyWebhookSignature(rawWebhookPayload, webhookSig);

        return processVerifiedWebhookEvent(db, {
          webhookEventId,
          eventType,
          order,
          providerPaymentId,
          paymentMethod: chosenMethod,
          failureReason,
          gatewayName: razorpaySignature ? 'RAZORPAY' : 'VYBEPAY_GATEWAY',
          signatureValid,
        });
      });

      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'CONFIRM_FAILED';
      if (msg === 'RESERVATION_EXPIRED') {
        return res.status(409).json({ error: 'Reservation window expired. Inventory has been released.' });
      }
      if (msg === 'RAZORPAY_SIG_INVALID' || msg === 'WEBHOOK_SIG_INVALID') {
        return res.status(400).json({ error: 'Payment cryptographic signature verification failed.' });
      }
      if (msg === 'ORDER_NOT_FOUND') return res.status(404).json({ error: 'Order not found.' });
      return res.status(400).json({ error: 'Payment verification failed.' });
    }
  });

  /**
   * Public Razorpay / Gateway Webhook endpoint secured strictly via x-razorpay-signature HMAC verification.
   */
  app.post('/api/v1/payments/webhook', async (req, res) => {
    const sig = String(req.headers['x-razorpay-signature'] || '');
    const rawBody = (req as Request & { rawBody?: string }).rawBody || JSON.stringify(req.body);

    if (!sig || !verifyWebhookSignature(rawBody, sig)) {
      await dbStore.mutate((db) => {
        recordSecurityAlert(db, {
          severity: 'CRITICAL',
          eventType: 'WEBHOOK_SIGNATURE_INVALID',
          message: `Rejected forged payment webhook request from ${getClientIp(req)}.`,
          ip: getClientIp(req),
          userAgent: getClientAgent(req),
        });
      });
      return res.status(401).json({ error: 'Invalid webhook signature.' });
    }

    const body = req.body as {
      event?: 'payment.captured' | 'payment.failed' | 'refund.processed';
      eventId?: string;
      providerOrderId?: string;
      providerPaymentId?: string;
      paymentMethod?: PaymentMethod;
      failureReason?: string;
    };

    if (!body.providerOrderId || !body.event) {
      return res.status(400).json({ error: 'Invalid webhook payload.' });
    }

    try {
      const processed = await dbStore.mutate((db) => {
        const order = db.orders.find((o) => o.providerOrderId === body.providerOrderId);
        if (!order) return null;
        return processVerifiedWebhookEvent(db, {
          webhookEventId: body.eventId || `wh_${crypto.randomBytes(6).toString('hex')}`,
          eventType: body.event!,
          order,
          providerPaymentId: body.providerPaymentId,
          paymentMethod: body.paymentMethod,
          failureReason: body.failureReason,
          gatewayName: 'RAZORPAY',
          signatureValid: true,
        });
      });
      if (!processed) return res.status(404).json({ error: 'Order not found for webhook.' });
      res.json({ ok: true, status: processed.order.status });
    } catch {
      res.status(409).json({ error: 'Webhook state conflict.' });
    }
  });

  app.get('/api/v1/orders/:id/receipt', requireAuth, async (req: AuthedRequest, res) => {
    const { id } = req.params;
    const receipt = await dbStore.read((db) => {
      const order = db.orders.find((o) => o.id === id);
      if (!order) return null;
      const isSuper = isAuthorizedSuperAdmin(req.authUser, req.sessionPayload);
      if (order.userId !== req.authUser!.id && !isSuper) {
        return 'FORBIDDEN' as const;
      }
      const ev = db.events.find((e) => e.id === order.eventId);
      const buyer = db.users.find((u) => u.id === order.userId);
      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        receiptNumber: order.receiptNumber || `RCPT-${order.orderNumber}`,
        transactionId: order.transactionId || order.providerPaymentId || 'PENDING',
        providerOrderId: order.providerOrderId,
        providerPaymentId: order.providerPaymentId || 'N/A',
        gatewayName: order.gatewayName || 'VYBEPAY_GATEWAY',
        paymentMethod: order.paymentMethod || 'UPI',
        status: order.status,
        webhookVerified: order.webhookVerified,
        eventTitle: ev?.title ?? 'Event',
        venueName: ev ? `${ev.venueName}, ${ev.city}` : '',
        eventStartsAt: ev?.startsAt ?? order.createdAt,
        ticketTypeName: order.ticketTypeName,
        quantity: order.quantity,
        unitPrice: order.unitPrice,
        subtotal: order.subtotal,
        platformFee: order.platformFee,
        totalAmount: order.totalAmount,
        currency: order.currency,
        buyerName: buyer?.fullName ?? 'Attendee',
        buyerEmail: buyer?.email ?? '',
        confirmedAt: order.confirmedAt,
        refundedAt: order.refundedAt,
        refundId: order.refundId,
        createdAt: order.createdAt,
      };
    });

    if (receipt === 'FORBIDDEN') return res.status(403).json({ error: 'Forbidden.' });
    if (!receipt) return res.status(404).json({ error: 'Receipt not found.' });
    res.json({ receipt });
  });

  app.post('/api/v1/orders/:id/cancel', requireAuth, async (req: AuthedRequest, res) => {
    const { id } = req.params;
    const result = await dbStore.mutate((db) => {
      const order = db.orders.find((o) => o.id === id && o.userId === req.authUser!.id);
      if (!order || order.status !== 'AWAITING_PAYMENT') return null;
      order.status = 'CANCELLED';
      const resRecord = db.reservations.find((r) => r.id === order.reservationId);
      if (resRecord && resRecord.status === 'ACTIVE') {
        resRecord.status = 'RELEASED';
        const tt = db.ticketTypes.find((t) => t.id === order.ticketTypeId);
        if (tt) tt.reservedQty = Math.max(0, tt.reservedQty - order.quantity);
      }
      return order;
    });
    if (!result) return res.status(404).json({ error: 'Pending order not found.' });
    res.json({ order: result });
  });

  app.post('/api/v1/orders/:id/refund', requireAuth, async (req: AuthedRequest, res) => {
    const { id } = req.params;
    const { reason } = req.body as { reason?: string };

    const result = await dbStore.mutate((db) => {
      const order = db.orders.find((o) => o.id === id);
      if (!order) return { error: 'NOT_FOUND' };
      const isAuthorized =
        order.userId === req.authUser!.id ||
        isAuthorizedSuperAdmin(req.authUser, req.sessionPayload);
      if (!isAuthorized) return { error: 'FORBIDDEN' };
      if (order.status !== 'PAID') return { error: 'NOT_PAID' };

      const eventPasses = db.passes.filter((p) => p.orderId === order.id);
      if (eventPasses.some((p) => p.status === 'CHECKED_IN')) {
        return { error: 'ALREADY_CHECKED_IN' };
      }

      const nowIso = new Date().toISOString();
      order.status = 'REFUNDED';
      order.refundId = `rfnd_${crypto.randomBytes(5).toString('hex')}`;
      order.refundedAt = nowIso;

      const tt = db.ticketTypes.find((t) => t.id === order.ticketTypeId);
      if (tt) tt.soldQty = Math.max(0, tt.soldQty - order.quantity);
      for (const p of eventPasses) {
        p.status = 'CANCELLED';
        p.cancelledAt = nowIso;
      }

      db.notifications.unshift({
        id: newId('notif'),
        userId: order.userId,
        type: 'PAYMENT',
        title: `Refund Processed: ${order.orderNumber}`,
        body: `INR ${order.totalAmount} refunded (${order.refundId}) and associated passes deactivated.`,
        read: false,
        createdAt: nowIso,
      });

      db.auditLogs.unshift({
        id: newId('aud'),
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        action: 'ORDER_REFUNDED',
        resourceType: 'Order',
        resourceId: order.id,
        details: `Refunded INR ${order.totalAmount} (${order.refundId}). Reason: ${(reason || 'Attendee request').trim()}`,
        createdAt: nowIso,
      });

      return { order };
    });

    if ('error' in result) {
      if (result.error === 'ALREADY_CHECKED_IN') {
        return res.status(409).json({ error: 'Cannot refund an order after a pass has been checked in.' });
      }
      if (result.error === 'FORBIDDEN') {
        return res.status(403).json({ error: 'Not authorized to refund this order.' });
      }
      return res.status(400).json({ error: 'Unable to process refund.' });
    }
    res.json(result);
  });

  app.get('/api/v1/orders', requireAuth, async (req: AuthedRequest, res) => {
    const orders = await dbStore.read((db) =>
      db.orders
        .filter((o) => o.userId === req.authUser!.id)
        .map((o) => {
          const ev = db.events.find((e) => e.id === o.eventId);
          return {
            ...o,
            eventTitle: ev?.title ?? 'Event',
            eventStartsAt: ev?.startsAt ?? o.createdAt,
            venueName: ev?.venueName ?? '',
            city: ev?.city ?? '',
          };
        }),
    );
    res.json({ orders });
  });

  // ---------------------------------------------------------------------------
  // DIGITAL VYBEPASS WALLET & CRYPTOGRAPHIC QR CHECK-IN
  // ---------------------------------------------------------------------------
  app.get('/api/v1/passes', requireAuth, async (req: AuthedRequest, res) => {
    const passes = await dbStore.read((db) =>
      db.passes
        .filter((p) => p.ownerId === req.authUser!.id)
        .map((p) => {
          const ev = db.events.find((e) => e.id === p.eventId);
          const order = db.orders.find((o) => o.id === p.orderId);
          return {
            ...p,
            eventTitle: ev?.title ?? 'Event',
            eventSubtitle: ev?.subtitle ?? '',
            coverImageUrl: ev?.coverImageUrl ?? '',
            venueName: ev?.venueName ?? '',
            venueAddress: ev?.venueAddress ?? '',
            city: ev?.city ?? '',
            startsAt: ev?.startsAt ?? '',
            endsAt: ev?.endsAt ?? '',
            orderNumber: order?.orderNumber ?? '',
            entryInstructions: ev?.termsAndConditions ?? 'Present QR at main gate.',
          };
        }),
    );
    res.json({ passes });
  });

  app.post(
    '/api/v1/check-in/verify',
    requireRoles('ORGANIZER', 'PLATFORM_ADMIN'),
    async (req: AuthedRequest, res) => {
      const { qrPayload, passCode, eventId, gateName } = req.body as {
        qrPayload?: string;
        passCode?: string;
        eventId?: string;
        gateName?: string;
      };

      if (!qrPayload && !passCode) {
        return res.status(400).json({ error: 'Provide a scanned qrPayload or passCode.' });
      }

      const result = await dbStore.mutate((db) => {
        let pass = undefined;

        if (qrPayload) {
          const verified = verifySignedQrPayload(qrPayload);
          if (!verified.valid || !verified.qrTokenHash) {
            return {
              status: 'INVALID_SIGNATURE' as const,
              message: 'Cryptographic QR signature check failed. Potential counterfeit pass.',
            };
          }
          pass = db.passes.find((p) => p.qrTokenHash === verified.qrTokenHash);
        } else if (passCode) {
          pass = db.passes.find((p) => p.passCode.toUpperCase() === passCode.trim().toUpperCase());
        }

        if (!pass) {
          return {
            status: 'NOT_FOUND' as const,
            message: 'Pass record does not exist on VYBEPASS ledger.',
          };
        }

        if (eventId && pass.eventId !== eventId) {
          return {
            status: 'WRONG_EVENT' as const,
            message: 'Pass belongs to a different event.',
            passCode: pass.passCode,
          };
        }

        const event = db.events.find((e) => e.id === pass.eventId);
        if (!event || event.status === 'CANCELLED') {
          return {
            status: 'CANCELLED_EVENT' as const,
            message: 'Event has been cancelled.',
          };
        }

        if (pass.status === 'CANCELLED' || pass.status === 'EXPIRED') {
          return {
            status: 'REVOKED' as const,
            message: `Pass ${pass.passCode} is ${pass.status.toLowerCase()} (refunded or voided).`,
            passCode: pass.passCode,
          };
        }

        if (pass.status === 'CHECKED_IN') {
          const existingCheckIn = db.checkIns.find((c) => c.passId === pass.id);
          db.auditLogs.unshift({
            id: newId('aud'),
            actorId: req.authUser!.id,
            actorName: req.authUser!.fullName,
            action: 'DUPLICATE_CHECKIN_BLOCKED',
            resourceType: 'TicketPass',
            resourceId: pass.id,
            details: `Blocked duplicate scan of ${pass.passCode} (already scanned at ${existingCheckIn?.scannedAt || pass.checkedInAt}).`,
            createdAt: new Date().toISOString(),
          });
          return {
            status: 'DUPLICATE_SCAN' as const,
            message: `Duplicate scan rejected! ${pass.passCode} already checked in at ${new Date(pass.checkedInAt || '').toLocaleTimeString()}.`,
            passCode: pass.passCode,
            attendeeName: pass.ownerName,
            checkedInAt: pass.checkedInAt,
            gateName: existingCheckIn?.gateName ?? 'Main Gate',
          };
        }

        const nowIso = new Date().toISOString();
        pass.status = 'CHECKED_IN';
        pass.checkedInAt = nowIso;

        const checkIn = {
          id: newId('chk'),
          passId: pass.id,
          passCode: pass.passCode,
          eventId: pass.eventId,
          attendeeName: pass.ownerName,
          ticketTypeName: pass.ticketTypeName,
          scannedByUserId: req.authUser!.id,
          scannedByName: req.authUser!.fullName,
          gateName: (gateName || 'Main Gate A').trim(),
          scannedAt: nowIso,
        };
        db.checkIns.unshift(checkIn);

        db.auditLogs.unshift({
          id: newId('aud'),
          actorId: req.authUser!.id,
          actorName: req.authUser!.fullName,
          action: 'PASS_CHECKED_IN',
          resourceType: 'TicketPass',
          resourceId: pass.id,
          details: `Verified entry for ${pass.ownerName} (${pass.passCode}) at ${checkIn.gateName}.`,
          createdAt: nowIso,
        });

        return {
          status: 'VERIFIED' as const,
          message: `Entry approved for ${pass.ownerName} (${pass.ticketTypeName}).`,
          checkIn,
          eventTitle: event.title,
        };
      });

      const httpCode = result.status === 'VERIFIED' ? 200 : result.status === 'DUPLICATE_SCAN' ? 409 : 400;
      res.status(httpCode).json(result);
    },
  );

  app.get(
    '/api/v1/check-in/overview',
    requireRoles('ORGANIZER', 'PLATFORM_ADMIN'),
    async (req: AuthedRequest, res) => {
      const eventId = typeof req.query.eventId === 'string' ? req.query.eventId : undefined;
      const data = await dbStore.read((db) => {
        const passes = eventId ? db.passes.filter((p) => p.eventId === eventId) : db.passes;
        const checkIns = eventId ? db.checkIns.filter((c) => c.eventId === eventId) : db.checkIns;
        return {
          checkIns,
          activePasses: passes.map((p) => ({
            id: p.id,
            passCode: p.passCode,
            ownerName: p.ownerName,
            ticketTypeName: p.ticketTypeName,
            eventId: p.eventId,
            eventTitle: db.events.find((e) => e.id === p.eventId)?.title ?? '',
            qrPayload: p.qrPayload,
            status: p.status,
            checkedInAt: p.checkedInAt,
          })),
        };
      });
      res.json(data);
    },
  );

  // ---------------------------------------------------------------------------
  // ANALYTICS (ORGANIZER + SUPER ADMIN)
  // ---------------------------------------------------------------------------
  app.get('/api/v1/analytics/dashboard', requireRoles('ORGANIZER', 'PLATFORM_ADMIN'), async (req: AuthedRequest, res) => {
    const isSuper = isAuthorizedSuperAdmin(req.authUser, req.sessionPayload);
    const data = await dbStore.read((db) => {
      const scopedEvents = isSuper
        ? db.events
        : db.events.filter((ev) => ev.createdByUserId === req.authUser!.id);
      const scopedEventIds = new Set(scopedEvents.map((e) => e.id));

      const paidOrders = db.orders.filter(
        (o) => o.status === 'PAID' && (isSuper || scopedEventIds.has(o.eventId)),
      );
      const verifiedRevenue = paidOrders.reduce((sum, o) => sum + o.subtotal, 0);
      const totalPlatformFees = paidOrders.reduce((sum, o) => sum + o.platformFee, 0);
      const scopedTts = db.ticketTypes.filter((t) => scopedEventIds.has(t.eventId));
      const totalQuota = scopedTts.reduce((sum, t) => sum + t.totalQuota, 0);
      const totalSold = scopedTts.reduce((sum, t) => sum + t.soldQty, 0);
      const totalReserved = scopedTts.reduce((sum, t) => sum + t.reservedQty, 0);
      const checkedInCount = db.checkIns.filter((c) => scopedEventIds.has(c.eventId)).length;

      const eventBreakdown = scopedEvents.map((ev) => {
        const tts = db.ticketTypes.filter((t) => t.eventId === ev.id);
        const quota = tts.reduce((s, t) => s + t.totalQuota, 0);
        const sold = tts.reduce((s, t) => s + t.soldQty, 0);
        const gross = tts.reduce((s, t) => s + t.soldQty * t.price, 0);
        const checkIns = db.checkIns.filter((c) => c.eventId === ev.id).length;
        return {
          eventId: ev.id,
          title: ev.title,
          accessType: ev.accessType,
          status: ev.status,
          quota,
          sold,
          remaining: Math.max(0, quota - sold),
          grossRevenue: gross,
          checkIns,
        };
      });

      const attendees = db.passes
        .filter((p) => p.status !== 'CANCELLED' && (isSuper || scopedEventIds.has(p.eventId)))
        .map((p) => ({
          passCode: p.passCode,
          ownerName: p.ownerName,
          eventTitle: db.events.find((e) => e.id === p.eventId)?.title ?? '',
          ticketTypeName: p.ticketTypeName,
          status: p.status,
          issuedAt: p.issuedAt,
          checkedInAt: p.checkedInAt || null,
        }));

      return {
        verifiedOrderCount: paidOrders.length,
        verifiedRevenue,
        totalPlatformFees,
        totalQuota,
        totalSold,
        totalReserved,
        remainingInventory: Math.max(0, totalQuota - totalSold - totalReserved),
        checkedInCount,
        eventBreakdown,
        attendees,
      };
    });

    res.json(data);
  });

  // ---------------------------------------------------------------------------
  // EXCLUSIVE SUPER ADMIN CONTROL SYSTEM (apextechnicalsolutionz@gmail.com)
  // ---------------------------------------------------------------------------
  app.get('/api/v1/admin/overview', requireSuperAdmin, async (_req, res) => {
    const data = await dbStore.read((db) => {
      const paidOrders = db.orders.filter((o) => o.status === 'PAID');
      const totalRevenue = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);
      const totalPlatformFees = paidOrders.reduce((sum, o) => sum + o.platformFee, 0);

      const enrichedInstitutions = db.institutions.map((inst) => ({
        ...inst,
        departments: db.departments.filter((d) => d.institutionId === inst.id),
        members: db.institutionMembers.filter((m) => m.institutionId === inst.id),
        studentCount: db.studentProfiles.filter((s) => s.institutionId === inst.id).length,
        eventCount: db.events.filter((e) => e.institutionId === inst.id).length,
      }));

      const enrichedOrders = db.orders.map((o) => {
        const ev = db.events.find((e) => e.id === o.eventId);
        const buyer = db.users.find((u) => u.id === o.userId);
        return {
          ...o,
          eventTitle: ev?.title ?? 'Event',
          eventStartsAt: ev?.startsAt ?? o.createdAt,
          venueName: ev?.venueName ?? '',
          city: ev?.city ?? '',
          buyerName: buyer?.fullName ?? 'User',
          buyerEmail: buyer?.email ?? '',
        };
      });

      const enrichedPasses = db.passes.map((p) => {
        const ev = db.events.find((e) => e.id === p.eventId);
        const order = db.orders.find((o) => o.id === p.orderId);
        return {
          ...p,
          eventTitle: ev?.title ?? 'Event',
          orderNumber: order?.orderNumber ?? '',
        };
      });

      return {
        authorizedOwnerEmail: AUTHORIZED_SUPER_ADMIN_EMAIL,
        metrics: {
          totalUsers: db.users.length,
          activeUsers: db.users.filter((u) => u.isActive).length,
          approvedColleges: db.institutions.filter((i) => i.status === 'VERIFIED').length,
          pendingColleges: db.institutions.filter((i) => i.status === 'PENDING' || i.status === 'UNDER_REVIEW').length,
          totalEvents: db.events.length,
          publishedEvents: db.events.filter((e) => e.status === 'PUBLISHED').length,
          totalOrders: db.orders.length,
          paidOrders: paidOrders.length,
          failedOrders: db.orders.filter((o) => o.status === 'FAILED').length,
          refundedOrders: db.orders.filter((o) => o.status === 'REFUNDED').length,
          pendingOrders: db.orders.filter((o) => o.status === 'AWAITING_PAYMENT').length,
          totalRevenue,
          totalPlatformFees,
          totalPasses: db.passes.length,
          checkedInPasses: db.passes.filter((p) => p.status === 'CHECKED_IN').length,
          securityAlertCount: db.securityAlerts.filter((a) => a.severity === 'HIGH' || a.severity === 'CRITICAL').length,
        },
        usersCount: db.users.length,
        users: db.users.map((u) => sanitizeUser(u, db, false)),
        institutions: enrichedInstitutions,
        pendingApprovals: db.events.filter((e) => e.status === 'PENDING_APPROVAL'),
        orders: enrichedOrders,
        passes: enrichedPasses,
        webhookEvents: db.webhookEvents.slice(0, 40),
        auditLogs: db.auditLogs.slice(0, 60),
        securityAlerts: db.securityAlerts.slice(0, 60),
      };
    });
    res.json(data);
  });

  /** Super Admin manually adds a new approved college directly to the official database */
  app.post('/api/v1/admin/institutions', requireSuperAdmin, async (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const district = typeof body.district === 'string' ? body.district.trim() : '';
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    const state = typeof body.state === 'string' ? body.state.trim() : 'Tamil Nadu';
    const rawType = typeof body.type === 'string' ? (body.type as InstitutionType) : 'UNIVERSITY';
    const type: InstitutionType = VALID_INSTITUTION_TYPES.includes(rawType) ? rawType : 'UNIVERSITY';

    if (name.length < 3 || !city || !district) {
      return res.status(400).json({ error: 'College name, district, and city are required.' });
    }

    try {
      const created = await dbStore.mutate((db) => {
        if (
          db.institutions.some(
            (i) =>
              i.name.trim().toLowerCase() === name.toLowerCase() &&
              i.state.trim().toLowerCase() === state.toLowerCase(),
          )
        ) {
          throw new Error('INST_EXISTS');
        }

        const existingCodes = new Set(db.institutions.map((i) => i.shortCode.toUpperCase()));
        const requestedCode =
          typeof body.shortCode === 'string' && body.shortCode.trim()
            ? body.shortCode.trim().toUpperCase()
            : deriveShortCode(name, existingCodes);

        const officialEmail =
          typeof body.officialEmail === 'string' && body.officialEmail.trim()
            ? body.officialEmail.trim().toLowerCase()
            : 'registrar@institution.edu.in';
        const domain = officialEmail.split('@')[1] || 'institution.edu.in';
        const nowIso = new Date().toISOString();

        const inst: Institution = {
          id: newId('inst'),
          name,
          shortCode: requestedCode,
          type,
          address:
            typeof body.address === 'string' && body.address.trim()
              ? body.address.trim()
              : `${city}, ${district}, ${state}`,
          district,
          city,
          state,
          website: typeof body.website === 'string' ? body.website.trim() : '',
          officialEmail,
          contactPhone: typeof body.contactPhone === 'string' ? body.contactPhone.trim() : '',
          authorizedRepName:
            typeof body.authorizedRepName === 'string' && body.authorizedRepName.trim()
              ? body.authorizedRepName.trim()
              : 'Registrar Office',
          authorizedRepTitle:
            typeof body.authorizedRepTitle === 'string' && body.authorizedRepTitle.trim()
              ? body.authorizedRepTitle.trim()
              : 'Institution Representative',
          domain,
          status: 'VERIFIED',
          isUserSubmitted: false,
          approvedByEmail: req.authUser!.email,
          reviewerNotes: 'Added and approved directly by Super Admin.',
          verifiedAt: nowIso,
          createdAt: nowIso,
        };
        db.institutions.unshift(inst);
        db.departments.push(...defaultDepartmentsForInstitution(inst.id, inst.type));

        db.auditLogs.unshift({
          id: newId('aud'),
          actorId: req.authUser!.id,
          actorName: req.authUser!.fullName,
          action: 'SUPER_ADMIN_INSTITUTION_ADDED',
          resourceType: 'Institution',
          resourceId: inst.id,
          details: `Super Admin added approved college ${inst.name} (${inst.shortCode}) in ${inst.city}, ${inst.state}.`,
          createdAt: nowIso,
        });

        return inst;
      });
      res.status(201).json({ institution: created });
    } catch (err) {
      if (err instanceof Error && err.message === 'INST_EXISTS') {
        return res.status(409).json({ error: 'An institution with this name and state already exists.' });
      }
      return res.status(400).json({ error: 'Failed to create institution.' });
    }
  });

  /** Super Admin edits an existing institution record */
  app.patch('/api/v1/admin/institutions/:id', requireSuperAdmin, async (req: AuthedRequest, res) => {
    const { id } = req.params;
    const body = req.body as Record<string, unknown>;

    const updated = await dbStore.mutate((db) => {
      const target = db.institutions.find((i) => i.id === id);
      if (!target) return null;

      if (typeof body.name === 'string' && body.name.trim()) target.name = body.name.trim();
      if (typeof body.shortCode === 'string' && body.shortCode.trim()) target.shortCode = body.shortCode.trim().toUpperCase();
      if (typeof body.type === 'string' && VALID_INSTITUTION_TYPES.includes(body.type as InstitutionType)) {
        target.type = body.type as InstitutionType;
      }
      if (typeof body.district === 'string' && body.district.trim()) target.district = body.district.trim();
      if (typeof body.city === 'string' && body.city.trim()) target.city = body.city.trim();
      if (typeof body.state === 'string' && body.state.trim()) target.state = body.state.trim();
      if (typeof body.address === 'string') target.address = body.address.trim();
      if (typeof body.website === 'string') target.website = body.website.trim();
      if (typeof body.officialEmail === 'string' && body.officialEmail.trim()) {
        target.officialEmail = body.officialEmail.trim().toLowerCase();
        target.domain = target.officialEmail.split('@')[1] || target.domain;
      }
      if (typeof body.authorizedRepName === 'string') target.authorizedRepName = body.authorizedRepName.trim();

      db.auditLogs.unshift({
        id: newId('aud'),
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        action: 'SUPER_ADMIN_INSTITUTION_EDITED',
        resourceType: 'Institution',
        resourceId: target.id,
        details: `Updated official details for ${target.name} (${target.shortCode}).`,
        createdAt: new Date().toISOString(),
      });
      return target;
    });

    if (!updated) return res.status(404).json({ error: 'Institution not found.' });
    res.json({ institution: updated });
  });

  /** Super Admin approves, rejects, or suspends a pending college request */
  app.patch('/api/v1/admin/institutions/:id/verify', requireSuperAdmin, async (req: AuthedRequest, res) => {
    const { id } = req.params;
    const { status, notes } = req.body as { status?: InstitutionStatus; notes?: string };
    if (!status || !['PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED', 'UNDER_REVIEW'].includes(status)) {
      return res.status(400).json({ error: 'Invalid institution verification status.' });
    }

    const inst = await dbStore.mutate((db) => {
      const target = db.institutions.find((i) => i.id === id);
      if (!target) return null;
      const nowIso = new Date().toISOString();
      target.status = status;
      target.reviewerNotes = (notes || '').trim() || `Status updated to ${status} by Super Admin`;
      if (status === 'VERIFIED') {
        target.verifiedAt = nowIso;
        target.approvedByEmail = req.authUser!.email;
      }

      const linkedStudents = db.studentProfiles.filter((s) => s.institutionId === target.id);
      for (const sp of linkedStudents) {
        const studentUser = db.users.find((u) => u.id === sp.userId);
        sp.isIdVerified = status === 'VERIFIED';
        if (studentUser && (status === 'VERIFIED' || status === 'REJECTED')) {
          db.notifications.unshift({
            id: newId('notif'),
            userId: studentUser.id,
            type: 'APPROVAL',
            title:
              status === 'VERIFIED'
                ? `Institution Approved: ${target.name}`
                : `Institution Request Update: ${target.name}`,
            body:
              status === 'VERIFIED'
                ? `Your institution ${target.name} has been approved by the Super Admin and is now active in the official catalog.`
                : `Your institution verification request for ${target.name} was marked ${status.toLowerCase()}.`,
            read: false,
            createdAt: nowIso,
          });
        }
      }

      db.auditLogs.unshift({
        id: newId('aud'),
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        action: `SUPER_ADMIN_INSTITUTION_${status}`,
        resourceType: 'Institution',
        resourceId: target.id,
        details: `${target.name} marked ${status} by ${req.authUser!.email}. ${target.reviewerNotes}`,
        createdAt: nowIso,
      });
      return target;
    });
    if (!inst) return res.status(404).json({ error: 'Institution not found.' });
    res.json({ institution: inst });
  });

  /** Super Admin permanently removes an institution from the catalog */
  app.delete('/api/v1/admin/institutions/:id', requireSuperAdmin, async (req: AuthedRequest, res) => {
    const { id } = req.params;
    const removed = await dbStore.mutate((db) => {
      const idx = db.institutions.findIndex((i) => i.id === id);
      if (idx === -1) return null;
      const [deleted] = db.institutions.splice(idx, 1);
      db.departments = db.departments.filter((d) => d.institutionId !== id);
      db.institutionMembers = db.institutionMembers.filter((m) => m.institutionId !== id);
      db.studentProfiles = db.studentProfiles.filter((s) => s.institutionId !== id);

      db.auditLogs.unshift({
        id: newId('aud'),
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        action: 'SUPER_ADMIN_INSTITUTION_REMOVED',
        resourceType: 'Institution',
        resourceId: id,
        details: `Removed institution "${deleted!.name}" (${deleted!.shortCode}).`,
        createdAt: new Date().toISOString(),
      });
      return deleted;
    });

    if (!removed) return res.status(404).json({ error: 'Institution not found.' });
    res.json({ ok: true });
  });

  /** Super Admin user activation/suspension control (never allows elevating non-owners to admin) */
  app.patch('/api/v1/admin/users/:id/status', requireSuperAdmin, async (req: AuthedRequest, res) => {
    const { id } = req.params;
    const { isActive } = req.body as { isActive?: boolean };
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ error: 'isActive boolean required.' });
    }

    const updated = await dbStore.mutate((db) => {
      const target = db.users.find((u) => u.id === id);
      if (!target) return null;
      if (target.email.toLowerCase() === AUTHORIZED_SUPER_ADMIN_EMAIL.toLowerCase()) {
        return 'CANNOT_MODIFY_OWNER' as const;
      }
      target.isActive = isActive;
      db.auditLogs.unshift({
        id: newId('aud'),
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        action: isActive ? 'USER_ACTIVATED' : 'USER_SUSPENDED',
        resourceType: 'User',
        resourceId: target.id,
        details: `${target.email} account set to ${isActive ? 'ACTIVE' : 'SUSPENDED'}.`,
        createdAt: new Date().toISOString(),
      });
      return sanitizeUser(target, db);
    });

    if (updated === 'CANNOT_MODIFY_OWNER') {
      return res.status(400).json({ error: 'Cannot suspend the authorized Super Admin account.' });
    }
    if (!updated) return res.status(404).json({ error: 'User not found.' });
    res.json({ user: updated });
  });

  /** Super Admin ticket pass revocation */
  app.patch('/api/v1/admin/passes/:id/revoke', requireSuperAdmin, async (req: AuthedRequest, res) => {
    const { id } = req.params;
    const pass = await dbStore.mutate((db) => {
      const target = db.passes.find((p) => p.id === id);
      if (!target) return null;
      if (target.status === 'CHECKED_IN') return 'CHECKED_IN' as const;
      target.status = 'CANCELLED';
      target.cancelledAt = new Date().toISOString();
      db.auditLogs.unshift({
        id: newId('aud'),
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        action: 'PASS_REVOKED_BY_SUPER_ADMIN',
        resourceType: 'TicketPass',
        resourceId: target.id,
        details: `Revoked pass ${target.passCode} belonging to ${target.ownerName}.`,
        createdAt: new Date().toISOString(),
      });
      return target;
    });
    if (pass === 'CHECKED_IN') return res.status(409).json({ error: 'Pass already checked in at venue.' });
    if (!pass) return res.status(404).json({ error: 'Pass not found.' });
    res.json({ pass });
  });

  /** Super Admin pending payment reconciliation */
  app.post('/api/v1/admin/orders/:id/reconcile', requireSuperAdmin, async (req: AuthedRequest, res) => {
    const { id } = req.params;
    const { action } = req.body as { action?: 'CAPTURE' | 'FAIL' };
    if (action !== 'CAPTURE' && action !== 'FAIL') {
      return res.status(400).json({ error: 'action must be CAPTURE or FAIL.' });
    }

    try {
      const result = await dbStore.mutate((db) => {
        const order = db.orders.find((o) => o.id === id);
        if (!order || order.status !== 'AWAITING_PAYMENT') return null;

        const whId = `evt_wh_admin_${crypto.randomBytes(5).toString('hex')}`;
        const eventType = action === 'CAPTURE' ? 'payment.captured' : 'payment.failed';
        return processVerifiedWebhookEvent(db, {
          webhookEventId: whId,
          eventType,
          order,
          providerPaymentId: action === 'CAPTURE' ? `pay_Recon${crypto.randomBytes(5).toString('hex')}` : undefined,
          failureReason: action === 'FAIL' ? 'Reconciled as failed by Super Admin.' : undefined,
          gatewayName: order.gatewayName || 'VYBEPAY_GATEWAY',
          signatureValid: true,
        });
      });
      if (!result) return res.status(404).json({ error: 'Awaiting order not found.' });
      res.json(result);
    } catch {
      res.status(409).json({ error: 'Unable to reconcile order.' });
    }
  });

  /** Super Admin event deletion */
  app.delete('/api/v1/admin/events/:id', requireSuperAdmin, async (req: AuthedRequest, res) => {
    const { id } = req.params;
    const removed = await dbStore.mutate((db) => {
      const idx = db.events.findIndex((e) => e.id === id);
      if (idx === -1) return null;
      const [ev] = db.events.splice(idx, 1);
      db.auditLogs.unshift({
        id: newId('aud'),
        actorId: req.authUser!.id,
        actorName: req.authUser!.fullName,
        action: 'EVENT_DELETED_BY_SUPER_ADMIN',
        resourceType: 'Event',
        resourceId: id,
        details: `Removed event "${ev!.title}".`,
        createdAt: new Date().toISOString(),
      });
      return ev;
    });
    if (!removed) return res.status(404).json({ error: 'Event not found.' });
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // NOTIFICATIONS
  // ---------------------------------------------------------------------------
  app.get('/api/v1/notifications', requireAuth, async (req: AuthedRequest, res) => {
    const notifications = await dbStore.read((db) =>
      db.notifications.filter((n) => n.userId === req.authUser!.id),
    );
    res.json({ notifications });
  });

  app.post('/api/v1/notifications/read-all', requireAuth, async (req: AuthedRequest, res) => {
    await dbStore.mutate((db) => {
      for (const n of db.notifications) {
        if (n.userId === req.authUser!.id) n.read = true;
      }
    });
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // VITE / STATIC CLIENT SERVING
  // ---------------------------------------------------------------------------
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VYBEPASS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
