import { Bell, Clock, GraduationCap, LogIn, ShieldCheck, UserCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { apiRequest, setStoredToken } from '../api/client';
import { formatInstitutionStatus, formatInstitutionType } from '../constants/institutions';
import type { EventView, InstitutionView, NotificationItem, UserView } from '../types';
import {
  GlassCheckbox,
  GlassRadioCard,
  GlassSegmentedTabs,
  GlassSelect,
} from './GlassControls';
import { InstitutionPicker, type InstitutionSelection } from './InstitutionPicker';
import { ThemedAvatar, ThemedEventImage, ThemedIllustration } from './ThemedMedia';

interface ProfileAndAuthViewProps {
  user: UserView | null;
  institutions: InstitutionView[];
  savedEvents: EventView[];
  notifications: NotificationItem[];
  onAuthChange: (user: UserView) => void;
  onSelectEvent: (ev: EventView) => void;
  onRefreshNotifications: () => void;
  onOpenSuperAdminLogin: () => void;
}

const YEAR_OPTIONS = [
  { value: '1', label: '1st Year' },
  { value: '2', label: '2nd Year' },
  { value: '3', label: '3rd Year' },
  { value: '4', label: '4th Year' },
  { value: '5', label: '5th Year / PG' },
];

export function ProfileAndAuthView({
  user,
  institutions,
  savedEvents,
  notifications,
  onAuthChange,
  onSelectEvent,
  onRefreshNotifications,
  onOpenSuperAdminLogin,
}: ProfileAndAuthViewProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regRole, setRegRole] = useState<'USER' | 'ORGANIZER'>('USER');
  const [regInstSelection, setRegInstSelection] = useState<InstitutionSelection | null>(null);
  const [regDepartmentId, setRegDepartmentId] = useState('');
  const [regDeptCustomName, setRegDeptCustomName] = useState('');
  const [regAcademicYear, setRegAcademicYear] = useState('1');
  const [regNumber, setRegNumber] = useState('');

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState(user?.city || '');
  const [profileInstSelection, setProfileInstSelection] = useState<InstitutionSelection | null>(null);
  const [departmentId, setDepartmentId] = useState(user?.studentProfile?.departmentId || '');
  const [departmentCustomName, setDepartmentCustomName] = useState(
    user?.studentProfile?.departmentCustomName || '',
  );
  const [academicYear, setAcademicYear] = useState(
    String(user?.studentProfile?.academicYear || 3),
  );
  const [registrationNumber, setRegistrationNumber] = useState(
    user?.studentProfile?.registrationNumber || '',
  );
  const [notifyEmail, setNotifyEmail] = useState(user?.notifyEmail ?? true);
  const [notifyPush, setNotifyPush] = useState(user?.notifyPush ?? true);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setFullName(user?.fullName || '');
    setPhone(user?.phone || '');
    setCity(user?.city || '');
    setNotifyEmail(user?.notifyEmail ?? true);
    setNotifyPush(user?.notifyPush ?? true);

    if (user?.studentProfile) {
      const matched = institutions.find((i) => i.id === user.studentProfile?.institutionId);
      if (matched) {
        setProfileInstSelection({ mode: 'existing', institution: matched });
      }
      setDepartmentId(user.studentProfile.departmentId || '');
      setDepartmentCustomName(user.studentProfile.departmentCustomName || '');
      setAcademicYear(String(user.studentProfile.academicYear || 1));
      setRegistrationNumber(user.studentProfile.registrationNumber || '');
    } else {
      setProfileInstSelection(null);
      setDepartmentId('');
      setDepartmentCustomName('');
      setRegistrationNumber('');
    }
  }, [user, institutions]);

  const selectedProfileInst =
    profileInstSelection?.mode === 'existing'
      ? institutions.find((i) => i.id === profileInstSelection.institution?.id) ||
        profileInstSelection.institution
      : undefined;

  const selectedRegInst =
    regInstSelection?.mode === 'existing'
      ? institutions.find((i) => i.id === regInstSelection.institution?.id) ||
        regInstSelection.institution
      : undefined;

  const profileDeptOptions = useMemo(() => {
    if (!selectedProfileInst) return [];
    return [
      ...selectedProfileInst.departments.map((d) => ({
        value: d.id,
        label: `${d.code} · ${d.name}`,
      })),
      { value: 'CUSTOM', label: 'Other Department / Branch (Type manually)' },
    ];
  }, [selectedProfileInst]);

  const regDeptOptions = useMemo(() => {
    if (!selectedRegInst) return [];
    return [
      ...selectedRegInst.departments.map((d) => ({
        value: d.id,
        label: `${d.code} · ${d.name}`,
      })),
      { value: 'CUSTOM', label: 'Other Department (Type manually)' },
    ];
  }, [selectedRegInst]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);

    if (profileInstSelection?.mode === 'manual') {
      const m = profileInstSelection.manualInstitution;
      if (!m?.name.trim() || !m.district.trim() || !m.city.trim()) {
        setErrorMsg('Please enter Institution Name, District, and City for verification request.');
        return;
      }
    }

    try {
      const payload: Record<string, unknown> = {
        fullName: fullName || user?.fullName,
        phone: phone || user?.phone,
        city: city || user?.city,
        notifyEmail,
        notifyPush,
        academicYear: Number(academicYear) || 1,
        registrationNumber,
        departmentCustomName: departmentCustomName.trim() || undefined,
      };

      if (profileInstSelection?.mode === 'manual' && profileInstSelection.manualInstitution) {
        payload.manualInstitution = profileInstSelection.manualInstitution;
      } else if (profileInstSelection?.mode === 'existing' && profileInstSelection.institution) {
        payload.institutionId = profileInstSelection.institution.id;
        payload.departmentId =
          departmentId && departmentId !== 'CUSTOM' ? departmentId : undefined;
      }

      const res = await apiRequest<{ user: UserView }>('/api/v1/users/me', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      onAuthChange(res.user);
      setStatusMsg(
        res.user.studentProfile?.institutionStatus === 'PENDING'
          ? 'Profile updated. Your college request was sent privately to the Super Admin for approval.'
          : 'Profile and verified institution link saved.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      if (authMode === 'login') {
        const res = await apiRequest<{ token: string; user: UserView }>('/api/v1/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setStoredToken(res.token);
        onAuthChange(res.user);
        setStatusMsg(`Signed in as ${res.user.fullName}.`);
      } else {
        if (regRole === 'USER' && !regInstSelection) {
          setErrorMsg(
            'Please select an approved college or submit a new institution verification request.',
          );
          return;
        }
        if (regRole === 'USER' && regInstSelection?.mode === 'manual') {
          const m = regInstSelection.manualInstitution;
          if (!m?.name.trim() || !m.district.trim() || !m.city.trim()) {
            setErrorMsg('Please fill in Institution Name, District, and City.');
            return;
          }
        }

        const payload: Record<string, unknown> = {
          fullName: regName,
          email,
          phone: regPhone,
          password,
          role: regRole,
        };

        if (regRole === 'USER' && regInstSelection) {
          payload.academicYear = Number(regAcademicYear) || 1;
          payload.registrationNumber = regNumber;
          payload.departmentCustomName = regDeptCustomName.trim() || undefined;
          if (regInstSelection.mode === 'manual') {
            payload.manualInstitution = regInstSelection.manualInstitution;
          } else if (regInstSelection.institution) {
            payload.institutionId = regInstSelection.institution.id;
            payload.departmentId =
              regDepartmentId && regDepartmentId !== 'CUSTOM'
                ? regDepartmentId
                : regInstSelection.institution.departments[0]?.id;
          }
        }

        const res = await apiRequest<{ token: string; user: UserView }>('/api/v1/auth/register', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setStoredToken(res.token);
        onAuthChange(res.user);
        setStatusMsg(
          res.user.studentProfile?.institutionStatus === 'PENDING'
            ? `Account created for ${res.user.fullName}. Your college request is queued for Super Admin approval.`
            : `Account created and signed in as ${res.user.fullName}.`,
        );
        setRegName('');
        setRegPhone('');
        setRegInstSelection(null);
        setRegDepartmentId('');
        setRegDeptCustomName('');
        setRegNumber('');
      }
      setEmail('');
      setPassword('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      if (msg.toLowerCase().includes('super admin')) {
        onOpenSuperAdminLogin();
      }
      setErrorMsg(msg);
    }
  };

  const handleMarkAllRead = async () => {
    await apiRequest('/api/v1/notifications/read-all', { method: 'POST' });
    onRefreshNotifications();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#292323]">
          Profile, Student Verification & Security Alerts
        </h1>
        <p className="text-sm text-[#5E5252] mt-0.5">
          Link a Super Admin-approved institution or submit a private verification request for your college.
        </p>
      </div>

      {statusMsg && (
        <p className="text-xs font-medium text-[#166534] bg-[#166534]/10 border border-[#166534]/25 rounded-2xl p-3.5">
          {statusMsg}
        </p>
      )}
      {errorMsg && (
        <p className="text-xs font-medium text-[#780D24] bg-[#B5122A]/10 border border-[#B5122A]/25 rounded-2xl p-3.5">
          {errorMsg}
        </p>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Profile & College Student Verification */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 rounded-3xl glass-surface p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#B5122A]/12 pb-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <ThemedAvatar initials={user?.avatarInitials || 'VP'} size="lg" />
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-[#292323] truncate">{user?.fullName}</p>
                <p className="text-xs text-[#5E5252] truncate">
                  {user?.email} · {user?.isSuperAdmin ? 'SUPER ADMIN' : user?.globalRole.replace(/_/g, ' ')}
                </p>
              </div>
            </div>
            {user?.studentProfile && (
              <span
                className={`text-xs font-semibold flex items-center gap-1.5 ${
                  user.studentProfile.institutionStatus === 'VERIFIED'
                    ? 'text-[#166534]'
                    : 'text-[#92400E]'
                }`}
              >
                {user.studentProfile.institutionStatus === 'VERIFIED' ? (
                  <UserCheck className="w-3.5 h-3.5" />
                ) : (
                  <Clock className="w-3.5 h-3.5" />
                )}
                {user.studentProfile.institutionShortCode} ·{' '}
                {user.studentProfile.institutionStatus === 'VERIFIED'
                  ? 'Verified Official College'
                  : formatInstitutionStatus(user.studentProfile.institutionStatus)}
              </span>
            )}
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#5E5252] mb-1">Full Name</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={user?.fullName}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5E5252] mb-1">Phone</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={user?.phone}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5E5252] mb-1">City</label>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={user?.city}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#B5122A]/12 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#292323] flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-[#B5122A]" />
                Student Institution Verification
              </h2>
              {user?.studentProfile && (
                <span className="text-[11px] font-medium text-[#5E5252]">
                  {formatInstitutionType(user.studentProfile.institutionType)} ·{' '}
                  {user.studentProfile.institutionDistrict}, {user.studentProfile.institutionState}
                </span>
              )}
            </div>

            {user?.studentProfile &&
              user.studentProfile.institutionStatus !== 'VERIFIED' && (
                <div className="rounded-2xl bg-[#D97706]/10 border border-[#D97706]/25 px-4 py-3 flex items-start gap-2.5 text-xs text-[#78350F]">
                  <Clock className="w-4 h-4 shrink-0 mt-0.5 text-[#92400E]" />
                  <div>
                    <p className="font-semibold text-[#78350F]">Pending Super Admin Approval</p>
                    <p className="text-[11px] text-[#78350F]/85 mt-0.5">
                      {user.studentProfile.institutionName} is awaiting Super Admin review. Once approved, it becomes active across the official college catalog and student verification unlocks automatically.
                    </p>
                  </div>
                </div>
              )}

            {user?.studentProfile &&
              user.studentProfile.institutionStatus === 'VERIFIED' && (
                <div className="rounded-2xl bg-[#166534]/10 border border-[#166534]/20 px-4 py-3 flex items-center gap-2.5 text-xs text-[#166534]">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    Verified Official College:{' '}
                    <strong className="font-semibold text-[#292323]">
                      {user.studentProfile.institutionName}
                    </strong>{' '}
                    ({user.studentProfile.departmentCode} · {user.studentProfile.registrationNumber}).
                  </span>
                </div>
              )}

            <InstitutionPicker
              value={profileInstSelection}
              onChange={(next) => {
                setProfileInstSelection(next);
                if (next?.mode === 'existing' && next.institution) {
                  setDepartmentId(next.institution.departments[0]?.id || 'CUSTOM');
                } else {
                  setDepartmentId('CUSTOM');
                }
              }}
            />

            <div className="grid sm:grid-cols-3 gap-3">
              {profileInstSelection?.mode === 'existing' &&
              selectedProfileInst &&
              selectedProfileInst.departments.length > 0 &&
              departmentId !== 'CUSTOM' ? (
                <div className="sm:col-span-2">
                  <GlassSelect
                    ariaLabel="Academic department"
                    value={departmentId}
                    onChange={setDepartmentId}
                    options={profileDeptOptions}
                  />
                </div>
              ) : (
                <input
                  placeholder="Department / Course (e.g. B.E. CSE, B.Com)"
                  value={departmentCustomName}
                  onChange={(e) => setDepartmentCustomName(e.target.value)}
                  className="sm:col-span-2 min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
                />
              )}

              <GlassSelect
                ariaLabel="Academic year"
                value={academicYear}
                onChange={setAcademicYear}
                options={YEAR_OPTIONS}
              />

              <input
                placeholder="Student Registration / Roll No."
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                className="sm:col-span-3 min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs font-mono text-[#292323]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <GlassCheckbox
              checked={notifyEmail}
              onChange={setNotifyEmail}
              label="Email ticket confirmations"
            />
            <GlassCheckbox
              checked={notifyPush}
              onChange={setNotifyPush}
              label="Security & event reminders"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="glass-cta min-h-[44px] px-6 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
            >
              Save Profile & Verification
            </button>
          </div>
        </form>

        {/* Sign In / Student Registration Card */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-3xl glass-surface p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <ThemedIllustration variant="auth" compact className="!p-1.5 !rounded-2xl" />
                <div>
                  <h2 className="font-display text-base font-semibold text-[#292323] flex items-center gap-2">
                    <LogIn className="w-4 h-4 text-[#B5122A]" />
                    {authMode === 'login' ? 'Sign In' : 'Create Account'}
                  </h2>
                  <p className="text-[11px] text-[#5E5252]">
                    {authMode === 'login' ? 'Student & Organizer portal' : 'Student or Organizer signup'}
                  </p>
                </div>
              </div>
              <GlassSegmentedTabs
                layoutId="authModeSwitch"
                value={authMode}
                onChange={setAuthMode}
                items={[
                  { value: 'login', label: 'Login' },
                  { value: 'register', label: 'Register' },
                ]}
              />
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              {authMode === 'register' && (
                <>
                  <input
                    required
                    placeholder="Full Name"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
                  />
                  <input
                    placeholder="Phone"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
                  />
                  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Account role">
                    <GlassRadioCard
                      selected={regRole === 'USER'}
                      onClick={() => setRegRole('USER')}
                      title="Student"
                      subtitle="Campus & public passes"
                      className="!p-3"
                    />
                    <GlassRadioCard
                      selected={regRole === 'ORGANIZER'}
                      onClick={() => setRegRole('ORGANIZER')}
                      title="Organizer"
                      subtitle="Host & sell tickets"
                      className="!p-3"
                    />
                  </div>
                </>
              )}

              <input
                required
                type="email"
                placeholder="Email Address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
              />
              <input
                required
                type="password"
                placeholder="Password (min 6 chars)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
              />

              {authMode === 'register' && regRole === 'USER' && (
                <div className="pt-3 border-t border-[#B5122A]/12 space-y-3">
                  <p className="text-xs font-semibold text-[#780D24]">
                    Select or Request Your Educational Institution
                  </p>
                  <InstitutionPicker
                    value={regInstSelection}
                    onChange={(next) => {
                      setRegInstSelection(next);
                      if (next?.mode === 'existing' && next.institution) {
                        setRegDepartmentId(next.institution.departments[0]?.id || 'CUSTOM');
                      } else {
                        setRegDepartmentId('CUSTOM');
                      }
                    }}
                    placeholder="Search approved college or submit request..."
                  />

                  <div className="grid grid-cols-2 gap-2">
                    {regInstSelection?.mode === 'existing' &&
                    selectedRegInst &&
                    selectedRegInst.departments.length > 0 &&
                    regDepartmentId !== 'CUSTOM' ? (
                      <div className="col-span-2">
                        <GlassSelect
                          ariaLabel="Registration department"
                          value={regDepartmentId}
                          onChange={setRegDepartmentId}
                          options={regDeptOptions}
                        />
                      </div>
                    ) : (
                      <input
                        placeholder="Department / Degree"
                        value={regDeptCustomName}
                        onChange={(e) => setRegDeptCustomName(e.target.value)}
                        className="col-span-2 min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
                      />
                    )}
                    <GlassSelect
                      ariaLabel="Registration academic year"
                      value={regAcademicYear}
                      onChange={setRegAcademicYear}
                      options={YEAR_OPTIONS}
                    />
                    <input
                      placeholder="Roll / Reg No."
                      value={regNumber}
                      onChange={(e) => setRegNumber(e.target.value)}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs font-mono text-[#292323]"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="w-full glass-cta min-h-[44px] py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
              >
                {authMode === 'login' ? 'Sign In' : 'Create Account & Submit'}
              </button>
            </form>
          </div>

          {/* Notification Inbox (Includes Security Login Alerts) */}
          <div className="rounded-3xl glass-surface p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[#292323] flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#B5122A]" />
                Notifications & Security Alerts
              </h2>
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs font-semibold text-[#B5122A] hover:text-[#780D24] cursor-pointer"
              >
                Mark all read
              </button>
            </div>
            <div className="divide-y divide-[#B5122A]/10 max-h-56 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="py-5 text-center space-y-2">
                  <ThemedIllustration variant="notifications" compact />
                  <p className="text-xs text-[#5E5252]">No notifications yet.</p>
                </div>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="py-2.5 text-xs space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`font-semibold ${
                          n.type === 'SECURITY'
                            ? 'text-[#780D24]'
                            : n.read
                              ? 'text-[#5E5252]'
                              : 'text-[#292323]'
                        }`}
                      >
                        {n.title}
                      </p>
                      {n.type === 'SECURITY' && (
                        <span className="text-[10px] font-mono uppercase text-[#B5122A] font-semibold">
                          Security
                        </span>
                      )}
                    </div>
                    <p className="text-[#5E5252]">{n.body}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Saved Events */}
      {savedEvents.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold text-[#292323]">Saved Events</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedEvents.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => onSelectEvent(ev)}
                className="group text-left p-3.5 rounded-2xl glass-control flex items-center gap-3.5 cursor-pointer"
              >
                <ThemedEventImage
                  src={ev.coverImageUrl}
                  alt={ev.title}
                  overlayVariant="thumb"
                  className="w-16 h-16 rounded-2xl shrink-0"
                  imgClassName="group-hover:scale-105"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#B5122A] truncate">{ev.categoryName}</p>
                  <p className="text-sm font-bold text-[#292323] mt-0.5 line-clamp-1">{ev.title}</p>
                  <p className="text-xs text-[#5E5252] mt-0.5 truncate">
                    {ev.venueName}, {ev.city}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
