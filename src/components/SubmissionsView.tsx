import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  Plane,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { APPLICATION_STAGES } from '../data/visaTemplates';
import { getDocPreviewFromLocal } from '../lib/docImageProcessor';
import type {
  ApplicationStage,
  DocumentStatus,
  FeeItem,
  JobApplication,
  UserProfile,
  VaultDocument,
} from '../types/portal';
import { FeeStatementModal } from './FeeStatementModal';
import { useToast } from './ToastProvider';
import type { NavSection } from './WorkspaceLayout';

interface SubmissionsViewProps {
  uid: string;
  profile: UserProfile | null;
  applications: JobApplication[];
  documents: VaultDocument[];
  fees: FeeItem[];
  selectedAppId: string | null;
  onSelectAppId: (id: string) => void;
  onSimulateStage: (
    app: JobApplication,
    stage: ApplicationStage,
    note: string,
  ) => Promise<void>;
  onSimulateDocReview: (
    docId: string,
    status: DocumentStatus,
    note: string,
  ) => Promise<void>;
  onDeleteApplication: (appId: string) => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

export const SubmissionsView: React.FC<SubmissionsViewProps> = ({
  uid,
  profile,
  applications,
  documents,
  fees,
  selectedAppId,
  onSelectAppId,
  onSimulateStage,
  onSimulateDocReview,
  onDeleteApplication,
  onNavigate,
}) => {
  const { notify } = useToast();
  const activeApp =
    applications.find((a) => a.id === selectedAppId) || applications[0] || null;

  const [simStage, setSimStage] = useState<ApplicationStage>(
    activeApp?.stage || 'Document Screening',
  );
  const [simNote, setSimNote] = useState('');
  const [simBusy, setSimBusy] = useState(false);
  const [confirmWithdrawId, setConfirmWithdrawId] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const [statementOpen, setStatementOpen] = useState(false);

  useEffect(() => {
    if (activeApp) {
      setSimStage(activeApp.stage);
      setConfirmWithdrawId(null);
    }
  }, [activeApp?.id, activeApp?.stage]);

  const handleStageUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeApp) return;
    setSimBusy(true);
    try {
      await onSimulateStage(activeApp, simStage, simNote);
      setSimNote('');
      notify('success', 'Stage Updated', `Case ${activeApp.caseNumber} moved to ${simStage}.`);
    } catch (err) {
      notify(
        'error',
        'Stage update failed',
        err instanceof Error ? err.message : 'Unable to update application stage.',
      );
    } finally {
      setSimBusy(false);
    }
  };

  const handleConfirmWithdraw = async (appId: string) => {
    setWithdrawing(true);
    try {
      await onDeleteApplication(appId);
      setConfirmWithdrawId(null);
      notify('info', 'Application Withdrawn', 'Application and linked milestone fees removed.');
    } catch (err) {
      notify(
        'error',
        'Withdraw failed',
        err instanceof Error ? err.message : 'Unable to withdraw application.',
      );
    } finally {
      setWithdrawing(false);
    }
  };

  if (applications.length === 0) {
    return (
      <div className="glass-panel rounded-2xl p-10 text-center">
        <h2 className="font-display text-lg font-bold text-[#1F130D]">
          No Submissions Yet
        </h2>
        <p className="text-sm text-[#574134] max-w-md mx-auto mt-1.5 mb-5">
          Once you apply to any role in the Jobs Directory, you will see real-time stage progression, officer feedback, and simulation controls here.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('jobs')}
          className="px-5 py-2.5 text-sm font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] rounded-xl shadow-md cursor-pointer"
        >
          Explore Jobs &amp; Apply
        </button>
      </div>
    );
  }

  return (
    <>
      <div
        className={
          statementOpen
            ? 'grid grid-cols-1 xl:grid-cols-12 gap-6 items-start print:hidden'
            : 'grid grid-cols-1 xl:grid-cols-12 gap-6 items-start'
        }
      >
        {/* Left 5 Cols: All Submissions List */}
        <section className="xl:col-span-5 glass-panel rounded-2xl overflow-hidden p-4 sm:p-5 space-y-3.5">
          <div className="px-1 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#1F130D]">
                All Submitted Applications
              </h2>
              <p className="text-xs text-[#574134] mt-0.5">
                Real-time status for every role submitted
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-[#92400E] tabular-nums">
              {applications.length} total
            </span>
          </div>

          <div className="space-y-2.5">
            {applications.map((app) => {
              const isSelected = activeApp?.id === app.id;
              return (
                <motion.button
                  key={app.id}
                  whileHover={{ x: 2 }}
                  transition={{ duration: 0.14 }}
                  type="button"
                  onClick={() => {
                    onSelectAppId(app.id);
                    setSimStage(app.stage);
                  }}
                  className={`w-full text-left px-4 py-3.5 rounded-xl transition-all cursor-pointer block ${
                    isSelected
                      ? 'glass-amber shadow-[0_12px_26px_-10px_rgba(217,119,6,0.28)]'
                      : 'bg-white/60 hover:bg-white/95 shadow-[0_4px_14px_-8px_rgba(35,22,16,0.08)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1F130D] truncate">
                        {app.jobTitle}
                      </p>
                      <p className="text-xs text-[#574134] mt-0.5 truncate">
                        {app.employer} · {app.city}, {app.country}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#1F130D] tabular-nums shrink-0">
                      {app.progressPercent}%
                    </span>
                  </div>

                  <div className="mt-2.5 w-full h-1.5 bg-[#231610]/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#231610] transition-all rounded-full"
                      style={{ width: `${app.progressPercent}%` }}
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-between text-xs text-[#785E4F]">
                    <span className="font-semibold text-[#3B2316]">{app.stage}</span>
                    <span className="font-mono tabular-nums">{app.caseNumber}</span>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Right 7 Cols: Active Case Detail + Agency / Employer Status Simulator */}
        {activeApp && (
          <div className="xl:col-span-7 space-y-6">
            <section className="glass-panel rounded-2xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-mono font-semibold text-[#92400E] tabular-nums">
                    {activeApp.caseNumber} · {activeApp.sector}
                  </p>
                  <h2 className="font-display text-xl font-bold text-[#1F130D] mt-1">
                    {activeApp.jobTitle}
                  </h2>
                  <p className="text-xs text-[#574134] mt-0.5">
                    {activeApp.employer} · {activeApp.city}, {activeApp.country} · {activeApp.salaryLabel}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setStatementOpen(true)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-md cursor-pointer whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#FACC15]" />
                    <span>Export Fee PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('dashboard')}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] rounded-xl shadow-md cursor-pointer whitespace-nowrap"
                  >
                    <Plane className="w-3.5 h-3.5" />
                    <span>Open Guided Steps &amp; Fees</span>
                  </button>
                  {confirmWithdrawId === activeApp.id ? (
                    <div className="inline-flex items-center gap-1.5 bg-red-50/90 rounded-xl p-1 shadow-sm">
                      <button
                        type="button"
                        disabled={withdrawing}
                        onClick={() => void handleConfirmWithdraw(activeApp.id)}
                        className="px-2.5 py-1 text-[11px] font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        {withdrawing ? 'Removing...' : 'Confirm Withdraw'}
                      </button>
                      <button
                        type="button"
                        disabled={withdrawing}
                        onClick={() => setConfirmWithdrawId(null)}
                        className="px-2.5 py-1 text-[11px] font-medium text-[#574134] hover:bg-white rounded-lg cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmWithdrawId(activeApp.id)}
                      className="min-h-[38px] p-2 text-[#785E4F] hover:text-red-700 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                      title="Withdraw submission"
                      aria-label="Withdraw submission"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* 7-Stage Pipeline Progress */}
              <div className="pt-1">
                <div className="flex items-center justify-between text-xs mb-2.5">
                  <span className="font-semibold text-[#1F130D]">
                    Current Stage: {activeApp.stage}
                  </span>
                  <span className="font-mono text-[#92400E] font-semibold tabular-nums">
                    {activeApp.progressPercent}% Complete
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5">
                  {APPLICATION_STAGES.map((stage, idx) => {
                    const currentIdx = APPLICATION_STAGES.indexOf(activeApp.stage);
                    const reached = idx <= currentIdx;
                    const isCurrent = idx === currentIdx;
                    return (
                      <div
                        key={stage}
                        className={`p-2.5 rounded-xl text-[11px] leading-tight transition-colors ${
                          isCurrent
                            ? 'glass-espresso text-white font-semibold'
                            : reached
                              ? 'glass-amber text-[#1F130D] font-semibold'
                              : 'bg-[#231610]/[0.04] text-[#785E4F]'
                        }`}
                      >
                        <span
                          className={`font-mono block mb-0.5 tabular-nums ${
                            isCurrent ? 'text-[#FACC15]' : ''
                          }`}
                        >
                          0{idx + 1}
                        </span>
                        <span>{stage}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Officer Summary & Next Action */}
              <div className="glass-subsurface rounded-xl p-4 text-xs space-y-1">
                <p className="font-semibold text-[#1F130D] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#92400E]" />
                  <span>Next Required Action</span>
                </p>
                <p className="text-[#3B2316]">{activeApp.nextActionLabel}</p>
                {activeApp.officerSummary && (
                  <p className="text-[#785E4F] pt-1">
                    Officer note: {activeApp.officerSummary}
                  </p>
                )}
              </div>

              {/* Activity Timeline */}
              <div className="pt-1">
                <h3 className="text-xs font-semibold text-[#1F130D] mb-2.5">
                  Real-Time Submission Audit Log
                </h3>
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {activeApp.activityLog.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-start justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#231610]/[0.03] text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#1F130D]">{entry.title}</p>
                        <p className="text-[#574134] mt-0.5">{entry.detail}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono text-[11px] text-[#785E4F] tabular-nums block">
                          {entry.timestampIso.slice(0, 10)}
                        </span>
                        <span className="text-[11px] text-[#574134]">{entry.actor}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Agency / Employer Real-Time Status Simulator */}
            <section className="glass-panel rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#92400E]" />
                  <h3 className="font-display text-base font-bold text-[#1F130D]">
                    Agency &amp; Employer Status Simulator
                  </h3>
                </div>
                <span className="text-xs text-[#785E4F]">
                  Test live tracking updates
                </span>
              </div>

              <p className="text-xs text-[#574134]">
                Simulate how an overseas employer or immigration officer advances your case, issues a job offer, verifies your Passport/ID/Birth Certificate, and unlocks visa &amp; flight milestones in real time.
              </p>

              {activeApp.stage === 'Arrived & Settled' ? (
                <div className="p-3.5 bg-emerald-950/[0.06] rounded-xl text-xs text-emerald-900 flex items-center gap-2 font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                  <span>This application has reached its final Arrived &amp; Settled milestone.</span>
                </div>
              ) : (
                <form onSubmit={handleStageUpdate} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#574134] mb-1">
                        Target Hiring / Relocation Stage
                      </label>
                      <select
                        value={simStage}
                        onChange={(e) => setSimStage(e.target.value as ApplicationStage)}
                        className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      >
                        {APPLICATION_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#574134] mb-1">
                        Officer / Employer Update Note
                      </label>
                      <input
                        type="text"
                        value={simNote}
                        onChange={(e) => setSimNote(e.target.value)}
                        placeholder="e.g., Signed contract issued, LMIA filed..."
                        className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={simBusy}
                    className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] disabled:opacity-60 rounded-xl shadow-md transition-colors duration-150 cursor-pointer"
                  >
                    {simBusy ? 'Updating Real-Time Status...' : 'Publish Simulated Officer Update'}
                  </button>
                </form>
              )}

              {/* Quick Document Vault Review Simulator */}
              <div className="pt-2 space-y-2.5">
                <p className="text-xs font-semibold text-[#1F130D]">
                  Simulate Document Screening Decisions
                </p>
                <div className="space-y-2">
                  {documents
                    .filter((d) =>
                      ['International Passport', 'National ID', 'Birth Certificate', 'Police Clearance'].includes(
                        d.docType,
                      ),
                    )
                    .map((docItem) => {
                      const frontThumb = getDocPreviewFromLocal(uid, docItem.id, 'front');
                      const backThumb =
                        docItem.docType === 'National ID'
                          ? getDocPreviewFromLocal(uid, docItem.id, 'back')
                          : null;
                      return (
                        <div
                          key={docItem.id}
                          className="glass-subsurface rounded-xl p-3.5 text-xs space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="font-semibold text-[#1F130D] truncate">
                                {docItem.docType}
                              </p>
                              <p className="text-[11px] text-[#574134]">
                                {docItem.status}
                                {docItem.imageDimensions ? ` · ${docItem.imageDimensions}` : ''}
                              </p>
                              {docItem.imageFingerprint && (
                                <p className="font-mono text-[10px] text-[#785E4F] truncate">
                                  {docItem.imageFingerprint}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await onSimulateDocReview(
                                      docItem.id,
                                      'Verified',
                                      'Document photo & ID details verified by screening desk.',
                                    );
                                    notify('success', 'Document Verified', `${docItem.docType} marked Verified.`);
                                  } catch (err) {
                                    notify('error', 'Review failed', err instanceof Error ? err.message : 'Unable to update document.');
                                  }
                                }}
                                className="min-h-[34px] px-3 py-1.5 text-[11px] font-semibold text-emerald-900 bg-emerald-100 hover:bg-emerald-200 rounded-lg cursor-pointer"
                              >
                                Verify
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await onSimulateDocReview(
                                      docItem.id,
                                      'Action Required',
                                      'Photo unclear or cropped—re-upload clear front/back ID image.',
                                    );
                                    notify('info', 'Document Flagged', `${docItem.docType} flagged for re-upload.`);
                                  } catch (err) {
                                    notify('error', 'Review failed', err instanceof Error ? err.message : 'Unable to flag document.');
                                  }
                                }}
                                className="min-h-[34px] px-3 py-1.5 text-[11px] font-semibold text-[#1F130D] bg-[#FDE68A] hover:bg-[#FACC15] rounded-lg cursor-pointer"
                              >
                                Flag
                              </button>
                            </div>
                          </div>

                          {(frontThumb || backThumb) && (
                            <div className="flex items-center gap-2">
                              {frontThumb && (
                                <img
                                  src={frontThumb}
                                  alt={`${docItem.docType} front`}
                                  referrerPolicy="no-referrer"
                                  className="h-14 w-24 object-cover rounded-lg shadow-sm"
                                />
                              )}
                              {backThumb && (
                                <img
                                  src={backThumb}
                                  alt={`${docItem.docType} back`}
                                  referrerPolicy="no-referrer"
                                  className="h-14 w-24 object-cover rounded-lg shadow-sm"
                                />
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            </section>
          </div>
        )}
      </div>

      <FeeStatementModal
        open={statementOpen}
        onClose={() => setStatementOpen(false)}
        profile={profile}
        applications={applications}
        fees={fees}
        selectedAppId={activeApp?.id || null}
        initialScope="current"
      />
    </>
  );
};
