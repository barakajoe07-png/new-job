import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Camera,
  CheckCircle2,
  CreditCard,
  FileText,
  Mic,
  Plus,
  Receipt,
  ShieldAlert,
} from 'lucide-react';
import { motion } from 'motion/react';
import { KENYAN_TESTIMONIALS } from '../data/testimonials';
import { buildFeeStatement } from '../lib/feeStatement';
import { formatKes, toKenyanShillings } from '../lib/validation';
import type {
  DocumentStatus,
  FeeItem,
  FlightBooking,
  FlightStatus,
  JobApplication,
  JobListing,
  UserProfile,
  VaultDocument,
} from '../types/portal';
import { FeeStatementModal } from './FeeStatementModal';
import { GlassReveal } from './GlassMotion';
import { GuidedApplicationSteps } from './GuidedApplicationSteps';
import type { PaymentRequest } from './PaymentModal';
import { useToast } from './ToastProvider';
import type { NavSection } from './WorkspaceLayout';

interface DashboardViewProps {
  uid: string;
  liveJobs: JobListing[];
  profile: UserProfile | null;
  documents: VaultDocument[];
  applications: JobApplication[];
  fees: FeeItem[];
  flights: FlightBooking[];
  selectedAppId: string | null;
  onSelectAppId: (appId: string) => void;
  onRequestPayment?: (req: PaymentRequest) => void;
  onStartJob: (job: JobListing) => Promise<void>;
  onPayStepFee: (app: JobApplication, fee: FeeItem, paymentRef: string) => Promise<void>;
  onPayPassportFee: (paymentRef?: string) => Promise<void>;
  onSaveProfileAndCompleteStep1: (updates: Partial<UserProfile>) => Promise<void>;
  onUploadDoc: (
    docId: string,
    payload: {
      title: string;
      referenceNumber: string;
      issueDate: string;
      expiryDate: string;
      fileName: string;
      fileSizeLabel: string;
      backFileName?: string;
      backFileSizeLabel?: string;
      imageDimensions?: string;
      imageFingerprint?: string;
      status?: DocumentStatus;
    },
  ) => Promise<void>;
  onCompleteStep: (app: JobApplication, stepNumber: number, note: string) => Promise<void>;
  onSaveFlightAndCompleteStep5: (
    flightId: string,
    payload: {
      airline: string;
      flightNumber: string;
      originAirport: string;
      destinationAirport: string;
      departureDate: string;
      arrivalDate: string;
      bookingRef: string;
      status: FlightStatus;
      baggageAllowance: string;
      transitCity: string;
      terminalNotes: string;
    },
  ) => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  uid,
  liveJobs,
  profile,
  documents,
  applications,
  fees,
  flights,
  selectedAppId,
  onSelectAppId,
  onRequestPayment,
  onStartJob,
  onPayStepFee,
  onPayPassportFee,
  onSaveProfileAndCompleteStep1,
  onUploadDoc,
  onCompleteStep,
  onSaveFlightAndCompleteStep5,
  onNavigate,
}) => {
  const { notify } = useToast();
  const [payingPassportFee, setPayingPassportFee] = useState(false);
  const [startingJobId, setStartingJobId] = useState<string | null>(null);
  const [payingFeeId, setPayingFeeId] = useState<string | null>(null);
  const [statementOpen, setStatementOpen] = useState(false);

  const handlePayPassportFeeClick = async () => {
    const confirmPassportPay = async (refCode: string) => {
      setPayingPassportFee(true);
      try {
        await onPayPassportFee(refCode);
        notify(
          'success',
          'Passport Fee Paid',
          `Receipt ${refCode} recorded for KSh 12,500 eCitizen processing.`,
        );
      } catch (err) {
        notify(
          'error',
          'Payment failed',
          err instanceof Error ? err.message : 'Unable to process passport fee.',
        );
        throw err;
      } finally {
        setPayingPassportFee(false);
      }
    };

    if (onRequestPayment) {
      onRequestPayment({
        title: 'eCitizen Passport Processing Fee',
        subtitle: 'One-time passport filing for relocation case',
        amount: 12500,
        currency: 'KES',
        onConfirm: confirmPassportPay,
      });
      return;
    }

    const fallbackRef = `MPESA-PASS-${Math.floor(10000 + Math.random() * 90000)}`;
    await confirmPassportPay(fallbackRef);
  };

  const handleStartJobClick = async (job: JobListing) => {
    setStartingJobId(job.id);
    try {
      await onStartJob(job);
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
      setStartingJobId(null);
    }
  };

  const activeApp =
    applications.find((a) => a.id === selectedAppId) || applications[0] || null;

  const featuredJobs = liveJobs.slice(0, 6);

  const nationalIdDoc = documents.find((d) => d.docType === 'National ID');
  const needsNationalIdPhotos =
    !nationalIdDoc ||
    nationalIdDoc.status === 'Missing' ||
    !nationalIdDoc.fileName ||
    !nationalIdDoc.backFileName;
  const needsPassportFee =
    Boolean(profile && profile.hasPassport === false && profile.passportFeeStatus !== 'Paid');
  const passportActivePaid =
    Boolean(profile && profile.hasPassport === false && profile.passportFeeStatus === 'Paid');
  const needsLanguageVoice = !profile?.voiceRecordedAt || !profile?.fluencyScore;

  const renderPreScreeningStrip = () => {
    const hasPending = needsNationalIdPhotos || needsPassportFee || needsLanguageVoice;
    if (!hasPending && !passportActivePaid) return null;

    return (
      <GlassReveal delay={0.04}>
        <section className="glass-panel rounded-2xl overflow-hidden p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center justify-between gap-4">
            <p className="font-display text-sm font-bold text-[#1F130D]">
              Pre-Screening Verification Checklist
            </p>
            <span className="font-mono text-xs font-semibold text-[#92400E] tabular-nums">
              {[needsNationalIdPhotos, needsPassportFee, needsLanguageVoice].filter(Boolean).length} item(s) remaining
            </span>
          </div>

          <div className="space-y-2.5">
            {needsNationalIdPhotos && (
              <div className="glass-subsurface rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-semibold text-[#1F130D]">
                      National ID Front &amp; Back Photos Required
                    </p>
                    <p className="text-[#574134] mt-0.5">
                      Upload clear Front and Back National ID photos in Step 1 below or in your Document Vault to block fraudsters.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('profile_vault')}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>Upload ID Photos</span>
                </button>
              </div>
            )}

            {needsPassportFee && (
              <div className="glass-amber rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-4 h-4 text-[#92400E] shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-semibold text-[#1F130D]">
                      Passport Processing Fee Due:{' '}
                      <span className="font-mono tabular-nums">KSh 12,500</span>
                    </p>
                    <p className="text-[#3B2316] mt-0.5">
                      You indicated no valid passport yet. Pay the one-time eCitizen processing fee so our team can file alongside your job process.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={payingPassportFee}
                  onClick={() => void handlePayPassportFeeClick()}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 rounded-xl shadow-[0_8px_20px_-6px_rgba(234,179,8,0.5)] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>
                    {payingPassportFee ? 'Confirming...' : 'Pay KSh 12,500'}
                  </span>
                </button>
              </div>
            )}

            {passportActivePaid && (
              <div className="rounded-xl bg-emerald-950/[0.06] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-950">
                <span>
                  <strong>Passport Processing Active:</strong> Fee paid (
                  <span className="font-mono font-semibold tabular-nums">KSh 12,500</span>
                  {profile?.passportFeeRef ? ` · Ref: ${profile.passportFeeRef}` : ''}). Add your passport number once issued.
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setStatementOpen(true)}
                    className="inline-flex items-center gap-1 font-semibold text-[#1F130D] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#92400E]" />
                    <span>Export Fee PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('profile_vault')}
                    className="font-semibold text-emerald-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Update Passport #
                  </button>
                </div>
              </div>
            )}

            {needsLanguageVoice && (
              <div className="glass-subsurface rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Mic className="w-4 h-4 text-[#92400E] shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-semibold text-[#1F130D]">
                      Language Fluency &amp; Voice Explanation
                    </p>
                    <p className="text-[#574134] mt-0.5">
                      Take a short English, Swahili, French, German, or Arabic fluency quiz and record a brief voice note explaining why you need the job.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('language_test')}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Mic className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>Take Language &amp; Voice Test</span>
                </button>
              </div>
            )}
          </div>
        </section>
      </GlassReveal>
    );
  };

  if (!activeApp) {
    return (
      <>
        <div className={statementOpen ? 'space-y-6 print:hidden' : 'space-y-6'}>
          {/* Dominant Deep Espresso Welcome Card */}
          <GlassReveal>
            <section className="glass-espresso text-white rounded-2xl overflow-hidden">
              <div className="p-6 sm:p-8">
                <p className="text-xs font-semibold text-[#FACC15] mb-1.5">
                  Step-by-Step Relocation Support · Kenyan Shillings (KSh)
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white text-balance">
                  Welcome, {profile?.fullName || 'Applicant'}. Select a job to begin Step 1.
                </h2>
                <p className="text-sm text-[#E7D8C5] mt-2 max-w-2xl leading-relaxed">
                  Pick any verified overseas opening below. You unlock your Application Form with a single Step 1 payment in KSh, and our Nairobi-to-destination coordinators guide each remaining step in order.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 p-4 pt-0 text-xs">
                {[
                  { n: '01', t: 'Pay Form Fee', d: 'Unlock application form', fee: 'KSh 4,500' },
                  { n: '02', t: 'Verify Docs', d: 'Passport, ID & Birth Cert', fee: 'KSh 8,500' },
                  { n: '03', t: 'Work Permit', d: 'Contract & LMIA filing', fee: 'KSh 15,500' },
                  { n: '04', t: 'Embassy Visa', d: 'Biometrics & medicals', fee: 'KSh 24,000' },
                  { n: '05', t: 'Flight & Arrival', d: 'PNR & city registration', fee: 'From KSh 11,000' },
                ].map((s) => (
                  <div
                    key={s.n}
                    className="rounded-xl bg-white/[0.06] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-mono font-bold text-[#FACC15] tabular-nums">{s.n}</span>
                      <span className="font-mono text-[11px] font-semibold text-white tabular-nums">
                        {s.fee}
                      </span>
                    </div>
                    <p className="font-semibold text-white">{s.t}</p>
                    <p className="text-[#D4BFA8] mt-0.5">{s.d}</p>
                  </div>
                ))}
              </div>
            </section>
          </GlassReveal>

          {renderPreScreeningStrip()}

          {/* Popular Openings Frosted Glass Table */}
          <GlassReveal delay={0.08}>
            <section className="glass-panel rounded-2xl overflow-hidden p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-bold text-[#1F130D]">
                    Recommended Openings Across Sectors
                  </h3>
                  <p className="text-xs text-[#574134] mt-0.5">
                    Pick a role to launch your guided 5-step tracker, or inspect all {liveJobs.length} jobs.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('jobs')}
                  className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#92400E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>View All {liveJobs.length} Jobs</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2">
                {featuredJobs.map((job) => (
                  <motion.div
                    key={job.id}
                    whileHover={{ y: -1 }}
                    className="rounded-xl bg-white/55 hover:bg-[#FEF3C7]/75 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_6px_18px_-10px_rgba(35,22,16,0.08)] transition-colors duration-150"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1F130D]">{job.title}</p>
                      <p className="text-xs text-[#574134] mt-0.5">
                        {job.employer} · {job.city}, {job.country} · {job.sector}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <span className="font-mono text-xs font-semibold text-[#1F130D] tabular-nums">
                        {job.salaryLabel}
                      </span>
                      <button
                        type="button"
                        disabled={startingJobId === job.id}
                        onClick={() => void handleStartJobClick(job)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 rounded-xl shadow-[0_8px_18px_-6px_rgba(234,179,8,0.45)] cursor-pointer whitespace-nowrap"
                      >
                        <Briefcase className="w-3.5 h-3.5" />
                        <span>
                          {startingJobId === job.id ? 'Opening...' : 'Select & Start Step 1'}
                        </span>
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </section>
          </GlassReveal>

          {/* Kenyan Applicant Stories Strip */}
          <GlassReveal delay={0.12}>
            <section className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h3 className="font-display text-base font-bold text-[#1F130D]">
                  Recent Kenyan Placements
                </h3>
                <span className="text-xs text-[#785E4F]">
                  Eldoret · Nyeri · Kisumu · Kericho
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {KENYAN_TESTIMONIALS.map((item) => (
                  <motion.div
                    key={item.id}
                    whileHover={{ y: -2 }}
                    className={`rounded-2xl p-5 flex flex-col justify-between gap-4 ${
                      item.featured
                        ? 'glass-espresso text-white'
                        : 'glass-panel text-[#1F130D]'
                    }`}
                  >
                    <div className="space-y-2">
                      <p
                        className={`text-[11px] font-semibold ${
                          item.featured ? 'text-[#FACC15]' : 'text-[#92400E]'
                        }`}
                      >
                        {item.timeline} · {item.highlightMetric}
                      </p>
                      <p
                        className={`text-xs leading-relaxed ${
                          item.featured ? 'text-[#FEF9EC]' : 'text-[#574134]'
                        }`}
                      >
                        “{item.quote}”
                      </p>
                    </div>
                    <div
                      className={`rounded-xl px-3 py-2 text-xs ${
                        item.featured ? 'bg-white/[0.06]' : 'bg-[#231610]/[0.035]'
                      }`}
                    >
                      <p className="font-bold">{item.fullName}</p>
                      <p className={item.featured ? 'text-[#D4BFA8]' : 'text-[#785E4F]'}>
                        {item.hometown} → {item.destination}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </section>
          </GlassReveal>
        </div>

        <FeeStatementModal
          open={statementOpen}
          onClose={() => setStatementOpen(false)}
          profile={profile}
          applications={applications}
          fees={fees}
          selectedAppId={null}
          initialScope="all"
        />
      </>
    );
  }

  const appFees = fees
    .filter((f) => f.applicationId === activeApp.id)
    .sort((a, b) => a.stepNumber - b.stepNumber);
  const totalPaid = appFees
    .filter((f) => f.status === 'Paid')
    .reduce((sum, f) => sum + toKenyanShillings(f.amount, f.currency), 0);
  const totalRemaining = appFees
    .filter((f) => f.status === 'Pending')
    .reduce((sum, f) => sum + toKenyanShillings(f.amount, f.currency), 0);
  const completedStepsCount = activeApp.visaSteps.filter(
    (s) => s.status === 'Completed',
  ).length;
  const activeFlight =
    flights.find((f) => f.applicationId === activeApp.id) || null;
  const currentCaseStatement = buildFeeStatement({
    profile,
    applications,
    fees,
    selectedAppId: activeApp.id,
    scope: 'current',
  });

  const handleLedgerPayFee = (fee: FeeItem) => {
    const confirmPayment = async (refCode: string) => {
      setPayingFeeId(fee.id);
      try {
        await onPayStepFee(activeApp, fee, refCode);
        notify(
          'success',
          `Step ${fee.stepNumber} Unlocked`,
          `Receipt ${refCode} confirmed (${formatKes(fee.amount, fee.currency)}).`,
        );
      } catch (err) {
        notify(
          'error',
          'Payment failed',
          err instanceof Error ? err.message : 'Unable to record milestone payment.',
        );
        throw err;
      } finally {
        setPayingFeeId(null);
      }
    };

    if (onRequestPayment) {
      onRequestPayment({
        title: fee.stepLabel,
        subtitle: `${fee.feeLabel} · ${activeApp.jobTitle}`,
        amount: fee.amount,
        currency: fee.currency,
        onConfirm: confirmPayment,
      });
      return;
    }

    const fallbackRef = `MPESA-${fee.stepNumber}-${Math.floor(10000 + Math.random() * 90000)}`;
    void confirmPayment(fallbackRef);
  };

  return (
    <>
      <div className={statementOpen ? 'space-y-6 print:hidden' : 'space-y-6'}>
        {/* Dominant Visual Anchor: Deep Espresso Glass Active Application Card */}
        <GlassReveal>
          <section className="glass-espresso text-white rounded-2xl overflow-hidden">
            <div className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#E7D8C5] mb-1.5">
                  <span className="font-semibold text-[#FACC15]">Active Application</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-white">
                    {activeApp.caseNumber}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeApp.stage}</span>
                </div>
                <h2 className="font-display text-2xl font-bold text-white">
                  {activeApp.jobTitle} — {activeApp.city}, {activeApp.country}
                </h2>
                <p className="text-xs text-[#E7D8C5] mt-1">
                  {activeApp.employer} · {activeApp.salaryLabel} · Next:{' '}
                  {(activeApp.nextActionLabel || '').replace(/^Next:\s*/i, '')}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                {applications.length > 1 && (
                  <select
                    value={activeApp.id}
                    onChange={(e) => onSelectAppId(e.target.value)}
                    aria-label="Select active application"
                    className="min-h-[40px] px-3 py-2 text-xs font-medium text-white bg-white/[0.09] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
                  >
                    {applications.map((a) => (
                      <option key={a.id} value={a.id} className="text-[#1F130D]">
                        {a.jobTitle} ({a.country})
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate('jobs')}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-white/[0.1] hover:bg-white/[0.18] rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>Start Another Role</span>
                </button>

                <div className="min-w-[190px]">
                  <div className="flex items-baseline justify-between mb-1.5">
                    <span className="text-xs font-medium text-[#E7D8C5] tabular-nums">
                      Step {Math.min(5, completedStepsCount + 1)} of {activeApp.visaSteps.length}
                    </span>
                    <span className="font-mono text-lg font-bold text-[#FACC15] tabular-nums">
                      {activeApp.progressPercent}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${activeApp.progressPercent}%` }}
                      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                      className="h-full bg-[#FACC15] rounded-full"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Subsurface 3-Column KSh & Milestone Row (Zero Borders) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-4 pt-0 text-xs">
              <div className="rounded-xl bg-white/[0.06] px-5 py-3.5">
                <span className="text-[#D4BFA8] block">Milestones Completed</span>
                <span className="font-mono text-base font-bold text-white tabular-nums mt-0.5 block">
                  {completedStepsCount} / {activeApp.visaSteps.length} Steps
                </span>
              </div>
              <div className="rounded-xl bg-[#FACC15] text-[#1F130D] px-5 py-3.5 shadow-[0_10px_24px_-8px_rgba(250,204,21,0.45)]">
                <span className="text-[#574134] font-semibold block">Step Fees Paid So Far</span>
                <span className="font-mono text-base font-bold text-[#1F130D] tabular-nums mt-0.5 block">
                  {formatKes(totalPaid)}
                </span>
              </div>
              <div className="rounded-xl bg-white/[0.06] px-5 py-3.5">
                <span className="text-[#D4BFA8] block">Remaining Step Fees</span>
                <span className="font-mono text-base font-bold text-white tabular-nums mt-0.5 block">
                  {formatKes(totalRemaining)}
                </span>
              </div>
            </div>
          </section>
        </GlassReveal>

        {renderPreScreeningStrip()}

        {/* Main 5-Step Assisted Workflow */}
        <GlassReveal delay={0.06}>
          <GuidedApplicationSteps
            uid={uid}
            app={activeApp}
            profile={profile}
            documents={documents}
            fees={fees}
            flight={activeFlight}
            onRequestPayment={onRequestPayment}
            onPayStepFee={(fee, refCode) => onPayStepFee(activeApp, fee, refCode)}
            onPayPassportFee={onPayPassportFee}
            onSaveProfileAndCompleteStep1={onSaveProfileAndCompleteStep1}
            onUploadDoc={onUploadDoc}
            onCompleteStep={(stepNum, note) => onCompleteStep(activeApp, stepNum, note)}
            onSaveFlightAndCompleteStep5={onSaveFlightAndCompleteStep5}
          />
        </GlassReveal>

        {/* Itemized KSh Milestone Fee Ledger */}
        <GlassReveal delay={0.09}>
          <section className="glass-panel rounded-2xl overflow-hidden p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold text-[#1F130D] flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#92400E]" />
                <span>Milestone Fee Ledger ({activeApp.caseNumber})</span>
              </h3>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-xs font-semibold text-[#574134] tabular-nums">
                  Total Paid: {formatKes(totalPaid)}
                </span>
                <button
                  type="button"
                  onClick={() => setStatementOpen(true)}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-[0_8px_18px_-6px_rgba(35,22,16,0.35)] cursor-pointer whitespace-nowrap shrink-0 transition-all"
                >
                  <FileText className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>Export PDF Summary</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl bg-white/50">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#231610] text-white">
                    <th className="py-3 px-4 font-semibold first:rounded-tl-xl">Step</th>
                    <th className="py-3 px-4 font-semibold">Fee Item</th>
                    <th className="py-3 px-4 font-semibold text-right">Amount</th>
                    <th className="py-3 px-4 font-semibold">Status / Receipt</th>
                    <th className="py-3 px-4 font-semibold text-right last:rounded-tr-xl">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {appFees.map((fee) => {
                    const isPaid = fee.status === 'Paid' || fee.status === 'Waived';
                    const prevStep = activeApp.visaSteps.find(
                      (s) => s.stepNumber === fee.stepNumber - 1,
                    );
                    const prevCompleted =
                      fee.stepNumber === 1 || prevStep?.status === 'Completed';

                    return (
                      <tr
                        key={fee.id}
                        className="odd:bg-[#231610]/[0.025] hover:bg-[#FACC15]/[0.14] transition-colors"
                      >
                        <td className="py-3.5 px-4 font-mono font-semibold text-[#1F130D] tabular-nums whitespace-nowrap">
                          0{fee.stepNumber}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-[#1F130D]">{fee.feeLabel}</p>
                          <p className="text-[11px] text-[#785E4F]">{fee.category}</p>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-semibold text-[#1F130D] text-right tabular-nums whitespace-nowrap">
                          {formatKes(fee.amount, fee.currency)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {isPaid ? (
                            <span className="font-mono text-[11px] font-semibold text-emerald-700">
                              Paid · {fee.paymentReference || fee.paidDate}
                            </span>
                          ) : prevCompleted ? (
                            <span className="text-[11px] font-semibold text-[#92400E]">
                              Due Now
                            </span>
                          ) : (
                            <span className="text-[11px] text-[#8C705C]">
                              Locked until Step {fee.stepNumber - 1}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {isPaid ? (
                            <span className="text-[11px] font-medium text-[#785E4F]">
                              Cleared
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!prevCompleted || payingFeeId === fee.id}
                              onClick={() => handleLedgerPayFee(fee)}
                              className="min-h-[34px] px-3.5 py-1.5 text-[11px] font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-40 rounded-lg shadow-sm cursor-pointer"
                            >
                              {payingFeeId === fee.id ? 'Paying...' : 'Pay Fee'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </GlassReveal>

        {/* Verified Payment History & Receipts */}
        <GlassReveal delay={0.11}>
          <section className="glass-panel rounded-2xl overflow-hidden p-5 sm:p-6 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold text-[#1F130D] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <span>Payment History &amp; Verified Receipts</span>
              </h3>
              <span className="font-mono text-xs font-semibold text-[#92400E] tabular-nums">
                {currentCaseStatement.paymentHistory.length} receipt(s)
              </span>
            </div>

            {currentCaseStatement.paymentHistory.length === 0 ? (
              <div className="glass-subsurface rounded-xl px-4 py-3.5 text-xs text-[#574134]">
                No payments confirmed yet on {activeApp.caseNumber}. Confirm Step 1 checkout above to generate your first M-Pesa or card receipt.
              </div>
            ) : (
              <div className="space-y-2">
                {currentCaseStatement.paymentHistory.map((evt) => (
                  <div
                    key={evt.id}
                    className="glass-subsurface rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1F130D]">
                        {evt.description}
                      </p>
                      <p className="text-[11px] text-[#574134] mt-0.5">
                        {evt.methodLabel} · Ref:{' '}
                        <span className="font-mono font-semibold text-emerald-800">
                          {evt.paymentReference}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <span className="font-mono text-[11px] text-[#785E4F] tabular-nums">
                        {evt.date}
                      </span>
                      <span className="font-mono font-bold text-[#1F130D] tabular-nums">
                        {evt.amountFormatted}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </GlassReveal>

        {/* Recent Case Updates */}
        <GlassReveal delay={0.13}>
          <section className="glass-panel rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="font-display text-base font-bold text-[#1F130D] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#92400E]" />
                <span>Latest Updates on This Application</span>
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('submissions')}
                className="text-xs font-semibold text-[#92400E] hover:underline cursor-pointer"
              >
                All Applications &amp; Officer Simulator
              </button>
            </div>
            <div className="space-y-2">
              {activeApp.activityLog.slice(0, 4).map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-4 px-4 py-3 rounded-xl bg-[#231610]/[0.03] text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#1F130D]">{log.title}</p>
                    <p className="text-[#574134] mt-0.5">{log.detail}</p>
                  </div>
                  <span className="font-mono text-[11px] text-[#785E4F] tabular-nums shrink-0">
                    {log.timestampIso.slice(0, 10)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </GlassReveal>
      </div>

      <FeeStatementModal
        open={statementOpen}
        onClose={() => setStatementOpen(false)}
        profile={profile}
        applications={applications}
        fees={fees}
        selectedAppId={activeApp.id}
        initialScope="current"
      />
    </>
  );
};
