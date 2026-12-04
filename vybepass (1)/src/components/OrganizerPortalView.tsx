import { Download, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../api/client';
import type {
  AnalyticsDashboard,
  EventAccessType,
  EventCategory,
  EventView,
  GlobalRole,
  InstitutionView,
} from '../types';
import { GlassSelect } from './GlassControls';
import { ThemedIllustration } from './ThemedMedia';

interface OrganizerPortalViewProps {
  role: GlobalRole;
  categories: EventCategory[];
  institutions: InstitutionView[];
  allEvents: EventView[];
  onRefresh: () => void;
}

export function OrganizerPortalView({
  role,
  categories,
  institutions,
  allEvents,
  onRefresh,
}: OrganizerPortalViewProps) {
  const isAuthorized = role === 'ORGANIZER' || role === 'COLLEGE_ADMIN' || role === 'PLATFORM_ADMIN';

  const [analytics, setAnalytics] = useState<AnalyticsDashboard | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [attendeeFilter, setAttendeeFilter] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: '',
    subtitle: '',
    description: '',
    categoryId: categories[0]?.id || '',
    accessType: 'PUBLIC' as EventAccessType,
    institutionId: '',
    venueName: '',
    city: 'Chennai',
    startsAt: '',
    ticketName: 'General Admission Pass',
    ticketPrice: '499',
    ticketQuota: '200',
  });

  const categoryOptions = useMemo(
    () => categories.map((c) => ({ value: c.id, label: c.name })),
    [categories],
  );

  const institutionOptions = useMemo(
    () => [
      { value: '', label: 'Independent Organizer (No Institution)' },
      ...institutions
        .filter((i) => i.status === 'VERIFIED')
        .map((i) => ({
          value: i.id,
          label: `${i.shortCode} · ${i.name}`,
          sublabel: `${i.city}, ${i.state}`,
        })),
    ],
    [institutions],
  );

  const loadAnalytics = async () => {
    if (!isAuthorized) return;
    try {
      const data = await apiRequest<AnalyticsDashboard>('/api/v1/analytics/dashboard');
      setAnalytics(data);
    } catch {
      // Ignore on role mismatch
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [isAuthorized, allEvents.length]);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    try {
      await apiRequest('/api/v1/events', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          categoryId: form.categoryId || categories[0]?.id,
          ticketPrice: Number(form.ticketPrice) || 0,
          ticketQuota: Number(form.ticketQuota) || 100,
        }),
      });
      setShowCreate(false);
      setForm({
        title: '',
        subtitle: '',
        description: '',
        categoryId: categories[0]?.id || '',
        accessType: 'PUBLIC',
        institutionId: '',
        venueName: '',
        city: 'Chennai',
        startsAt: '',
        ticketName: 'General Admission Pass',
        ticketPrice: '499',
        ticketQuota: '200',
      });
      setFeedback('Event created and inventory initialized.');
      onRefresh();
      await loadAnalytics();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create event.');
    }
  };

  const handleStatusChange = async (eventId: string, status: 'PUBLISHED' | 'DRAFT' | 'CANCELLED') => {
    setErrorMsg(null);
    try {
      await apiRequest(`/api/v1/events/${eventId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onRefresh();
      await loadAnalytics();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleExportCsv = () => {
    if (!analytics) return;
    const header = ['Pass Code', 'Attendee', 'Event', 'Ticket Tier', 'Status', 'Checked In At'];
    const rows = analytics.attendees.map((a) => [
      a.passCode,
      a.ownerName,
      a.eventTitle,
      a.ticketTypeName,
      a.status,
      a.checkedInAt || 'Not scanned',
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vybepass-attendees-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isAuthorized) {
    return (
      <div className="rounded-3xl glass-surface p-10 text-center space-y-4">
        <ThemedIllustration variant="organizer" />
        <h2 className="font-display text-lg font-bold text-[#292323]">Organizer Access Required</h2>
        <p className="text-sm text-[#5E5252] max-w-md mx-auto">
          Switch to Organizer in the workspace selector to create events, manage inventory, and view verified revenue analytics.
        </p>
      </div>
    );
  }

  const filteredAttendees = (analytics?.attendees || []).filter((a) => {
    if (!attendeeFilter.trim()) return true;
    const q = attendeeFilter.toLowerCase();
    return (
      a.ownerName.toLowerCase().includes(q) ||
      a.passCode.toLowerCase().includes(q) ||
      a.eventTitle.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#292323]">
            Organizer Studio & Revenue Analytics
          </h1>
          <p className="text-sm text-[#5E5252] mt-0.5">
            Financial metrics are computed strictly from webhook-verified transactions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="glass-cta inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {showCreate ? 'Close Builder' : 'Create Event'}
        </button>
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

      {/* Verified KPI Grid */}
      {analytics && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-3xl glass-surface p-5">
            <p className="text-xs font-medium text-[#5E5252]">Verified Ticket Revenue</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-[#292323] mt-1">
              ₹{analytics.verifiedRevenue.toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-[#B5122A] font-medium mt-1 font-mono tabular-nums">
              {analytics.verifiedOrderCount} paid orders
            </p>
          </div>
          <div className="rounded-3xl glass-surface p-5">
            <p className="text-xs font-medium text-[#5E5252]">Tickets Sold</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-[#292323] mt-1">
              {analytics.totalSold.toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-[#5E5252] mt-1 font-mono tabular-nums">
              of {analytics.totalQuota.toLocaleString('en-IN')} total quota
            </p>
          </div>
          <div className="rounded-3xl glass-surface p-5">
            <p className="text-xs font-medium text-[#5E5252]">Remaining Inventory</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-[#292323] mt-1">
              {analytics.remainingInventory.toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-[#5E5252] mt-1 font-mono tabular-nums">
              {analytics.totalReserved} locked in checkout
            </p>
          </div>
          <div className="rounded-3xl glass-surface p-5">
            <p className="text-xs font-medium text-[#5E5252]">Verified Check-Ins</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-[#292323] mt-1">
              {analytics.checkedInCount.toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-[#780D24] font-medium mt-1">Atomic gate scans</p>
          </div>
        </section>
      )}

      {/* Event Creation Form */}
      {showCreate && (
        <form
          onSubmit={handleCreateEvent}
          className="rounded-3xl glass-surface p-6 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-[#292323]">
            Launch New Ticketed Event
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <input
              required
              placeholder="Event Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
            />
            <input
              placeholder="Subtitle"
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              className="px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
            />
            <GlassSelect
              ariaLabel="Event category"
              value={form.categoryId || categories[0]?.id || ''}
              onChange={(val) => setForm({ ...form, categoryId: val })}
              options={categoryOptions}
            />

            <GlassSelect
              ariaLabel="Event access type"
              value={form.accessType}
              onChange={(val) => setForm({ ...form, accessType: val as EventAccessType })}
              options={[
                { value: 'PUBLIC', label: 'Public Event' },
                { value: 'INTER_COLLEGE', label: 'Inter-College Event' },
                { value: 'INSTITUTION_ONLY', label: 'Institution Only' },
                { value: 'DEPARTMENT_ONLY', label: 'Department Only' },
                { value: 'INVITATION_ONLY', label: 'Invitation Only' },
              ]}
            />

            <GlassSelect
              ariaLabel="Host institution"
              value={form.institutionId}
              onChange={(val) => setForm({ ...form, institutionId: val })}
              options={institutionOptions}
            />

            <input
              required
              placeholder="Venue Name"
              value={form.venueName}
              onChange={(e) => setForm({ ...form, venueName: e.target.value })}
              className="px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
            />
            <input
              required
              placeholder="City"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
            />
            <input
              type="datetime-local"
              value={form.startsAt}
              onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
              className="px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
            />
            <input
              required
              placeholder="Ticket Tier Name"
              value={form.ticketName}
              onChange={(e) => setForm({ ...form, ticketName: e.target.value })}
              className="px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
            />
            <input
              required
              type="number"
              min="0"
              placeholder="Price (INR, 0 for Free)"
              value={form.ticketPrice}
              onChange={(e) => setForm({ ...form, ticketPrice: e.target.value })}
              className="px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323] font-mono"
            />
            <input
              required
              type="number"
              min="10"
              placeholder="Inventory Quota"
              value={form.ticketQuota}
              onChange={(e) => setForm({ ...form, ticketQuota: e.target.value })}
              className="px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323] font-mono"
            />
          </div>
          <textarea
            rows={2}
            placeholder="Event description & attendee guidelines..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323]"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="glass-cta px-6 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
            >
              Create & Configure Inventory
            </button>
          </div>
        </form>
      )}

      {/* Event Performance & Status Table */}
      {analytics && (
        <section className="rounded-3xl glass-surface overflow-x-auto">
          <div className="p-5 border-b border-[#B5122A]/12">
            <h2 className="font-display text-base font-semibold text-[#292323]">
              Event Inventory & Status Controls
            </h2>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#B5122A]/12 text-[#5E5252]">
                <th className="py-3 px-4 font-semibold">Event</th>
                <th className="py-3 px-4 font-semibold">Access</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Sold / Quota</th>
                <th className="py-3 px-4 font-semibold text-right">Gross Value</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#B5122A]/10">
              {analytics.eventBreakdown.map((ev) => (
                <tr key={ev.eventId} className="hover:bg-[#FFF3E0]/55 transition-colors">
                  <td className="py-3 px-4 font-semibold text-[#292323]">{ev.title}</td>
                  <td className="py-3 px-4 text-[#5E5252]">{ev.accessType.replace(/_/g, ' ')}</td>
                  <td className="py-3 px-4 font-semibold text-[#B5122A]">{ev.status}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#292323]">
                    {ev.sold} / {ev.quota}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#292323]">
                    ₹{ev.grossRevenue.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    {ev.status !== 'PUBLISHED' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(ev.eventId, 'PUBLISHED')}
                        className="font-semibold text-[#166534] hover:underline cursor-pointer"
                      >
                        Publish
                      </button>
                    )}
                    {ev.status === 'PUBLISHED' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(ev.eventId, 'DRAFT')}
                        className="font-semibold text-[#780D24] hover:underline cursor-pointer"
                      >
                        Unpublish
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Attendee Management & CSV Export */}
      {analytics && (
        <section className="rounded-3xl glass-surface overflow-x-auto">
          <div className="p-5 border-b border-[#B5122A]/12 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-[#292323]">
              Registered Attendees
            </h2>
            <div className="flex items-center gap-2.5">
              <input
                type="text"
                value={attendeeFilter}
                onChange={(e) => setAttendeeFilter(e.target.value)}
                placeholder="Search attendee or pass..."
                className="px-3.5 py-2 rounded-2xl glass-inset text-xs text-[#292323]"
              />
              <button
                type="button"
                onClick={handleExportCsv}
                className="glass-control inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold text-[#780D24] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#B5122A]" />
                Export CSV
              </button>
            </div>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#B5122A]/12 text-[#5E5252]">
                <th className="py-3 px-4 font-semibold">Pass Code</th>
                <th className="py-3 px-4 font-semibold">Attendee</th>
                <th className="py-3 px-4 font-semibold">Event</th>
                <th className="py-3 px-4 font-semibold">Tier</th>
                <th className="py-3 px-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#B5122A]/10">
              {filteredAttendees.map((a) => (
                <tr key={a.passCode} className="hover:bg-[#FFF3E0]/55 transition-colors">
                  <td className="py-3 px-4 font-mono font-medium text-[#292323]">{a.passCode}</td>
                  <td className="py-3 px-4 text-[#292323] font-semibold">{a.ownerName}</td>
                  <td className="py-3 px-4 text-[#5E5252]">{a.eventTitle}</td>
                  <td className="py-3 px-4 text-[#5E5252]">{a.ticketTypeName}</td>
                  <td className="py-3 px-4 font-semibold text-[#B5122A]">{a.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
