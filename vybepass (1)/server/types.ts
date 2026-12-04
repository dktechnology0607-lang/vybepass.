export type GlobalRole = 'USER' | 'ORGANIZER' | 'COLLEGE_ADMIN' | 'PLATFORM_ADMIN';

export type InstitutionType =
  | 'UNIVERSITY'
  | 'ENGINEERING_COLLEGE'
  | 'ARTS_SCIENCE_COLLEGE'
  | 'MEDICAL_INSTITUTE'
  | 'POLYTECHNIC'
  | 'BUSINESS_SCHOOL'
  | 'LAW_COLLEGE'
  | 'DESIGN_ARCHITECTURE';

export type InstitutionStatus =
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'VERIFIED'
  | 'REJECTED'
  | 'SUSPENDED';

export type EventAccessType =
  | 'PUBLIC'
  | 'INTER_COLLEGE'
  | 'INSTITUTION_ONLY'
  | 'DEPARTMENT_ONLY'
  | 'INVITATION_ONLY';

export type EventStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'CANCELLED'
  | 'REJECTED';

export type ReservationStatus = 'ACTIVE' | 'CONFIRMED' | 'EXPIRED' | 'RELEASED';
export type OrderStatus = 'AWAITING_PAYMENT' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED';
export type PaymentMethod = 'UPI' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'NETBANKING' | 'WALLET';
export type TicketPassStatus = 'ACTIVE' | 'CHECKED_IN' | 'CANCELLED' | 'EXPIRED';

export interface UserRecord {
  id: string;
  email: string;
  phone: string;
  passwordHash: string;
  globalRole: GlobalRole;
  fullName: string;
  city: string;
  avatarInitials: string;
  notifyEmail: boolean;
  notifyPush: boolean;
  isActive: boolean;
  mfaEnabled?: boolean;
  lastLoginAt?: string;
  lastLoginIp?: string;
  createdAt: string;
}

export interface InstitutionDepartment {
  id: string;
  institutionId: string;
  name: string;
  code: string;
  headName: string;
}

export interface InstitutionMember {
  id: string;
  institutionId: string;
  userId: string;
  fullName: string;
  email: string;
  role: 'INSTITUTION_ADMIN' | 'FACULTY_COORDINATOR' | 'STUDENT_COORDINATOR' | 'VOLUNTEER_SCANNER';
  joinedAt: string;
}

export interface Institution {
  id: string;
  name: string;
  shortCode: string;
  type: InstitutionType;
  address: string;
  district: string;
  city: string;
  state: string;
  website: string;
  officialEmail: string;
  contactPhone: string;
  authorizedRepName: string;
  authorizedRepTitle: string;
  domain: string;
  status: InstitutionStatus;
  isUserSubmitted?: boolean;
  submittedByUserId?: string;
  submittedByEmail?: string;
  reviewerNotes?: string;
  approvedByEmail?: string;
  verifiedAt?: string;
  createdAt: string;
}

export interface StudentProfile {
  id: string;
  userId: string;
  institutionId: string;
  departmentId: string;
  departmentCustomName?: string;
  academicYear: number;
  registrationNumber: string;
  isIdVerified: boolean;
  createdAt: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  contactEmail: string;
  website: string;
  ownerUserId: string;
  status: 'PENDING' | 'VERIFIED' | 'SUSPENDED';
  createdAt: string;
}

export interface EventCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export interface TicketTypeRecord {
  id: string;
  eventId: string;
  name: string;
  description: string;
  price: number;
  currency: 'INR';
  minPerOrder: number;
  maxPerOrder: number;
  totalQuota: number;
  reservedQty: number;
  soldQty: number;
  salesStartAt: string;
  salesEndAt: string;
}

export interface EventRecord {
  id: string;
  title: string;
  slug: string;
  subtitle: string;
  description: string;
  coverImageUrl: string;
  categoryId: string;
  organizationId?: string;
  institutionId?: string;
  departmentId?: string;
  createdByUserId: string;
  venueName: string;
  venueAddress: string;
  city: string;
  startsAt: string;
  endsAt: string;
  accessType: EventAccessType;
  status: EventStatus;
  approvalNotes?: string;
  termsAndConditions: string;
  cancellationPolicy: string;
  contactEmail: string;
  contactPhone: string;
  isFeatured: boolean;
  popularityScore: number;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryReservation {
  id: string;
  ticketTypeId: string;
  eventId: string;
  userId: string;
  quantity: number;
  status: ReservationStatus;
  expiresAt: string;
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  eventId: string;
  reservationId: string;
  ticketTypeId: string;
  ticketTypeName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  platformFee: number;
  totalAmount: number;
  currency: 'INR';
  status: OrderStatus;
  paymentMethod?: PaymentMethod;
  transactionId?: string;
  receiptNumber?: string;
  gatewayName?: 'RAZORPAY' | 'VYBEPAY_GATEWAY';
  failureReason?: string;
  refundId?: string;
  refundedAt?: string;
  idempotencyKey: string;
  providerOrderId: string;
  providerPaymentId?: string;
  webhookVerified: boolean;
  expiresAt: string;
  confirmedAt?: string;
  createdAt: string;
}

export interface PaymentWebhookEventRecord {
  id: string;
  eventId: string;
  providerOrderId: string;
  eventType: string;
  signatureValid: boolean;
  processedAt: string;
}

export interface TicketPassRecord {
  id: string;
  passCode: string;
  orderId: string;
  eventId: string;
  ticketTypeId: string;
  ticketTypeName: string;
  ownerId: string;
  ownerName: string;
  qrPayload: string;
  qrTokenHash: string;
  status: TicketPassStatus;
  issuedAt: string;
  checkedInAt?: string;
  cancelledAt?: string;
}

export interface CheckInRecord {
  id: string;
  passId: string;
  passCode: string;
  eventId: string;
  attendeeName: string;
  ticketTypeName: string;
  scannedByUserId: string;
  scannedByName: string;
  gateName: string;
  scannedAt: string;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  type: 'BOOKING' | 'PAYMENT' | 'APPROVAL' | 'REMINDER' | 'SECURITY';
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  resourceType: string;
  resourceId: string;
  details: string;
  createdAt: string;
}

export interface SecurityAlertRecord {
  id: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  eventType: string;
  message: string;
  actorEmail?: string;
  ip?: string;
  userAgent?: string;
  createdAt: string;
}

export interface SuperAdminMfaChallenge {
  id: string;
  email: string;
  otpHash: string;
  expiresAt: number;
  attempts: number;
  ip: string;
  userAgent: string;
}

export interface DatabaseState {
  users: UserRecord[];
  institutions: Institution[];
  departments: InstitutionDepartment[];
  institutionMembers: InstitutionMember[];
  studentProfiles: StudentProfile[];
  organizations: Organization[];
  categories: EventCategory[];
  events: EventRecord[];
  ticketTypes: TicketTypeRecord[];
  reservations: InventoryReservation[];
  orders: OrderRecord[];
  webhookEvents: PaymentWebhookEventRecord[];
  passes: TicketPassRecord[];
  checkIns: CheckInRecord[];
  favorites: Array<{ userId: string; eventId: string }>;
  invitations: Array<{ eventId: string; email: string }>;
  notifications: NotificationRecord[];
  auditLogs: AuditLogRecord[];
  securityAlerts: SecurityAlertRecord[];
  superAdminClaimed: boolean;
  superAdminTotpSecret: string;
  superAdminMfaChallenges: SuperAdminMfaChallenge[];
  revokedTokenJtis: string[];
}
