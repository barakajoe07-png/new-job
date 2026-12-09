import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Home,
  Plane,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { ALL_REGIONS, ALL_SECTORS } from '../data/jobsCatalog';
import { evaluateEligibility } from '../lib/eligibility';
import type {
  JobApplication,
  JobListing,
  UserProfile,
  VaultDocument,
} from '../types/portal';
import { useToast } from './ToastProvider';
import type { NavSection } from './WorkspaceLayout';

interface JobsDirectoryViewProps {
  liveJobs: JobListing[];
  profile: UserProfile | null;
  documents: VaultDocument[];
  applications: JobApplication[];
  onSelectAndStartJob: (job: JobListing) => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

export const JobsDirectoryView: React.FC<JobsDirectoryViewProps> = ({
  liveJobs,
  profile,
  documents,
  applications,
  onSelectAndStartJob,
  onNavigate,
}) => {
  const { notify } = useToast();
  const inspectorRef = useRef<HTMLElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<string>('All Regions');
  const [sectorFilter, setSectorFilter] = useState<string>('All Sectors');
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string>(liveJobs[0]?.id || '');
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const appliedJobIds = useMemo(
    () => new Set(applications.map((a) => a.jobId)),
    [applications],
  );

  const enrichedJobs = useMemo(() => {
    return liveJobs.map((job) => ({
      job,
      eligibility: evaluateEligibility(job, profile, documents),
      alreadyApplied: appliedJobIds.has(job.id),
    }));
  }, [liveJobs, profile, documents, appliedJobIds]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedJobs.filter(({ job, eligibility }) => {
      if (regionFilter !== 'All Regions' && job.region !== regionFilter) return false;
      if (sectorFilter !== 'All Sectors' && job.sector !== sectorFilter) return false;
      if (eligibleOnly && !eligibility.eligibleNow) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.employer.toLowerCase().includes(q) ||
        job.city.toLowerCase().includes(q) ||
        job.country.toLowerCase().includes(q) ||
        job.sector.toLowerCase().includes(q)
      );
    });
  }, [enrichedJobs, regionFilter, sectorFilter, eligibleOnly, searchQuery]);

  const selectedItem =
    filteredJobs.find((item) => item.job.id === selectedJobId) ||
    filteredJobs[0] ||
    null;

  const handleStart = async (job: JobListing) => {
    setSubmittingId(job.id);
    try {
      await onSelectAndStartJob(job);
      notify(
        'success',
        'Step 1 Case Opened',
        `${job.title} (${job.employer}) ready for Step 1 checkout.`,
      );
    } catch (err) {
      notify(
        'error',
        'Could not start job case',
        err instanceof Error ? err.message : 'Please try again.',
      );
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Borderless Glass Filter Toolbar */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#785E4F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search role, city, country, or employer..."
              className="w-full min-h-[42px] pl-10 pr-4 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center p-1 bg-[#231610]/[0.06] rounded-xl gap-1">
              {ALL_REGIONS.map((region) => (
                <button
                  key={region}
                  type="button"
                  onClick={() => setRegionFilter(region)}
                  className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    regionFilter === region
                      ? 'bg-[#231610] text-[#FACC15] shadow-md'
                      : 'text-[#574134] hover:text-[#1F130D]'
                  }`}
                >
                  {region}
                </button>
              ))}
            </div>

            <label className="min-h-[40px] inline-flex items-center gap-2 text-xs font-medium text-[#1F130D] cursor-pointer select-none px-2">
              <input
                type="checkbox"
                checked={eligibleOnly}
                onChange={(e) => setEligibleOnly(e.target.checked)}
                className="rounded accent-[#231610]"
              />
              <span>Eligible Now Only</span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {ALL_SECTORS.map((sector) => (
            <button
              key={sector}
              type="button"
              onClick={() => setSectorFilter(sector)}
              className={`min-h-[38px] px-3.5 py-2 text-xs font-semibold rounded-xl transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                sectorFilter === sector
                  ? 'bg-[#FACC15] text-[#1F130D] shadow-[0_6px_16px_-6px_rgba(234,179,8,0.5)]'
                  : 'glass-subsurface text-[#574134] hover:text-[#1F130D] hover:bg-white'
              }`}
            >
              {sector}
            </button>
          ))}
        </div>
      </section>

      {/* Split-Pane Directory + Sticky Frosted Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 glass-panel rounded-2xl overflow-hidden p-4 sm:p-5 space-y-3">
          <div className="px-1 flex items-center justify-between text-xs text-[#574134]">
            <span>
              Showing <strong className="text-[#1F130D] tabular-nums">{filteredJobs.length}</strong> manual &amp; skilled vacancies
            </span>
            <span>Select a role to check eligibility</span>
          </div>

          {filteredJobs.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-semibold text-[#1F130D]">
                No jobs match your current filters
              </p>
              <button
                type="button"
                onClick={() => {
                  setRegionFilter('All Regions');
                  setSectorFilter('All Sectors');
                  setEligibleOnly(false);
                  setSearchQuery('');
                }}
                className="mt-4 min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="space-y-2 max-h-[760px] overflow-y-auto pr-1">
              {filteredJobs.map(({ job, eligibility, alreadyApplied }) => {
                const isSelected = selectedItem?.job.id === job.id;
                return (
                  <motion.button
                    key={job.id}
                    whileHover={{ x: 2 }}
                    transition={{ duration: 0.14 }}
                    type="button"
                    onClick={() => {
                      setSelectedJobId(job.id);
                      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                        window.requestAnimationFrame(() => {
                          inspectorRef.current?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'start',
                          });
                        });
                      }
                    }}
                    className={`w-full text-left px-4 py-3.5 rounded-xl transition-all duration-150 cursor-pointer block ${
                      isSelected
                        ? 'glass-amber shadow-[0_12px_26px_-10px_rgba(217,119,6,0.3)]'
                        : 'bg-white/60 hover:bg-white/95 shadow-[0_4px_14px_-8px_rgba(35,22,16,0.08)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#1F130D] truncate">
                          {job.title}
                        </p>
                        <p className="text-xs text-[#574134] mt-0.5 truncate">
                          {job.employer} · {job.city}, {job.country} · {job.sector}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-xs font-semibold text-[#1F130D] tabular-nums whitespace-nowrap">
                          {job.salaryLabel}
                        </p>
                        <p
                          className={`text-[11px] font-semibold mt-0.5 whitespace-nowrap tabular-nums ${
                            alreadyApplied
                              ? 'text-emerald-700'
                              : eligibility.eligibleNow
                                ? 'text-emerald-700'
                                : 'text-[#92400E]'
                          }`}
                        >
                          {alreadyApplied
                            ? 'In Progress'
                            : eligibility.eligibleNow
                              ? '100% Eligible'
                              : `${eligibility.scorePercent}% Match`}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#785E4F]">
                      <span>{job.sponsorshipType}</span>
                      <span aria-hidden="true">·</span>
                      <span>Processing: {job.processingWindow}</span>
                      {job.housingIncluded && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Housing Included</span>
                        </>
                      )}
                      {job.flightCovered && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Flight Paid by Employer</span>
                        </>
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}
        </section>

        <aside
          ref={inspectorRef}
          className="lg:col-span-5 lg:sticky lg:top-20 glass-panel rounded-2xl overflow-hidden"
        >
          {selectedItem ? (
            <div>
              <div className="glass-espresso text-white p-6">
                <p className="text-xs font-semibold text-[#FACC15]">
                  {selectedItem.job.sector} · {selectedItem.job.country}
                </p>
                <h2 className="font-display text-xl font-bold text-white mt-1">
                  {selectedItem.job.title}
                </h2>
                <p className="text-xs text-[#E7D8C5] mt-1">
                  {selectedItem.job.employer} · {selectedItem.job.city}, {selectedItem.job.country}
                </p>
              </div>
              <div className="p-6 space-y-5">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="glass-subsurface rounded-xl p-3">
                    <span className="text-[#785E4F] block">Monthly Salary</span>
                    <span className="font-mono font-semibold text-[#1F130D] tabular-nums mt-0.5 block">
                      {selectedItem.job.salaryLabel}
                    </span>
                  </div>
                  <div className="glass-subsurface rounded-xl p-3">
                    <span className="text-[#785E4F] block">Processing Time</span>
                    <span className="font-semibold text-[#1F130D] mt-0.5 block">
                      {selectedItem.job.processingWindow}
                    </span>
                  </div>
                  <div className="glass-subsurface rounded-xl p-3">
                    <span className="text-[#785E4F] block">Sponsorship</span>
                    <span className="font-medium text-[#1F130D] mt-0.5 block">
                      {selectedItem.job.sponsorshipType}
                    </span>
                  </div>
                  <div className="glass-amber rounded-xl p-3">
                    <span className="text-[#78350F] block">Step 1 Form Fee</span>
                    <span className="font-mono font-bold text-[#1F130D] tabular-nums mt-0.5 block">
                      {selectedItem.job.region === 'Europe'
                        ? 'KSh 4,200'
                        : 'KSh 4,500'}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-[#1F130D] mb-1.5">
                    Role Duties &amp; Relocation Support
                  </h3>
                  <p className="text-xs text-[#574134] leading-relaxed">
                    {selectedItem.job.dutiesSummary}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#3B2316]">
                    <span className="inline-flex items-center gap-1.5">
                      <Home className="w-3.5 h-3.5 text-[#92400E]" />
                      {selectedItem.job.housingIncluded ? 'Employer Housing Provided' : 'Housing Assistance'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Plane className="w-3.5 h-3.5 text-[#92400E]" />
                      {selectedItem.job.flightCovered ? 'Flight Ticket Covered' : 'Step-by-Step Flight Support'}
                    </span>
                  </div>
                </div>

                <div className="glass-subsurface rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#1F130D] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      <span>Quick Eligibility Check</span>
                    </span>
                    <span className="font-mono text-xs font-bold text-[#92400E] tabular-nums">
                      {selectedItem.eligibility.scorePercent}% Match
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {selectedItem.eligibility.passedChecks.slice(0, 3).map((chk) => (
                      <div key={chk} className="flex items-start gap-2 text-xs text-[#3B2316]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                        <span>{chk}</span>
                      </div>
                    ))}
                    {selectedItem.eligibility.missingChecks.slice(0, 2).map((chk) => (
                      <div key={chk} className="flex items-start gap-2 text-xs text-[#574134]">
                        <AlertCircle className="w-3.5 h-3.5 text-[#B45309] shrink-0 mt-0.5" />
                        <span>{chk} (handled in Steps 1 &amp; 2)</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-1">
                  {selectedItem.alreadyApplied ? (
                    <button
                      type="button"
                      onClick={() => onNavigate('dashboard')}
                      className="w-full min-h-[44px] py-2.5 px-4 text-sm font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-md transition-colors duration-150 cursor-pointer"
                    >
                      Open Guided Steps for This Role
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submittingId === selectedItem.job.id}
                      onClick={() => handleStart(selectedItem.job)}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 rounded-xl shadow-[0_12px_26px_-8px_rgba(234,179,8,0.55)] transition-all duration-150 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      <span>
                        {submittingId === selectedItem.job.id
                          ? 'Opening Application...'
                          : 'Select Job & Start Step 1'}
                      </span>
                    </button>
                  )}
                  <p className="text-[11px] text-[#785E4F] mt-2.5 text-center">
                    Opens your guided 5-step tracker. Pay the Step 1 fee to unlock the Application Form and receive full step-by-step support.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6">
              <p className="text-xs text-[#574134]">Select a job listing to inspect eligibility.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
