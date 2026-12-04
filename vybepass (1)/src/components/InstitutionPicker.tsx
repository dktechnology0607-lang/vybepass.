import { Building2, Check, Clock, PlusCircle, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest } from '../api/client';
import {
  formatInstitutionStatus,
  formatInstitutionType,
  INDIAN_STATES_AND_UTS,
  INSTITUTION_TYPE_OPTIONS,
} from '../constants/institutions';
import type { InstitutionType, InstitutionView } from '../types';
import { GlassSelect } from './GlassControls';

export interface ManualInstitutionDraft {
  name: string;
  type: InstitutionType;
  state: string;
  district: string;
  city: string;
}

export interface InstitutionSelection {
  mode: 'existing' | 'manual';
  institution?: InstitutionView;
  manualInstitution?: ManualInstitutionDraft;
}

interface DirectoryResponse {
  institutions: InstitutionView[];
  states: string[];
  totalCount: number;
  catalogTotal: number;
}

interface InstitutionPickerProps {
  value: InstitutionSelection | null;
  onChange: (next: InstitutionSelection | null) => void;
  placeholder?: string;
}

export function InstitutionPicker({
  value,
  onChange,
  placeholder = 'Type your college or university name to search approved catalog...',
}: InstitutionPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | InstitutionType>('ALL');
  const [results, setResults] = useState<InstitutionView[]>([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(0);

  const manualDraft: ManualInstitutionDraft = value?.manualInstitution ?? {
    name: '',
    type: 'ENGINEERING_COLLEGE',
    state: 'Tamil Nadu',
    district: '',
    city: '',
  };

  const stateOptions = useMemo(
    () => [
      { value: 'ALL', label: 'All States & UTs (India)' },
      ...INDIAN_STATES_AND_UTS.map((s) => ({ value: s, label: s })),
    ],
    [],
  );

  const manualStateOptions = useMemo(
    () => INDIAN_STATES_AND_UTS.map((s) => ({ value: s, label: s })),
    [],
  );

  const typeOptions = useMemo(
    () => [{ value: 'ALL', label: 'All Institution Types' }, ...INSTITUTION_TYPE_OPTIONS],
    [],
  );

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set('q', query.trim());
        if (stateFilter !== 'ALL') params.set('state', stateFilter);
        if (typeFilter !== 'ALL') params.set('type', typeFilter);
        params.set('limit', '18');

        const res = await apiRequest<DirectoryResponse>(
          `/api/v1/institutions/directory?${params.toString()}`,
        );
        if (!active) return;
        setResults(res.institutions);
        setTotalMatches(res.totalCount);
        setCatalogTotal(res.catalogTotal);
        setHighlightIndex(0);
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 150);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isOpen, query, stateFilter, typeFilter]);

  const handleSelectExisting = (inst: InstitutionView) => {
    onChange({ mode: 'existing', institution: inst });
    setQuery('');
    setIsOpen(false);
  };

  const handleEnterManualMode = () => {
    onChange({
      mode: 'manual',
      manualInstitution: {
        name: query.trim(),
        type: typeFilter !== 'ALL' ? typeFilter : 'ENGINEERING_COLLEGE',
        state: stateFilter !== 'ALL' ? stateFilter : 'Tamil Nadu',
        district: '',
        city: '',
      },
    });
    setIsOpen(false);
  };

  const updateManualField = <K extends keyof ManualInstitutionDraft>(
    field: K,
    fieldValue: ManualInstitutionDraft[K],
  ) => {
    onChange({
      mode: 'manual',
      manualInstitution: {
        ...manualDraft,
        [field]: fieldValue,
      },
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setIsOpen(true);
      return;
    }
    if (!isOpen) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((prev) => Math.min(results.length, prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightIndex < results.length && results[highlightIndex]) {
        handleSelectExisting(results[highlightIndex]);
      } else {
        handleEnterManualMode();
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  if (value?.mode === 'manual') {
    return (
      <div className="rounded-2xl glass-control-selected p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[#92400E] font-semibold">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>Manual Institution Request · Super Admin Approval Required</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onChange(null);
              setIsOpen(true);
            }}
            className="glass-control px-3 py-1.5 rounded-xl text-[11px] font-semibold text-[#780D24] hover:text-[#B5122A] cursor-pointer"
          >
            Search Approved Catalog
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-[#5E5252] mb-1">
              College / University Name
            </label>
            <input
              required
              placeholder="Enter full recognized institution name"
              value={manualDraft.name}
              onChange={(e) => updateManualField('name', e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323] placeholder-[#7A6A6A] focus:outline-none focus:ring-2 focus:ring-[#B5122A]/35"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#5E5252] mb-1">
              Institution Type
            </label>
            <GlassSelect
              ariaLabel="Manual institution type"
              value={manualDraft.type}
              onChange={(val) => updateManualField('type', val as InstitutionType)}
              options={INSTITUTION_TYPE_OPTIONS}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#5E5252] mb-1">
              State / Union Territory
            </label>
            <GlassSelect
              ariaLabel="Manual institution state"
              value={manualDraft.state}
              onChange={(val) => updateManualField('state', val)}
              options={manualStateOptions}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#5E5252] mb-1">District</label>
            <input
              required
              placeholder="e.g. Chengalpattu, Coimbatore"
              value={manualDraft.district}
              onChange={(e) => updateManualField('district', e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323] placeholder-[#7A6A6A] focus:outline-none focus:ring-2 focus:ring-[#B5122A]/35"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#5E5252] mb-1">
              City / Town
            </label>
            <input
              required
              placeholder="e.g. Chennai, Madurai"
              value={manualDraft.city}
              onChange={(e) => updateManualField('city', e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl glass-inset text-xs text-[#292323] placeholder-[#7A6A6A] focus:outline-none focus:ring-2 focus:ring-[#B5122A]/35"
            />
          </div>
        </div>

        <p className="text-[11px] text-[#5E5252]">
          Submitted college requests are sent privately to the Super Admin dashboard and are published to the official catalog only after approval.
        </p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative space-y-2.5">
      {/* Selected Approved Institution Card */}
      {value?.mode === 'existing' && value.institution && !isOpen ? (
        <div className="rounded-2xl glass-control-selected p-4 flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-xs">
              <Building2 className="w-4 h-4 text-[#B5122A] shrink-0" />
              <span className="font-semibold text-[#292323] truncate">
                {value.institution.name}
              </span>
            </div>
            <p className="text-[11px] text-[#5E5252]">
              {value.institution.shortCode} · {formatInstitutionType(value.institution.type)} ·{' '}
              {value.institution.district}, {value.institution.city}, {value.institution.state}
            </p>
            <p
              className={`text-[11px] font-semibold ${
                value.institution.status === 'VERIFIED' ? 'text-[#166534]' : 'text-[#92400E]'
              }`}
            >
              {formatInstitutionStatus(value.institution.status)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsOpen(true);
              setQuery('');
            }}
            className="glass-control px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-semibold text-[#780D24] hover:text-[#B5122A] shrink-0 cursor-pointer"
          >
            Change
          </button>
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-5">
              <GlassSelect
                ariaLabel="Filter by Indian State or Union Territory"
                value={stateFilter}
                onChange={(val) => {
                  setStateFilter(val);
                  setIsOpen(true);
                }}
                options={stateOptions}
              />
            </div>

            <div className="sm:col-span-7">
              <GlassSelect
                ariaLabel="Filter by Institution Type"
                value={typeFilter}
                onChange={(val) => {
                  setTypeFilter(val as 'ALL' | InstitutionType);
                  setIsOpen(true);
                }}
                options={typeOptions}
              />
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#B5122A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              role="combobox"
              aria-expanded={isOpen}
              aria-autocomplete="list"
              value={query}
              onFocus={() => setIsOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setIsOpen(true);
              }}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              className="w-full min-h-[44px] pl-10 pr-9 py-2.5 rounded-2xl glass-inset text-xs text-[#292323] placeholder-[#7A6A6A] focus:outline-none focus:ring-2 focus:ring-[#B5122A]/35"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  setIsOpen(true);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5E5252] hover:text-[#B5122A] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>

          {!isOpen && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5E5252] px-0.5">
              <span>Search Super Admin-approved colleges & universities</span>
              <button
                type="button"
                onClick={handleEnterManualMode}
                className="font-semibold text-[#B5122A] hover:text-[#780D24] cursor-pointer"
              >
                Request missing college
              </button>
            </div>
          )}
        </>
      )}

      {/* 3D Liquid-Glass Autocomplete Dropdown (Approved Catalog Only) */}
      {isOpen && (
        <div className="absolute left-0 right-0 z-50 mt-1 rounded-2xl glass-dropdown overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#B5122A]/12 flex items-center justify-between text-[11px] font-medium text-[#5E5252]">
            <span>
              {loading
                ? 'Checking approved directory...'
                : `${totalMatches} approved match${totalMatches === 1 ? '' : 'es'} (${catalogTotal} approved total)`}
            </span>
            {stateFilter !== 'ALL' && <span className="text-[#B5122A] font-semibold">{stateFilter}</span>}
          </div>

          <div className="max-h-64 overflow-y-auto p-1.5 space-y-1">
            {results.length === 0 && !loading ? (
              <div className="px-3.5 py-4 text-xs text-[#5E5252]">
                {catalogTotal === 0
                  ? 'No colleges are currently published in the official directory. Submit your institution below for Super Admin approval.'
                  : 'No matching approved college found. Submit a new institution request below for Super Admin verification.'}
              </div>
            ) : (
              results.map((inst, idx) => {
                const isSelected = value?.institution?.id === inst.id;
                const isHighlighted = idx === highlightIndex;
                return (
                  <button
                    key={inst.id}
                    type="button"
                    onClick={() => handleSelectExisting(inst)}
                    className={`w-full text-left px-3.5 py-2.5 min-h-[48px] rounded-xl transition-all duration-150 flex items-start justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'glass-control-selected'
                        : isHighlighted
                          ? 'bg-[#FFF3E0]/90 -translate-y-[1px]'
                          : 'hover:bg-[#FFF3E0]/75 hover:translate-x-0.5'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#292323] truncate flex items-center gap-1.5">
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#166534] shrink-0" />}
                        <span className="truncate">{inst.name}</span>
                      </p>
                      <p className="text-[11px] text-[#5E5252] mt-0.5 truncate">
                        {inst.shortCode} · {formatInstitutionType(inst.type)} · {inst.district},{' '}
                        {inst.city}, {inst.state}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-[#166534] whitespace-nowrap shrink-0">
                      Approved
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <button
            type="button"
            onClick={handleEnterManualMode}
            className="w-full min-h-[46px] px-4 py-3 border-t border-[#B5122A]/12 bg-[#FFF3E0]/75 hover:bg-[#FFE6DE]/80 text-left flex items-center gap-2 text-xs font-semibold text-[#B5122A] hover:text-[#780D24] transition-colors cursor-pointer"
          >
            <PlusCircle className="w-4 h-4 shrink-0" />
            <span>
              {query.trim()
                ? `Submit "${query.trim()}" as a new institution request`
                : 'College unavailable? Submit new institution request for approval'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
