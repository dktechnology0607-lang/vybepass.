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

export type PaymentMethod = 'UPI' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'NETBANKING' | 'WALLET';

export interface StudentProfileView {
  id: string;
  institutionId: string;
  departmentId: string;
  departmentCustomName?: string;
  academicYear: number;
  registrationNumber: string;
  isIdVerified: boolean;
  institutionName: string;
  institutionShortCode: string;
  institutionType: InstitutionType;
  institutionState: string;
  institutionDistrict: string;
  institutionCity: string;
  institutionStatus: InstitutionStatus;
  departmentName: string;
  departmentCode: string;
}

export interface UserView {
  id: string;
  email: string;
  phone: string;
  globalRole: GlobalRole;
  fullName: string;
  city: string;
  avatarInitials: string;
  notifyEmail: boolean;
  notifyPush: boolean;
  isActive?: boolean;
  isSuperAdmin?: boolean;
  lastLoginAt?: string;
  createdAt?: string;
  studentProfile: StudentProfileView | null;
}

export interface DepartmentItem {
  id: string;
  institutionId: string;
  name: string;
  code: string;
  headName: string;
}

export interface InstitutionMemberItem {
  id: string;
  institutionId: string;
  userId: string;
  fullName: string;
  email: string;
  role: 'INSTITUTION_ADMIN' | 'FACULTY_COORDINATOR' | 'STUDENT_COORDINATOR' | 'VOLUNTEER_SCANNER';
  joinedAt: string;
}

export interface InstitutionView {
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
  submittedByEmail?: string;
  approvedByEmail?: string;
  reviewerNotes?: string;
  verifiedAt?: string;
  departments: DepartmentItem[];
  members: InstitutionMemberItem[];
  studentCount: number;
  eventCount: number;
}

export interface EventCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export interface TicketTypeView {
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
  availableQty: number;
}

export interface EventView {
  id: string;
  title: string;
  slug: string;
  subtitle: string;
  description: string;
  coverImageUrl: string;
  categoryId: string;
  categoryName: string;
  institutionId?: string;
  institutionName?: string | null;
  institutionShortCode?: string | null;
  departmentId?: string;
  departmentName?: string | null;
  organizerName: string;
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
  minPrice: number;
  totalAvailable: number;
  totalSold: number;
  ticketTypes: TicketTypeView[];
  isSaved: boolean;
}

export interface OrderView {
  id: string;
  orderNumber: string;
  eventId: string;
  eventTitle: string;
  eventStartsAt: string;
  venueName: string;
  city: string;
  ticketTypeName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  platformFee: number;
  totalAmount: number;
  currency: 'INR';
  status: 'AWAITING_PAYMENT' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED';
  paymentMethod?: PaymentMethod;
  transactionId?: string;
  receiptNumber?: string;
  gatewayName?: 'RAZORPAY' | 'VYBEPAY_GATEWAY';
  failureReason?: string;
  refundId?: string;
  refundedAt?: string;
  providerOrderId: string;
  providerPaymentId?: string;
  webhookVerified: boolean;
  buyerName?: string;
  buyerEmail?: string;
  expiresAt: string;
  confirmedAt?: string;
  createdAt: string;
}

export interface PaymentReceiptView {
  orderId: string;
  orderNumber: string;
  receiptNumber: string;
  transactionId: string;
  providerOrderId: string;
  providerPaymentId: string;
  gatewayName: string;
  paymentMethod: PaymentMethod;
  status: string;
  webhookVerified: boolean;
  eventTitle: string;
  venueName: string;
  eventStartsAt: string;
  ticketTypeName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  platformFee: number;
  totalAmount: number;
  currency: string;
  buyerName: string;
  buyerEmail: string;
  confirmedAt?: string;
  refundedAt?: string;
  refundId?: string;
  createdAt: string;
}

export interface TicketPassView {
  id: string;
  passCode: string;
  orderId: string;
  orderNumber: string;
  eventId: string;
  eventTitle: string;
  eventSubtitle: string;
  coverImageUrl: string;
  venueName: string;
  venueAddress: string;
  city: string;
  startsAt: string;
  endsAt: string;
  ticketTypeName: string;
  ownerName: string;
  qrPayload: string;
  status: 'ACTIVE' | 'CHECKED_IN' | 'CANCELLED' | 'EXPIRED';
  issuedAt: string;
  checkedInAt?: string;
  entryInstructions: string;
}

export interface CheckInItem {
  id: string;
  passId: string;
  passCode: string;
  eventId: string;
  attendeeName: string;
  ticketTypeName: string;
  scannedByName: string;
  gateName: string;
  scannedAt: string;
}

export interface NotificationItem {
  id: string;
  type: 'BOOKING' | 'PAYMENT' | 'APPROVAL' | 'REMINDER' | 'SECURITY';
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface AnalyticsDashboard {
  verifiedOrderCount: number;
  verifiedRevenue: number;
  totalPlatformFees: number;
  totalQuota: number;
  totalSold: number;
  totalReserved: number;
  remainingInventory: number;
  checkedInCount: number;
  eventBreakdown: Array<{
    eventId: string;
    title: string;
    accessType: EventAccessType;
    status: EventStatus;
    quota: number;
    sold: number;
    remaining: number;
    grossRevenue: number;
    checkIns: number;
  }>;
  attendees: Array<{
    passCode: string;
    ownerName: string;
    eventTitle: string;
    ticketTypeName: string;
    status: string;
    issuedAt: string;
    checkedInAt: string | null;
  }>;
}

export interface SecurityAlertItem {
  id: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  eventType: string;
  message: string;
  actorEmail?: string;
  ip?: string;
  userAgent?: string;
  createdAt: string;
}

export interface AdminOverview {
  authorizedOwnerEmail: string;
  metrics: {
    totalUsers: number;
    activeUsers: number;
    approvedColleges: number;
    pendingColleges: number;
    totalEvents: number;
    publishedEvents: number;
    totalOrders: number;
    paidOrders: number;
    failedOrders: number;
    refundedOrders: number;
    pendingOrders: number;
    totalRevenue: number;
    totalPlatformFees: number;
    totalPasses: number;
    checkedInPasses: number;
    securityAlertCount: number;
  };
  usersCount: number;
  users: UserView[];
  institutions: InstitutionView[];
  pendingApprovals: Array<{ id: string; title: string; accessType: EventAccessType; city: string; startsAt: string }>;
  orders: OrderView[];
  passes: Array<{
    id: string;
    passCode: string;
    orderNumber: string;
    eventTitle: string;
    ticketTypeName: string;
    ownerName: string;
    status: 'ACTIVE' | 'CHECKED_IN' | 'CANCELLED' | 'EXPIRED';
    issuedAt: string;
    checkedInAt?: string;
  }>;
  webhookEvents: Array<{ id: string; eventId: string; providerOrderId: string; eventType: string; signatureValid: boolean; processedAt: string }>;
  auditLogs: Array<{ id: string; actorName: string; action: string; resourceType: string; resourceId: string; details: string; createdAt: string }>;
  securityAlerts: SecurityAlertItem[];
}
