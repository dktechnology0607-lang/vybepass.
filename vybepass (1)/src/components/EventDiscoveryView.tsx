import { Bookmark, Calendar, MapPin, Search, SlidersHorizontal } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { EventAccessType, EventCategory, EventView, InstitutionView } from '../types';
import { GlassSegmentedTabs, GlassSelect } from './GlassControls';
import { ThemedEventImage, ThemedIllustration } from './ThemedMedia';

interface EventDiscoveryViewProps {
  events: EventView[];
  categories: EventCategory[];
  institutions: InstitutionView[];
  loading: boolean;
  onSelectEvent: (ev: EventView) => void;
  onToggleFavorite: (eventId: string) => void;
}

const ACCESS_LABELS: Record<EventAccessType, string> = {
  PUBLIC: 'Public',
  INTER_COLLEGE: 'Inter-College',
  INSTITUTION_ONLY: 'Campus Only',
  DEPARTMENT_ONLY: 'Department Only',
  INVITATION_ONLY: 'Invite Only',
};

function formatEventDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function EventDiscoveryView({
  events,
  categories,
  institutions,
  loading,
  onSelectEvent,
  onToggleFavorite,
}: EventDiscoveryViewProps) {
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState('ALL');
  const [accessType, setAccessType] = useState<'ALL' | EventAccessType>('ALL');
  const [institutionId, setInstitutionId] = useState('ALL');
  const [priceType, setPriceType] = useState<'ALL' | 'FREE' | 'PAID'>('ALL');
  const [sortBy, setSortBy] = useState<'popular' | 'date'>('popular');
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const featured = useMemo(
    () => events.find((e) => e.isFeatured) || events[0] || null,
    [events],
  );

  const categoryOptions = useMemo(
    () => [
      { value: 'ALL', label: 'All Categories' },
      ...categories.map((cat) => ({ value: cat.id, label: cat.name })),
    ],
    [categories],
  );

  const institutionOptions = useMemo(
    () => [
      { value: 'ALL', label: 'All Institutions' },
      ...institutions
        .filter((inst) => inst.eventCount > 0)
        .map((inst) => ({
          value: inst.id,
          label: `${inst.shortCode} · ${inst.city}`,
          sublabel: inst.name,
        })),
    ],
    [institutions],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = events.filter((ev) => {
      if (categoryId !== 'ALL' && ev.categoryId !== categoryId) return false;
      if (accessType !== 'ALL' && ev.accessType !== accessType) return false;
      if (institutionId !== 'ALL' && ev.institutionId !== institutionId) return false;
      if (priceType === 'FREE' && ev.minPrice > 0) return false;
      if (priceType === 'PAID' && ev.minPrice === 0) return false;
      if (q) {
        const hay = [
          ev.title,
          ev.subtitle,
          ev.city,
          ev.venueName,
          ev.organizerName,
          ev.institutionName || '',
          ev.categoryName,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'date') {
        return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
      }
      return b.popularityScore - a.popularityScore;
    });
  }, [events, query, categoryId, accessType, institutionId, priceType, sortBy]);

  return (
    <div className="space-y-8">
      {/* Featured Hero Spotlight */}
      {featured && (
        <section className="relative rounded-3xl overflow-hidden glass-surface">
          <div className="grid lg:grid-cols-12 items-stretch">
            <ThemedEventImage
              src={featured.coverImageUrl}
              alt={featured.title}
              priority
              overlayVariant="hero"
              className="lg:col-span-7 min-h-[250px] lg:min-h-[360px]"
            />

            <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#B5122A]">
                  <span>Featured</span>
                  <span aria-hidden="true">·</span>
                  <span>{featured.categoryName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{ACCESS_LABELS[featured.accessType]}</span>
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#292323] text-balance leading-tight">
                  {featured.title}
                </h1>
                <p className="text-sm text-[#5E5252] leading-relaxed">
                  {featured.subtitle}
                </p>
              </div>

              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[#B5122A]/12 text-xs">
                  <div>
                    <p className="text-[#5E5252]">Date & City</p>
                    <p className="text-[#292323] font-semibold mt-0.5 truncate">
                      {formatEventDate(featured.startsAt)} · {featured.city}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#5E5252]">Remaining</p>
                    <p className="text-[#292323] font-mono tabular-nums font-semibold mt-0.5">
                      {featured.totalAvailable} passes
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <span className="text-xs text-[#5E5252]">From</span>
                    <p className="font-mono tabular-nums text-xl font-bold text-[#780D24]">
                      {featured.minPrice === 0 ? 'Free' : `₹${featured.minPrice}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectEvent(featured)}
                    className="glass-cta px-6 py-2.5 rounded-2xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Book Passes
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Glass Search, 3D Dropdown Filters & Access Tabs */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#B5122A] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search events, colleges, organizers, or cities..."
              className="w-full pl-11 pr-4 py-2.5 rounded-2xl glass-inset text-sm text-[#292323] placeholder-[#7A6A6A] focus:outline-none focus:ring-2 focus:ring-[#B5122A]/35 transition-all"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <div className="w-48">
              <GlassSelect
                ariaLabel="Filter by category"
                value={categoryId}
                onChange={setCategoryId}
                options={categoryOptions}
              />
            </div>

            <button
              type="button"
              onClick={() => setShowMoreFilters((v) => !v)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-semibold whitespace-nowrap cursor-pointer min-h-[42px] ${
                showMoreFilters || institutionId !== 'ALL' || priceType !== 'ALL'
                  ? 'glass-control-selected text-[#780D24]'
                  : 'glass-control text-[#5E5252] hover:text-[#292323]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#B5122A]" />
              <span>Filters</span>
            </button>
          </div>
        </div>

        {showMoreFilters && (
          <div className="flex flex-wrap items-center gap-3 p-4 rounded-2xl glass-surface relative z-20">
            <div className="w-56">
              <GlassSelect
                ariaLabel="Filter by institution"
                value={institutionId}
                onChange={setInstitutionId}
                options={institutionOptions}
                compact
              />
            </div>

            <div className="w-48">
              <GlassSelect
                ariaLabel="Sort events"
                value={sortBy}
                onChange={(val) => setSortBy(val as 'popular' | 'date')}
                options={[
                  { value: 'popular', label: 'Sort: Popular' },
                  { value: 'date', label: 'Sort: Upcoming Date' },
                ]}
                compact
              />
            </div>

            <GlassSegmentedTabs
              layoutId="priceFilterGlass"
              value={priceType}
              onChange={setPriceType}
              items={[
                { value: 'ALL', label: 'All Prices' },
                { value: 'FREE', label: 'Free' },
                { value: 'PAID', label: 'Paid' },
              ]}
            />
          </div>
        )}

        {/* Smooth 3D Glass Access Tabs */}
        <div className="border-b border-[#B5122A]/12 overflow-x-auto no-scrollbar pb-1">
          <div className="flex items-center gap-2 w-max py-1">
            {(
              [
                ['ALL', 'All Events'],
                ['PUBLIC', 'Public'],
                ['INTER_COLLEGE', 'Inter-College'],
                ['INSTITUTION_ONLY', 'Campus Only'],
                ['DEPARTMENT_ONLY', 'Department'],
              ] as const
            ).map(([val, label]) => {
              const active = accessType === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAccessType(val)}
                  className={`relative px-4 py-2 rounded-2xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] ${
                    active
                      ? 'text-[#780D24]'
                      : 'text-[#5E5252] hover:text-[#292323] hover:bg-[#FFF3E0]/70'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="accessFilterUnderline"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                      className="absolute inset-0 rounded-2xl glass-control-selected"
                    />
                  )}
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Event Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#292323]">
            Upcoming Experiences
          </h2>
          <span className="text-xs text-[#5E5252] font-mono tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'event' : 'events'}
          </span>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="rounded-3xl overflow-hidden glass-surface h-80 flex flex-col"
              >
                <div className="h-44 cream-shimmer" />
                <div className="p-5 space-y-3 flex-1">
                  <div className="h-3 w-28 rounded-full cream-shimmer" />
                  <div className="h-5 w-4/5 rounded-xl cream-shimmer" />
                  <div className="h-3 w-1/2 rounded-full cream-shimmer" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-3xl glass-surface p-10 text-center space-y-4">
            <ThemedIllustration variant="discovery" />
            <p className="text-sm font-semibold text-[#292323]">
              No published events match your current filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategoryId('ALL');
                setAccessType('ALL');
                setInstitutionId('ALL');
                setPriceType('ALL');
              }}
              className="glass-cta px-5 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filtered.map((ev, idx) => (
              <motion.article
                key={ev.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: Math.min(idx * 0.04, 0.2), ease: [0.16, 1, 0.3, 1] }}
                className="group rounded-3xl overflow-hidden glass-surface glass-card-interactive flex flex-col justify-between"
              >
                <div>
                  <div className="relative">
                    <ThemedEventImage
                      src={ev.coverImageUrl}
                      alt={ev.title}
                      overlayVariant="card"
                      className="aspect-[4/3]"
                      imgClassName="group-hover:scale-[1.035]"
                    />
                    <button
                      type="button"
                      aria-label={ev.isSaved ? 'Remove from saved' : 'Save event'}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(ev.id);
                      }}
                      className={`absolute top-3 right-3 z-10 min-w-[40px] min-h-[40px] rounded-2xl flex items-center justify-center cursor-pointer ${
                        ev.isSaved
                          ? 'glass-control-selected text-[#B5122A]'
                          : 'glass-control text-[#5E5252] hover:text-[#B5122A]'
                      }`}
                    >
                      <Bookmark className="w-4 h-4" fill={ev.isSaved ? 'currentColor' : 'none'} />
                    </button>
                  </div>

                  <div className="p-5 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#B5122A]">
                      <span>{ev.categoryName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ACCESS_LABELS[ev.accessType]}</span>
                      {ev.institutionShortCode && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{ev.institutionShortCode}</span>
                        </>
                      )}
                    </div>

                    <h3 className="font-display text-base font-bold text-[#292323] leading-snug line-clamp-2">
                      {ev.title}
                    </h3>

                    <div className="space-y-1 text-xs text-[#5E5252] pt-1">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-[#B5122A] shrink-0" />
                        <span>{formatEventDate(ev.startsAt)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#B5122A] shrink-0" />
                        <span className="truncate">
                          {ev.venueName}, {ev.city}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-5 py-4 border-t border-[#B5122A]/12 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-mono tabular-nums text-base font-bold text-[#292323]">
                      {ev.minPrice === 0 ? 'Free' : `₹${ev.minPrice}`}
                    </p>
                    <p className="text-xs text-[#5E5252] font-mono tabular-nums">
                      {ev.totalAvailable} left
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectEvent(ev)}
                    className="glass-cta px-4 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    View & Book
                  </button>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
