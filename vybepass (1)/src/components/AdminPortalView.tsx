import {
  Activity,
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  Edit3,
  Lock,
  Plus,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../api/client';
import {
  formatInstitutionStatus,
  formatInstitutionType,
  INDIAN_STATES_AND_UTS,
  INSTITUTION_TYPE_OPTIONS,
} from '../constants/institutions';
import type {
  AdminOverview,
  EventView,
  InstitutionStatus,
  InstitutionType,
  InstitutionView,
  UserView,
} from '../types';
import { GlassSegmentedTabs, GlassSelect } from './GlassControls';
import { ThemedIllustration } from './ThemedMedia';

interface AdminPortalViewProps {
  user: UserView | null;
  allEvents: EventView[];
  onRefresh: () => void;
  onOpenSuperAdminLogin: () => void;
  onViewReceipt: (orderId: string) => void;
}

type AdminSection = 'overview' | 'colleges' | 'events' | 'payments' | 'security';

export function AdminPortalView({
  user,
  allEvents,
  onRefresh,
  onOpenSuperAdminLogin,
  onViewReceipt,
}: AdminPortalViewProps) {
  const isSuperAdmin = Boolean(user?.isSuperAdmin);
  const [section, setSection] = useState<AdminSection>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [orderFilter, setOrderFilter] = useState<'ALL' | 'PAID' | 'AWAITING_PAYMENT' | 'FAILED' | 'REFUNDED'>('ALL');
  const [catName, setCatName] = useState('');
  const [showAddCollege, setShowAddCollege] = useState(false);
  const [editingInst, setEditingInst] = useState<InstitutionView | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [collegeForm, setCollegeForm] = useState({
    name: '',
    shortCode: '',
    type: 'ENGINEERING_COLLEGE' as InstitutionType,
    state: 'Tamil Nadu',
    district: '',
    city: '',
    officialEmail: '',
    authorizedRepName: '',
  });

  const stateOptions = useMemo(
    () => INDIAN_STATES_AND_UTS.map((s) => ({ value: s, label: s })),
    [],
  );

  const loadOverview = useCallback(async () => {
    if (!isSuperAdmin) return;
    try {
      const data = await apiRequest<AdminOverview>('/api/v1/admin/overview');
      setOverview(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load Super Admin console.');
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview, allEvents.length]);

  const pendingInstitutions = useMemo(() => {
    if (!overview) return [];
    return overview.institutions.filter(
      (i) => i.status === 'PENDING' || i.status === 'UNDER_REVIEW',
    );
  }, [overview]);

  const officialInstitutions = useMemo(() => {
    if (!overview) return [];
    return overview.institutions.filter(
      (i) => i.status !== 'PENDING' && i.status !== 'UNDER_REVIEW',
    );
  }, [overview]);

  const filteredOrders = useMemo(() => {
    if (!overview) return [];
    if (orderFilter === 'ALL') return overview.orders;
    return overview.orders.filter((o) => o.status === orderFilter);
  }, [overview, orderFilter]);

  const handleVerifyInstitution = async (id: string, status: InstitutionStatus) => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      await apiRequest(`/api/v1/admin/institutions/${id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          notes: `Super Admin updated status to ${status}.`,
        }),
      });
      setFeedback(`Institution status updated to ${formatInstitutionStatus(status)}.`);
      onRefresh();
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification update failed.');
    }
  };

  const handleCreateOrUpdateCollege = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    try {
      if (editingInst) {
        await apiRequest(`/api/v1/admin/institutions/${editingInst.id}`, {
          method: 'PATCH',
          body: JSON.stringify(collegeForm),
        });
        setFeedback(`Updated official details for ${collegeForm.name}.`);
      } else {
        await apiRequest('/api/v1/admin/institutions', {
          method: 'POST',
          body: JSON.stringify(collegeForm),
        });
        setFeedback(`${collegeForm.name} added and published to the official approved catalog.`);
      }
      setShowAddCollege(false);
      setEditingInst(null);
      setCollegeForm({
        name: '',
        shortCode: '',
        type: 'ENGINEERING_COLLEGE',
        state: 'Tamil Nadu',
        district: '',
        city: '',
        officialEmail: '',
        authorizedRepName: '',
      });
      onRefresh();
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save institution.');
    }
  };

  const handleDeleteCollege = async (inst: InstitutionView) => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      await apiRequest(`/api/v1/admin/institutions/${inst.id}`, { method: 'DELETE' });
      setFeedback(`Removed ${inst.name} from the platform database.`);
      onRefresh();
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove institution.');
    }
  };

  const handleStartEditCollege = (inst: InstitutionView) => {
    setEditingInst(inst);
    setCollegeForm({
      name: inst.name,
      shortCode: inst.shortCode,
      type: inst.type,
      state: inst.state,
      district: inst.district,
      city: inst.city,
      officialEmail: inst.officialEmail,
      authorizedRepName: inst.authorizedRepName,
    });
    setShowAddCollege(true);
    setSection('colleges');
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setErrorMsg(null);
    try {
      await apiRequest('/api/v1/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name: catName.trim() }),
      });
      setCatName('');
      setFeedback('Category added to platform taxonomy.');
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add category.');
    }
  };

  const handleEventDecision = async (eventId: string, decision: 'APPROVED' | 'REJECTED') => {
    setErrorMsg(null);
    try {
      await apiRequest(`/api/v1/events/${eventId}/approvals`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          notes: decision === 'APPROVED' ? 'Approved by Super Admin' : 'Rejected by Super Admin',
        }),
      });
      setFeedback(`Event proposal ${decision.toLowerCase()}.`);
      onRefresh();
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Event approval failed.');
    }
  };

  const handleEventStatus = async (eventId: string, status: 'PUBLISHED' | 'DRAFT' | 'CANCELLED') => {
    setErrorMsg(null);
    try {
      await apiRequest(`/api/v1/events/${eventId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setFeedback(`Event status updated to ${status}.`);
      onRefresh();
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    setErrorMsg(null);
    try {
      await apiRequest(`/api/v1/admin/events/${eventId}`, { method: 'DELETE' });
      setFeedback('Event removed.');
      onRefresh();
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete event.');
    }
  };

  const handleReconcileOrder = async (orderId: string, action: 'CAPTURE' | 'FAIL') => {
    setErrorMsg(null);
    try {
      await apiRequest(`/api/v1/admin/orders/${orderId}/reconcile`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      setFeedback(`Order reconciled as ${action === 'CAPTURE' ? 'PAID' : 'FAILED'}.`);
      onRefresh();
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Reconciliation failed.');
    }
  };

  const handleRefundOrder = async (orderId: string) => {
    setErrorMsg(null);
    try {
      await apiRequest(`/api/v1/orders/${orderId}/refund`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Super Admin administrative refund' }),
      });
      setFeedback('Order refunded and passes cancelled.');
      onRefresh();
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Refund failed.');
    }
  };

  const handleRevokePass = async (passId: string) => {
    setErrorMsg(null);
    try {
      await apiRequest(`/api/v1/admin/passes/${passId}/revoke`, { method: 'PATCH' });
      setFeedback('Ticket pass revoked.');
      onRefresh();
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not revoke pass.');
    }
  };

  const handleToggleUserStatus = async (userId: string, isActive: boolean) => {
    setErrorMsg(null);
    try {
      await apiRequest(`/api/v1/admin/users/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      });
      setFeedback(`User status updated to ${isActive ? 'Active' : 'Suspended'}.`);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update user status.');
    }
  };

  if (!isSuperAdmin) {
    return (
      <div className="rounded-3xl glass-surface p-8 sm:p-10 text-center space-y-4">
        <ThemedIllustration variant="admin" />
        <div className="space-y-1.5 max-w-md mx-auto">
          <h2 className="font-display text-lg font-bold text-[#292323] flex items-center justify-center gap-2">
            <Lock className="w-4 h-4 text-[#B5122A]" />
            Exclusive Super Admin Console
          </h2>
          <p className="text-sm text-[#5E5252]">
            Administrative access is locked exclusively to the MFA-verified platform owner account.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSuperAdminLogin}
          className="glass-cta min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4" />
          Sign In as Super Admin (MFA)
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#B5122A] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            MFA-Verified Owner · {overview?.authorizedOwnerEmail || user?.email}
          </p>
          <h1 className="font-display text-2xl font-bold text-[#292323] mt-0.5">
            VYBEPASS Super Admin Command Center
          </h1>
        </div>

        <div className="overflow-x-auto max-w-full pb-1">
          <GlassSegmentedTabs
            layoutId="superAdminTabSwitch"
            value={section}
            onChange={setSection}
            items={[
              { value: 'overview', label: 'Analytics' },
              { value: 'colleges', label: `Colleges (${pendingInstitutions.length})` },
              { value: 'events', label: 'Events' },
              { value: 'payments', label: 'Payments & Passes' },
              { value: 'security', label: 'Users & Security' },
            ]}
          />
        </div>
      </div>

      {feedback && (
        <p className="text-xs font-medium text-[#166534] bg-[#166534]/10 border border-[#166534]/25 rounded-2xl p-3.5">
          {feedback}
        </p>
      )}
      {errorMsg && (
        <p className="text-xs font-medium text-[#780D24] bg-[#B5122A]/10 border border-[#B5122A]/25 rounded-2xl p-3.5">
          {errorMsg}
        </p>
      )}

      {overview && section === 'overview' && (
        <div className="space-y-6">
          {/* Platform Analytics KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="rounded-3xl glass-surface p-5">
              <p className="text-xs font-medium text-[#5E5252] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#B5122A]" />
                Registered Users
              </p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#292323] mt-1">
                {overview.metrics.totalUsers}
              </p>
              <p className="text-xs text-[#166534] font-medium mt-1">
                {overview.metrics.activeUsers} active accounts
              </p>
            </div>

            <div className="rounded-3xl glass-surface p-5">
              <p className="text-xs font-medium text-[#5E5252] flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#B5122A]" />
                College Directory
              </p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#292323] mt-1">
                {overview.metrics.approvedColleges} Approved
              </p>
              <p className="text-xs text-[#92400E] font-semibold mt-1">
                {overview.metrics.pendingColleges} pending requests
              </p>
            </div>

            <div className="rounded-3xl glass-surface p-5">
              <p className="text-xs font-medium text-[#5E5252] flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-[#B5122A]" />
                Verified Revenue
              </p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#292323] mt-1">
                ₹{overview.metrics.totalRevenue.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-[#780D24] font-medium mt-1">
                ₹{overview.metrics.totalPlatformFees.toLocaleString('en-IN')} platform fees · {overview.metrics.paidOrders} paid
              </p>
            </div>

            <div className="rounded-3xl glass-surface p-5">
              <p className="text-xs font-medium text-[#5E5252] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#B5122A]" />
                Platform Events
              </p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#292323] mt-1">
                {overview.metrics.publishedEvents} / {overview.metrics.totalEvents}
              </p>
              <p className="text-xs text-[#5E5252] mt-1">
                {overview.pendingApprovals.length} awaiting approval
              </p>
            </div>

            <div className="rounded-3xl glass-surface p-5">
              <p className="text-xs font-medium text-[#5E5252] flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#B5122A]" />
                Digital Passes
              </p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#292323] mt-1">
                {overview.metrics.totalPasses}
              </p>
              <p className="text-xs text-[#5E5252] mt-1">
                {overview.metrics.checkedInPasses} checked in at gate
              </p>
            </div>

            <div className="rounded-3xl glass-surface p-5">
              <p className="text-xs font-medium text-[#5E5252] flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-[#B5122A]" />
                Security Alerts
              </p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#780D24] mt-1">
                {overview.metrics.securityAlertCount}
              </p>
              <p className="text-xs text-[#5E5252] mt-1">
                High/Critical alerts monitored
              </p>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-3xl glass-surface p-5 space-y-4">
              <h2 className="font-display text-sm font-semibold text-[#292323]">
                Add Platform Event Category
              </h2>
              <form onSubmit={handleAddCategory} className="space-y-3">
                <input
                  required
                  placeholder="e.g. Esports & Robotics"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
                />
                <button
                  type="submit"
                  className="w-full glass-cta min-h-[44px] py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
                >
                  Create Category
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 rounded-3xl glass-surface p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#292323]">
                  Pending College Requests Queue
                </h2>
                <button
                  type="button"
                  onClick={() => setSection('colleges')}
                  className="text-xs font-semibold text-[#B5122A] hover:underline cursor-pointer"
                >
                  Manage All
                </button>
              </div>
              {pendingInstitutions.length === 0 ? (
                <p className="text-xs text-[#5E5252]">No pending college requests right now.</p>
              ) : (
                <div className="divide-y divide-[#B5122A]/10">
                  {pendingInstitutions.slice(0, 4).map((inst) => (
                    <div key={inst.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-semibold text-[#292323]">{inst.name}</p>
                        <p className="text-[11px] text-[#5E5252]">
                          {inst.city}, {inst.state} · Requested by {inst.submittedByEmail || inst.officialEmail}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleVerifyInstitution(inst.id, 'VERIFIED')}
                          className="glass-cta px-3 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerifyInstitution(inst.id, 'REJECTED')}
                          className="glass-control px-3 py-1.5 rounded-xl text-[11px] font-semibold text-[#780D24] cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {overview && section === 'colleges' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#5E5252]">
              Only Super Admin-approved institutions are visible in public search & student verification.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingInst(null);
                setCollegeForm({
                  name: '',
                  shortCode: '',
                  type: 'ENGINEERING_COLLEGE',
                  state: 'Tamil Nadu',
                  district: '',
                  city: '',
                  officialEmail: '',
                  authorizedRepName: '',
                });
                setShowAddCollege((v) => !v);
              }}
              className="glass-cta min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {showAddCollege ? 'Close Form' : 'Add Official College'}
            </button>
          </div>

          {showAddCollege && (
            <form onSubmit={handleCreateOrUpdateCollege} className="rounded-3xl glass-surface p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-base font-semibold text-[#292323]">
                {editingInst ? `Edit College: ${editingInst.name}` : 'Add New Official Approved College'}
              </h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <input
                  required
                  placeholder="Official College / University Name"
                  value={collegeForm.name}
                  onChange={(e) => setCollegeForm({ ...collegeForm, name: e.target.value })}
                  className="sm:col-span-2 min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
                />
                <input
                  placeholder="Short Code (auto if empty)"
                  value={collegeForm.shortCode}
                  onChange={(e) => setCollegeForm({ ...collegeForm, shortCode: e.target.value })}
                  className="min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs font-mono text-[#292323]"
                />
                <GlassSelect
                  ariaLabel="College type"
                  value={collegeForm.type}
                  onChange={(val) => setCollegeForm({ ...collegeForm, type: val as InstitutionType })}
                  options={INSTITUTION_TYPE_OPTIONS}
                />
                <GlassSelect
                  ariaLabel="State"
                  value={collegeForm.state}
                  onChange={(val) => setCollegeForm({ ...collegeForm, state: val })}
                  options={stateOptions}
                />
                <input
                  required
                  placeholder="District"
                  value={collegeForm.district}
                  onChange={(e) => setCollegeForm({ ...collegeForm, district: e.target.value })}
                  className="min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
                />
                <input
                  required
                  placeholder="City / Town"
                  value={collegeForm.city}
                  onChange={(e) => setCollegeForm({ ...collegeForm, city: e.target.value })}
                  className="min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
                />
                <input
                  type="email"
                  placeholder="Registrar Email (optional)"
                  value={collegeForm.officialEmail}
                  onChange={(e) => setCollegeForm({ ...collegeForm, officialEmail: e.target.value })}
                  className="min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  className="glass-cta min-h-[44px] px-6 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
                >
                  {editingInst ? 'Save Changes' : 'Add & Publish Approved College'}
                </button>
              </div>
            </form>
          )}

          {/* Pending Requests Table */}
          <section className="rounded-3xl glass-surface overflow-x-auto">
            <div className="p-5 border-b border-[#B5122A]/12 flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-[#292323]">
                  Private Pending College Requests ({pendingInstitutions.length})
                </h2>
                <p className="text-xs text-[#5E5252] mt-0.5">
                  Hidden from public student search until approved by Super Admin.
                </p>
              </div>
            </div>
            <table className="w-full text-left text-xs min-w-[700px]">
              <thead>
                <tr className="border-b border-[#B5122A]/12 text-[#5E5252]">
                  <th className="py-3 px-4 font-semibold">Code</th>
                  <th className="py-3 px-4 font-semibold">Requested Institution</th>
                  <th className="py-3 px-4 font-semibold">Location</th>
                  <th className="py-3 px-4 font-semibold">Requested By</th>
                  <th className="py-3 px-4 font-semibold text-right">Review Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B5122A]/10">
                {pendingInstitutions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#5E5252]">
                      No pending institution verification requests.
                    </td>
                  </tr>
                ) : (
                  pendingInstitutions.map((inst) => (
                    <tr key={inst.id} className="hover:bg-[#FFF3E0]/55">
                      <td className="py-3 px-4 font-mono font-semibold text-[#B5122A]">{inst.shortCode}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#292323]">{inst.name}</p>
                        <p className="text-[11px] text-[#5E5252]">{formatInstitutionType(inst.type)}</p>
                      </td>
                      <td className="py-3 px-4 text-[#5E5252]">
                        {inst.district}, {inst.city}, {inst.state}
                      </td>
                      <td className="py-3 px-4 text-[#5E5252]">
                        {inst.submittedByEmail || inst.officialEmail}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => handleVerifyInstitution(inst.id, 'VERIFIED')}
                          className="inline-flex items-center gap-1 font-semibold text-[#166534] hover:underline cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerifyInstitution(inst.id, 'REJECTED')}
                          className="inline-flex items-center gap-1 font-semibold text-[#B5122A] hover:underline cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCollege(inst)}
                          className="inline-flex items-center gap-1 font-semibold text-[#5E5252] hover:text-[#780D24] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>

          {/* Official Catalog Table */}
          <section className="rounded-3xl glass-surface overflow-x-auto">
            <div className="p-5 border-b border-[#B5122A]/12">
              <h2 className="font-display text-base font-semibold text-[#292323]">
                Official Approved & Managed Colleges ({officialInstitutions.length})
              </h2>
            </div>
            <table className="w-full text-left text-xs min-w-[700px]">
              <thead>
                <tr className="border-b border-[#B5122A]/12 text-[#5E5252]">
                  <th className="py-3 px-4 font-semibold">Code</th>
                  <th className="py-3 px-4 font-semibold">Institution</th>
                  <th className="py-3 px-4 font-semibold">Location</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B5122A]/10">
                {officialInstitutions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#5E5252]">
                      No approved colleges added yet. Use "Add Official College" or approve a student request above.
                    </td>
                  </tr>
                ) : (
                  officialInstitutions.map((inst) => (
                    <tr key={inst.id} className="hover:bg-[#FFF3E0]/55">
                      <td className="py-3 px-4 font-mono font-semibold text-[#292323]">{inst.shortCode}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#292323]">{inst.name}</p>
                        <p className="text-[11px] text-[#5E5252]">
                          {formatInstitutionType(inst.type)} · {inst.studentCount} verified students
                        </p>
                      </td>
                      <td className="py-3 px-4 text-[#5E5252]">
                        {inst.district}, {inst.city}, {inst.state}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#166534]">
                        {formatInstitutionStatus(inst.status)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                        <button
                          type="button"
                          onClick={() => handleStartEditCollege(inst)}
                          className="inline-flex items-center gap-1 font-semibold text-[#780D24] hover:underline cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        {inst.status !== 'VERIFIED' ? (
                          <button
                            type="button"
                            onClick={() => handleVerifyInstitution(inst.id, 'VERIFIED')}
                            className="font-semibold text-[#166534] hover:underline cursor-pointer"
                          >
                            Approve
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleVerifyInstitution(inst.id, 'SUSPENDED')}
                            className="font-semibold text-[#92400E] hover:underline cursor-pointer"
                          >
                            Suspend
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteCollege(inst)}
                          className="inline-flex items-center gap-1 font-semibold text-[#B5122A] hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {overview && section === 'events' && (
        <section className="rounded-3xl glass-surface overflow-x-auto">
          <div className="p-5 border-b border-[#B5122A]/12">
            <h2 className="font-display text-base font-semibold text-[#292323]">
              All Platform Events & Approvals ({allEvents.length})
            </h2>
          </div>
          <table className="w-full text-left text-xs min-w-[740px]">
            <thead>
              <tr className="border-b border-[#B5122A]/12 text-[#5E5252]">
                <th className="py-3 px-4 font-semibold">Event</th>
                <th className="py-3 px-4 font-semibold">Access & City</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Sold / Avail</th>
                <th className="py-3 px-4 font-semibold text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#B5122A]/10">
              {allEvents.map((ev) => (
                <tr key={ev.id} className="hover:bg-[#FFF3E0]/55">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#292323]">{ev.title}</p>
                    <p className="text-[11px] text-[#5E5252]">{ev.organizerName}</p>
                  </td>
                  <td className="py-3 px-4 text-[#5E5252]">
                    {ev.accessType.replace(/_/g, ' ')} · {ev.city}
                  </td>
                  <td className="py-3 px-4 font-semibold text-[#B5122A]">{ev.status}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#292323]">
                    {ev.totalSold} / {ev.totalAvailable}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                    {ev.status === 'PENDING_APPROVAL' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleEventDecision(ev.id, 'APPROVED')}
                          className="font-semibold text-[#166534] hover:underline cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEventDecision(ev.id, 'REJECTED')}
                          className="font-semibold text-[#B5122A] hover:underline cursor-pointer"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {ev.status !== 'PUBLISHED' && ev.status !== 'PENDING_APPROVAL' && (
                      <button
                        type="button"
                        onClick={() => handleEventStatus(ev.id, 'PUBLISHED')}
                        className="font-semibold text-[#166534] hover:underline cursor-pointer"
                      >
                        Publish
                      </button>
                    )}
                    {ev.status === 'PUBLISHED' && (
                      <button
                        type="button"
                        onClick={() => handleEventStatus(ev.id, 'DRAFT')}
                        className="font-semibold text-[#92400E] hover:underline cursor-pointer"
                      >
                        Unpublish
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteEvent(ev.id)}
                      className="font-semibold text-[#780D24] hover:underline cursor-pointer"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {overview && section === 'payments' && (
        <div className="space-y-6">
          <section className="rounded-3xl glass-surface overflow-x-auto">
            <div className="p-5 border-b border-[#B5122A]/12 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-[#292323]">
                Payment Monitoring & Reconciliation ({filteredOrders.length})
              </h2>
              <GlassSegmentedTabs
                layoutId="adminOrderFilter"
                value={orderFilter}
                onChange={setOrderFilter}
                items={[
                  { value: 'ALL', label: 'All' },
                  { value: 'PAID', label: 'Paid' },
                  { value: 'AWAITING_PAYMENT', label: 'Pending' },
                  { value: 'FAILED', label: 'Failed' },
                  { value: 'REFUNDED', label: 'Refunded' },
                ]}
              />
            </div>
            <table className="w-full text-left text-xs min-w-[780px]">
              <thead>
                <tr className="border-b border-[#B5122A]/12 text-[#5E5252]">
                  <th className="py-3 px-4 font-semibold">Order / Txn</th>
                  <th className="py-3 px-4 font-semibold">Buyer & Event</th>
                  <th className="py-3 px-4 font-semibold">Method</th>
                  <th className="py-3 px-4 font-semibold text-right">Total</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B5122A]/10">
                {filteredOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-[#FFF3E0]/55">
                    <td className="py-3 px-4 font-mono">
                      <p className="font-semibold text-[#292323]">{ord.orderNumber}</p>
                      <p className="text-[11px] text-[#5E5252]">{ord.transactionId || ord.providerOrderId}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#292323]">{ord.eventTitle}</p>
                      <p className="text-[11px] text-[#5E5252]">
                        {ord.buyerName} ({ord.buyerEmail})
                      </p>
                    </td>
                    <td className="py-3 px-4 text-[#5E5252]">
                      {ord.paymentMethod ? ord.paymentMethod.replace(/_/g, ' ') : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-[#292323]">
                      ₹{ord.totalAmount}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#B5122A]">{ord.status}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      {(ord.status === 'PAID' || ord.status === 'REFUNDED') && (
                        <button
                          type="button"
                          onClick={() => onViewReceipt(ord.id)}
                          className="glass-control inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-semibold text-[#780D24] cursor-pointer"
                        >
                          <Receipt className="w-3 h-3" />
                          Receipt
                        </button>
                      )}
                      {ord.status === 'PAID' && (
                        <button
                          type="button"
                          onClick={() => handleRefundOrder(ord.id)}
                          className="font-semibold text-[#B5122A] hover:underline cursor-pointer"
                        >
                          Refund
                        </button>
                      )}
                      {ord.status === 'AWAITING_PAYMENT' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleReconcileOrder(ord.id, 'CAPTURE')}
                            className="font-semibold text-[#166534] hover:underline cursor-pointer"
                          >
                            Capture
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReconcileOrder(ord.id, 'FAIL')}
                            className="font-semibold text-[#B5122A] hover:underline cursor-pointer"
                          >
                            Mark Failed
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Issued Passes & Revocation */}
          <section className="rounded-3xl glass-surface overflow-x-auto">
            <div className="p-5 border-b border-[#B5122A]/12">
              <h2 className="font-display text-base font-semibold text-[#292323]">
                Issued Ticket Passes ({overview.passes.length})
              </h2>
            </div>
            <table className="w-full text-left text-xs min-w-[680px]">
              <thead>
                <tr className="border-b border-[#B5122A]/12 text-[#5E5252]">
                  <th className="py-3 px-4 font-semibold">Pass Code</th>
                  <th className="py-3 px-4 font-semibold">Attendee</th>
                  <th className="py-3 px-4 font-semibold">Event & Tier</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B5122A]/10">
                {overview.passes.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FFF3E0]/55">
                    <td className="py-3 px-4 font-mono font-semibold text-[#292323]">{p.passCode}</td>
                    <td className="py-3 px-4 text-[#292323] font-medium">{p.ownerName}</td>
                    <td className="py-3 px-4 text-[#5E5252]">
                      {p.eventTitle} · {p.ticketTypeName}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#B5122A]">{p.status}</td>
                    <td className="py-3 px-4 text-right">
                      {p.status === 'ACTIVE' && (
                        <button
                          type="button"
                          onClick={() => handleRevokePass(p.id)}
                          className="font-semibold text-[#780D24] hover:underline cursor-pointer"
                        >
                          Revoke Pass
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Webhook Verification Log */}
          <section className="rounded-3xl glass-surface overflow-x-auto">
            <div className="p-5 border-b border-[#B5122A]/12">
              <h2 className="font-display text-base font-semibold text-[#292323]">
                Signed Gateway Webhooks
              </h2>
            </div>
            <table className="w-full text-left text-xs min-w-[600px]">
              <thead>
                <tr className="border-b border-[#B5122A]/12 text-[#5E5252]">
                  <th className="py-2.5 px-4 font-semibold">Webhook ID</th>
                  <th className="py-2.5 px-4 font-semibold">Gateway Order</th>
                  <th className="py-2.5 px-4 font-semibold">Event Type</th>
                  <th className="py-2.5 px-4 font-semibold">HMAC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B5122A]/10">
                {overview.webhookEvents.map((w) => (
                  <tr key={w.id} className="hover:bg-[#FFF3E0]/55">
                    <td className="py-2.5 px-4 font-mono text-[#292323]">{w.eventId}</td>
                    <td className="py-2.5 px-4 font-mono text-[#5E5252]">{w.providerOrderId}</td>
                    <td className="py-2.5 px-4 font-semibold text-[#B5122A]">{w.eventType}</td>
                    <td className="py-2.5 px-4 font-semibold text-[#166534]">
                      {w.signatureValid ? 'Verified' : 'Invalid'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {overview && section === 'security' && (
        <div className="space-y-6">
          {/* Users Management */}
          <section className="rounded-3xl glass-surface overflow-x-auto">
            <div className="p-5 border-b border-[#B5122A]/12">
              <h2 className="font-display text-base font-semibold text-[#292323]">
                Registered Users & Access Control ({overview.users.length})
              </h2>
            </div>
            <table className="w-full text-left text-xs min-w-[700px]">
              <thead>
                <tr className="border-b border-[#B5122A]/12 text-[#5E5252]">
                  <th className="py-3 px-4 font-semibold">User</th>
                  <th className="py-3 px-4 font-semibold">Role</th>
                  <th className="py-3 px-4 font-semibold">Institution Link</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B5122A]/10">
                {overview.users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#FFF3E0]/55">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#292323]">{u.fullName}</p>
                      <p className="text-[11px] text-[#5E5252]">{u.email}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-[#780D24]">{u.globalRole}</td>
                    <td className="py-3 px-4 text-[#5E5252]">
                      {u.studentProfile
                        ? `${u.studentProfile.institutionName} (${u.studentProfile.institutionStatus})`
                        : '—'}
                    </td>
                    <td className={`py-3 px-4 font-semibold ${u.isActive ? 'text-[#166534]' : 'text-[#780D24]'}`}>
                      {u.isActive ? 'Active' : 'Suspended'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {u.email.toLowerCase() !== overview.authorizedOwnerEmail.toLowerCase() ? (
                        <button
                          type="button"
                          onClick={() => handleToggleUserStatus(u.id, !u.isActive)}
                          className="font-semibold text-[#B5122A] hover:underline cursor-pointer"
                        >
                          {u.isActive ? 'Suspend' : 'Activate'}
                        </button>
                      ) : (
                        <span className="text-[11px] font-mono text-[#5E5252]">Protected Owner</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Security & Suspicious Activity Alerts */}
          <section className="rounded-3xl glass-surface overflow-x-auto">
            <div className="p-5 border-b border-[#B5122A]/12 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#292323] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#B5122A]" />
                Security & Suspicious Login Alerts ({overview.securityAlerts.length})
              </h2>
            </div>
            <table className="w-full text-left text-xs min-w-[700px]">
              <thead>
                <tr className="border-b border-[#B5122A]/12 text-[#5E5252]">
                  <th className="py-3 px-4 font-semibold">Severity</th>
                  <th className="py-3 px-4 font-semibold">Event</th>
                  <th className="py-3 px-4 font-semibold">Details</th>
                  <th className="py-3 px-4 font-semibold">Source IP</th>
                  <th className="py-3 px-4 font-semibold text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B5122A]/10">
                {overview.securityAlerts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#5E5252]">
                      No security anomalies recorded.
                    </td>
                  </tr>
                ) : (
                  overview.securityAlerts.map((a) => (
                    <tr key={a.id} className="hover:bg-[#FFF3E0]/55">
                      <td className="py-3 px-4">
                        <span
                          className={`font-mono font-bold ${
                            a.severity === 'CRITICAL'
                              ? 'text-[#B5122A]'
                              : a.severity === 'HIGH'
                                ? 'text-[#92400E]'
                                : 'text-[#5E5252]'
                          }`}
                        >
                          {a.severity}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[#292323]">{a.eventType}</td>
                      <td className="py-3 px-4 text-[#5E5252]">{a.message}</td>
                      <td className="py-3 px-4 font-mono text-[#5E5252]">{a.ip || '—'}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#5E5252]">
                        {new Date(a.createdAt).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>

          {/* Immutable Audit Logs */}
          <section className="rounded-3xl glass-surface overflow-x-auto">
            <div className="p-5 border-b border-[#B5122A]/12">
              <h2 className="font-display text-base font-semibold text-[#292323]">
                Immutable Audit Log
              </h2>
            </div>
            <table className="w-full text-left text-xs min-w-[680px]">
              <thead>
                <tr className="border-b border-[#B5122A]/12 text-[#5E5252]">
                  <th className="py-3 px-4 font-semibold">Action</th>
                  <th className="py-3 px-4 font-semibold">Actor</th>
                  <th className="py-3 px-4 font-semibold">Details</th>
                  <th className="py-3 px-4 font-semibold text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B5122A]/10">
                {overview.auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#FFF3E0]/55">
                    <td className="py-3 px-4 font-mono font-medium text-[#B5122A]">{log.action}</td>
                    <td className="py-3 px-4 text-[#292323] font-semibold">{log.actorName}</td>
                    <td className="py-3 px-4 text-[#5E5252]">{log.details}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#5E5252]">
                      {new Date(log.createdAt).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </div>
  );
}
