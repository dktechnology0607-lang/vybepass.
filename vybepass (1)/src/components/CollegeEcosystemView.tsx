import {
  Building2,
  Calendar,
  GraduationCap,
  PlusCircle,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { apiRequest } from '../api/client';
import {
  formatInstitutionType,
  INDIAN_STATES_AND_UTS,
  INSTITUTION_TYPE_OPTIONS,
} from '../constants/institutions';
import type { EventView, InstitutionType, InstitutionView, UserView } from '../types';
import { GlassSelect } from './GlassControls';
import { ThemedIllustration } from './ThemedMedia';

interface CollegeEcosystemViewProps {
  institutions: InstitutionView[];
  allEvents: EventView[];
  user: UserView | null;
  onRefresh: () => void;
  onSelectEvent: (ev: EventView) => void;
}

export function CollegeEcosystemView({
  institutions,
  allEvents,
  user,
  onRefresh,
  onSelectEvent,
}: CollegeEcosystemViewProps) {
  const [selectedInstId, setSelectedInstId] = useState<string>(institutions[0]?.id || '');
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | InstitutionType>('ALL');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [reqForm, setReqForm] = useState({
    name: '',
    type: 'ENGINEERING_COLLEGE' as InstitutionType,
    state: 'Tamil Nadu',
    district: '',
    city: '',
    departmentCustomName: '',
    registrationNumber: '',
  });

  const stateFilterOptions = useMemo(
    () => [
      { value: 'ALL', label: 'All States & UTs' },
      ...INDIAN_STATES_AND_UTS.map((s) => ({ value: s, label: s })),
    ],
    [],
  );

  const formStateOptions = useMemo(
    () => INDIAN_STATES_AND_UTS.map((s) => ({ value: s, label: s })),
    [],
  );

  const typeFilterOptions = useMemo(
    () => [{ value: 'ALL', label: 'All Institution Types' }, ...INSTITUTION_TYPE_OPTIONS],
    [],
  );

  const filteredInstitutions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return institutions.filter((inst) => {
      if (stateFilter !== 'ALL' && inst.state !== stateFilter) return false;
      if (typeFilter !== 'ALL' && inst.type !== typeFilter) return false;
      if (!q) return true;
      const hay = [
        inst.name,
        inst.shortCode,
        inst.district,
        inst.city,
        inst.state,
        formatInstitutionType(inst.type),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [institutions, searchQuery, stateFilter, typeFilter]);

  const activeInst =
    institutions.find((i) => i.id === selectedInstId) ||
    filteredInstitutions[0] ||
    institutions[0] ||
    null;

  const campusEvents = useMemo(() => {
    if (!activeInst) return [];
    return allEvents.filter((ev) => ev.institutionId === activeInst.id && ev.status === 'PUBLISHED');
  }, [allEvents, activeInst]);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    setBusy(true);
    try {
      const res = await apiRequest<{
        institutionStatus: string;
        institutionName: string;
      }>('/api/v1/institution-requests', {
        method: 'POST',
        body: JSON.stringify(reqForm),
      });

      setFeedback(
        res.institutionStatus === 'VERIFIED'
          ? `${res.institutionName} is already verified in the official directory and linked to your profile.`
          : `Request submitted for "${res.institutionName}". It is now queued privately in the Super Admin dashboard and will appear in the official catalog once approved.`,
      );
      setShowRequestForm(false);
      setReqForm({
        name: '',
        type: 'ENGINEERING_COLLEGE',
        state: 'Tamil Nadu',
        district: '',
        city: '',
        departmentCustomName: '',
        registrationNumber: '',
      });
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit college verification request.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#292323]">
            Approved College & University Directory
          </h1>
          <p className="text-sm text-[#5E5252] mt-0.5">
            {institutions.length === 0
              ? 'Official college directory awaits Super Admin-approved institutions.'
              : `${institutions.length} Super Admin-verified institution${institutions.length === 1 ? '' : 's'} active on VYBEPASS.`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowRequestForm((v) => !v)}
          className="glass-cta min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-semibold whitespace-nowrap cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          {showRequestForm ? 'Close Request Form' : 'Request Missing College'}
        </button>
      </div>

      {user?.studentProfile && user.studentProfile.institutionStatus !== 'VERIFIED' && (
        <div className="rounded-2xl bg-[#D97706]/10 border border-[#D97706]/25 px-4 py-3.5 text-xs text-[#78350F] space-y-1">
          <p className="font-semibold">
            Your Request Status: Pending Super Admin Approval ({user.studentProfile.institutionName})
          </p>
          <p className="text-[11px] text-[#78350F]/90">
            Your submitted college is held privately in the Super Admin review queue and is not visible in the public catalog until approved.
          </p>
        </div>
      )}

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

      {/* Student Missing Institution Request Form */}
      {showRequestForm && (
        <form onSubmit={handleSubmitRequest} className="rounded-3xl glass-surface p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#292323]">
              Submit Missing Institution Verification Request
            </h2>
            <p className="text-xs text-[#5E5252] mt-0.5">
              Your college details are sent exclusively to the Super Admin for manual verification before appearing publicly.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <input
              required
              placeholder="Official College / University Name"
              value={reqForm.name}
              onChange={(e) => setReqForm({ ...reqForm, name: e.target.value })}
              className="min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
            />
            <GlassSelect
              ariaLabel="Institution type"
              value={reqForm.type}
              onChange={(val) => setReqForm({ ...reqForm, type: val as InstitutionType })}
              options={INSTITUTION_TYPE_OPTIONS}
            />
            <GlassSelect
              ariaLabel="State or Union Territory"
              value={reqForm.state}
              onChange={(val) => setReqForm({ ...reqForm, state: val })}
              options={formStateOptions}
            />
            <input
              required
              placeholder="District"
              value={reqForm.district}
              onChange={(e) => setReqForm({ ...reqForm, district: e.target.value })}
              className="min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
            />
            <input
              required
              placeholder="City / Town"
              value={reqForm.city}
              onChange={(e) => setReqForm({ ...reqForm, city: e.target.value })}
              className="min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
            />
            <input
              placeholder="Department / Course (optional)"
              value={reqForm.departmentCustomName}
              onChange={(e) => setReqForm({ ...reqForm, departmentCustomName: e.target.value })}
              className="min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
            />
            <input
              placeholder="Student Roll / Reg No. (optional)"
              value={reqForm.registrationNumber}
              onChange={(e) => setReqForm({ ...reqForm, registrationNumber: e.target.value })}
              className="min-h-[44px] sm:col-span-2 lg:col-span-1 px-3.5 py-2.5 rounded-2xl glass-inset text-xs font-mono text-[#292323]"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="glass-cta min-h-[44px] px-6 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Submitting Request...' : 'Submit for Super Admin Review'}
            </button>
          </div>
        </form>
      )}

      {/* Approved Directory Content or Clean Reset State */}
      {institutions.length === 0 ? (
        <div className="rounded-3xl glass-surface p-8 sm:p-10 text-center space-y-4">
          <ThemedIllustration variant="institution" />
          <div className="space-y-1.5 max-w-lg mx-auto">
            <h2 className="font-display text-lg font-bold text-[#292323]">
              Official College Directory Reset & Ready
            </h2>
            <p className="text-sm text-[#5E5252]">
              All preloaded sample institutions have been cleared. Only colleges manually added or approved by the Super Admin appear here. Students can submit a verification request using the button above.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowRequestForm(true)}
            className="glass-cta min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            Submit Your College for Verification
          </button>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            <div className="grid sm:grid-cols-12 gap-3 relative z-20">
              <div className="sm:col-span-6 relative">
                <Search className="w-4 h-4 text-[#B5122A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search approved colleges by name, code, city, or district..."
                  className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-2xl glass-inset text-xs text-[#292323] placeholder-[#7A6A6A] focus:outline-none focus:ring-2 focus:ring-[#B5122A]/35"
                />
              </div>
              <div className="sm:col-span-3">
                <GlassSelect
                  ariaLabel="Filter institutions by State or UT"
                  value={stateFilter}
                  onChange={setStateFilter}
                  options={stateFilterOptions}
                />
              </div>
              <div className="sm:col-span-3">
                <GlassSelect
                  ariaLabel="Filter institutions by Type"
                  value={typeFilter}
                  onChange={(val) => setTypeFilter(val as 'ALL' | InstitutionType)}
                  options={typeFilterOptions}
                />
              </div>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredInstitutions.map((inst) => {
                const isSelected = activeInst?.id === inst.id;
                return (
                  <button
                    key={inst.id}
                    type="button"
                    onClick={() => setSelectedInstId(inst.id)}
                    className={`text-left p-5 rounded-3xl cursor-pointer ${
                      isSelected ? 'glass-control-selected' : 'glass-control'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#B5122A]">{inst.shortCode}</span>
                      <span className="text-[#166534] font-semibold flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Approved
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#292323] mt-2 line-clamp-2">
                      {inst.name}
                    </h3>
                    <p className="text-xs text-[#5E5252] mt-1">
                      {formatInstitutionType(inst.type)} · {inst.district}, {inst.city}
                    </p>
                    <p className="text-[11px] text-[#7A6A6A] mt-0.5">{inst.state}</p>
                    <div className="mt-3 pt-3 border-t border-[#B5122A]/12 flex items-center gap-4 text-xs font-mono tabular-nums text-[#5E5252]">
                      <span>{inst.departments.length} depts</span>
                      <span>{inst.eventCount} events</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {activeInst && (
            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 rounded-3xl glass-surface p-5 sm:p-6 space-y-5">
                <div className="flex items-start gap-3.5 border-b border-[#B5122A]/12 pb-4">
                  <ThemedIllustration variant="institution" compact className="hidden sm:inline-flex !p-2 !rounded-2xl shrink-0" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#B5122A]">
                      <Building2 className="w-4 h-4" />
                      <span>{formatInstitutionType(activeInst.type)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#166534]">Verified Institution</span>
                    </div>
                    <h2 className="font-display text-lg font-bold text-[#292323] mt-1">
                      {activeInst.name}
                    </h2>
                    <p className="text-xs text-[#5E5252] mt-0.5">
                      {activeInst.district}, {activeInst.city}, {activeInst.state}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-[#292323] flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-[#B5122A]" />
                    Academic Departments
                  </h3>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {activeInst.departments.map((d) => (
                      <div key={d.id} className="p-3 rounded-2xl glass-inset text-xs">
                        <p className="font-semibold text-[#292323]">
                          {d.code} · {d.name}
                        </p>
                        <p className="text-[#5E5252] mt-0.5">Head: {d.headName}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-3xl glass-surface p-5 sm:p-6 space-y-4">
                <h3 className="font-display text-base font-semibold text-[#292323] flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#B5122A]" />
                  Upcoming Campus Events
                </h3>
                {campusEvents.length === 0 ? (
                  <p className="text-xs text-[#5E5252]">
                    No published campus events linked to this institution yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {campusEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => onSelectEvent(ev)}
                        className="w-full text-left p-4 rounded-2xl glass-control space-y-1 cursor-pointer"
                      >
                        <p className="text-xs font-semibold text-[#B5122A]">{ev.categoryName}</p>
                        <p className="text-sm font-bold text-[#292323]">{ev.title}</p>
                        <p className="text-xs text-[#5E5252]">
                          {new Date(ev.startsAt).toLocaleDateString('en-IN')} · {ev.venueName}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
