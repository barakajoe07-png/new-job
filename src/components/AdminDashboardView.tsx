import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Briefcase,
  CheckCircle2,
  Copy,
  CreditCard,
  Edit3,
  Mail,
  MessageCircle,
  Mic,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { ALL_SECTORS, JOBS_CATALOG } from '../data/jobsCatalog';
import { APPLICATION_STAGES } from '../data/visaTemplates';
import { EDUCATION_LEVEL_OPTIONS, GENDER_OPTIONS } from '../lib/registration';
import { getDocPreviewFromLocal } from '../lib/docImageProcessor';
import {
  adminUpdateApplicantProfile,
  hideOrDeleteJobListing,
  loadAdminWorkspaceRecords,
  logAdminOutreachNote,
  payPassportProcessingFee,
  payStepFeeAndUnlock,
  simulateApplicationStageAdvance,
  simulateDocumentOfficerReview,
  upsertAdminJobListing,
  type AdminApplicantRecord,
} from '../lib/firestoreService';
import { formatKes, sanitizeIdSegment, toKenyanShillings } from '../lib/validation';
import { getVoiceClipFromLocal } from '../lib/voiceAudioStorage';
import type {
  ApplicationStage,
  DocumentStatus,
  FeeCurrency,
  FeeItem,
  JobApplication,
  JobListing,
  JobRegion,
  JobSector,
  TargetRegion,
  VaultDocument,
} from '../types/portal';
import { GlassReveal } from './GlassMotion';

type AdminTab = 'applicants' | 'jobs';
type AdminFilter = 'all' | 'missing_id' | 'passport_due' | 'active_cases';

interface AdminDashboardViewProps {
  liveJobs: JobListing[];
}

function normalizeWhatsAppPhone(rawPhone?: string, nationality?: string): string {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length >= 9) {
    const code = nationality?.toLowerCase().includes('uganda')
      ? '256'
      : nationality?.toLowerCase().includes('tanzania')
        ? '255'
        : nationality?.toLowerCase().includes('nigeria')
          ? '234'
          : '254';
    return `${code}${digits.slice(1)}`;
  }
  return digits;
}

const EMPTY_JOB_FORM: Omit<JobListing, 'id' | 'status'> = {
  title: '',
  employer: '',
  region: 'Canada',
  country: 'Canada',
  city: '',
  sector: 'Hospitality & Hotel',
  salaryMin: 3500,
  salaryMax: 4400,
  currency: 'CAD',
  salaryLabel: '$3,500 – $4,400 CAD/mo',
  sponsorshipType: 'LMIA Employer Work Permit',
  processingWindow: '4–6 weeks',
  minExperienceYears: 1,
  languageRequirement: 'Conversational English',
  housingIncluded: true,
  flightCovered: false,
  requiredDocs: ['International Passport', 'National ID', 'Birth Certificate'],
  dutiesSummary: '',
  openingsCount: 10,
};

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({ liveJobs }) => {
  const [adminTab, setAdminTab] = useState<AdminTab>('applicants');

  // Applicants state
  const [records, setRecords] = useState<AdminApplicantRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<AdminFilter>('all');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);

  // Direct Applicant Edit Form state
  const [editingApplicant, setEditingApplicant] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editNationality, setEditNationality] = useState('Kenya');
  const [editLocality, setEditLocality] = useState('');
  const [editGender, setEditGender] = useState('');
  const [editEducation, setEditEducation] = useState('');
  const [editRegion, setEditRegion] = useState<TargetRegion>('Canada');
  const [editSector, setEditSector] = useState('Hospitality & Hotel');
  const [editExp, setEditExp] = useState(2);
  const [editIdNum, setEditIdNum] = useState('');
  const [editHasPassport, setEditHasPassport] = useState(true);
  const [editPassportNum, setEditPassportNum] = useState('');
  const [editPassportExp, setEditPassportExp] = useState('');
  const [editLanguages, setEditLanguages] = useState('');

  // WhatsApp & Quick Outreach state
  const [whatsappMsg, setWhatsappMsg] = useState('');
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  // Jobs Management state
  const [jobSearch, setJobSearch] = useState('');
  const [showJobForm, setShowJobForm] = useState(false);
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [jobForm, setJobForm] = useState<Omit<JobListing, 'id' | 'status'>>(EMPTY_JOB_FORM);
  const [jobBusy, setJobBusy] = useState<string | null>(null);
  const [confirmDeleteJobId, setConfirmDeleteJobId] = useState<string | null>(null);

  const builtInJobIds = useMemo(
    () => new Set(JOBS_CATALOG.map((j) => j.id)),
    [],
  );

  const fetchRecords = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await loadAdminWorkspaceRecords();
      setRecords(data);
      setSelectedUid((prev) =>
        prev && data.some((r) => r.uid === prev) ? prev : data[0]?.uid || null,
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchRecords(false);
  }, [fetchRecords]);

  const kpis = useMemo(() => {
    let totalCases = 0;
    let totalCollectedKes = 0;
    let pendingIdChecks = 0;

    records.forEach((rec) => {
      totalCases += rec.applications.length;
      if (rec.profile.passportFeeStatus === 'Paid') {
        totalCollectedKes += rec.profile.passportFeeAmount || 12500;
      }
      rec.fees
        .filter((f) => f.status === 'Paid')
        .forEach((f) => {
          totalCollectedKes += toKenyanShillings(f.amount, f.currency);
        });
      const idDoc = rec.documents.find((d) => d.docType === 'National ID');
      if (
        !idDoc ||
        idDoc.status === 'Missing' ||
        !idDoc.fileName ||
        !idDoc.backFileName
      ) {
        pendingIdChecks += 1;
      }
    });

    return {
      totalApplicants: records.length,
      totalCases,
      totalCollectedKes,
      pendingIdChecks,
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return records.filter((rec) => {
      const idDoc = rec.documents.find((d) => d.docType === 'National ID');
      const missingId =
        !idDoc ||
        idDoc.status === 'Missing' ||
        !idDoc.fileName ||
        !idDoc.backFileName;
      const passportDue =
        rec.profile.hasPassport === false && rec.profile.passportFeeStatus !== 'Paid';

      if (filter === 'missing_id' && !missingId) return false;
      if (filter === 'passport_due' && !passportDue) return false;
      if (filter === 'active_cases' && rec.applications.length === 0) return false;

      if (!q) return true;
      const appText = rec.applications
        .map((a) => `${a.jobTitle} ${a.caseNumber} ${a.country}`)
        .join(' ')
        .toLowerCase();
      return (
        rec.profile.fullName.toLowerCase().includes(q) ||
        rec.profile.email.toLowerCase().includes(q) ||
        (rec.profile.phone || '').toLowerCase().includes(q) ||
        (rec.profile.nationalIdNumber || '').toLowerCase().includes(q) ||
        appText.includes(q)
      );
    });
  }, [records, filter, searchTerm]);

  const selectedRecord =
    records.find((r) => r.uid === selectedUid) || filteredRecords[0] || null;

  const activeApp: JobApplication | null =
    selectedRecord?.applications.find((a) => a.id === selectedAppId) ||
    selectedRecord?.applications[0] ||
    null;

  const pendingStepFee: FeeItem | null = useMemo(() => {
    if (!selectedRecord || !activeApp) return null;
    return (
      selectedRecord.fees.find(
        (f) => f.applicationId === activeApp.id && f.status === 'Pending',
      ) || null
    );
  }, [selectedRecord, activeApp]);

  const openEditApplicantPanel = (rec: AdminApplicantRecord) => {
    setEditName(rec.profile.fullName || '');
    setEditPhone(rec.profile.phone || '');
    setEditNationality(rec.profile.nationality || 'Kenya');
    setEditLocality(rec.profile.locality || '');
    setEditGender(rec.profile.gender || '');
    setEditEducation(rec.profile.educationLevel || '');
    setEditRegion(rec.profile.targetRegion || 'Canada');
    setEditSector(rec.profile.primarySector || 'Hospitality & Hotel');
    setEditExp(rec.profile.experienceYears ?? 2);
    setEditIdNum(rec.profile.nationalIdNumber || '');
    setEditHasPassport(rec.profile.hasPassport ?? Boolean(rec.profile.passportNumber));
    setEditPassportNum(rec.profile.passportNumber || '');
    setEditPassportExp(rec.profile.passportExpiry || '');
    setEditLanguages(rec.profile.languages || 'English (Fluent)');
    setEditingApplicant(true);
  };

  const handleSaveApplicantDirectEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord) return;
    setActionBusy('save_profile');
    setFeedbackBanner(null);
    try {
      await adminUpdateApplicantProfile(selectedRecord.uid, {
        fullName: editName,
        phone: editPhone,
        nationality: editNationality,
        locality: editLocality,
        gender: editGender,
        educationLevel: editEducation,
        targetRegion: editRegion,
        primarySector: editSector,
        experienceYears: Number(editExp),
        nationalIdNumber: editIdNum,
        hasPassport: editHasPassport,
        passportNumber: editHasPassport ? editPassportNum : '',
        passportExpiry: editHasPassport ? editPassportExp : '',
        languages: editLanguages,
      });
      setEditingApplicant(false);
      setFeedbackBanner(`Updated profile info for ${editName}.`);
      await fetchRecords(true);
    } finally {
      setActionBusy(null);
    }
  };

  const buildTemplateMessage = useCallback(
    (
      kind: 'missing_id' | 'step_fee' | 'passport_fee' | 'stage_update' | 'voice_retake',
      rec: AdminApplicantRecord,
    ) => {
      const firstName = rec.profile.fullName?.split(' ')[0] || 'Applicant';
      const primaryApp = rec.applications[0];
      const nextPendingFee = primaryApp
        ? rec.fees.find(
            (f) => f.applicationId === primaryApp.id && f.status === 'Pending',
          )
        : null;

      if (kind === 'missing_id') {
        return `Hello ${firstName}, this is DiasporaPath Nairobi Verification Desk. To avoid fraud and approve your profile, please upload clear Front and Back photos of your National ID Card in your portal today.`;
      }
      if (kind === 'passport_fee') {
        return `Hello ${firstName}, your DiasporaPath profile is marked as awaiting a passport. Please pay the KSh 12,500 eCitizen passport processing fee in your portal so our team can submit your passport filing immediately.`;
      }
      if (kind === 'voice_retake') {
        return `Hello ${firstName}, please complete or re-record your short Language Fluency & Voice Motivation audio on DiasporaPath explaining why you need the overseas job.`;
      }
      if (kind === 'step_fee') {
        const feeText = nextPendingFee
          ? `${formatKes(nextPendingFee.amount, nextPendingFee.currency)} (${nextPendingFee.feeLabel})`
          : 'your next milestone step fee';
        return `Hello ${firstName}, your guided application${primaryApp ? ` for ${primaryApp.jobTitle} (${primaryApp.caseNumber})` : ''} is ready for ${feeText}. Pay via M-Pesa/Card in your DiasporaPath dashboard to unlock the next step.`;
      }
      return `Hello ${firstName}, update from DiasporaPath: your application${primaryApp ? ` for ${primaryApp.jobTitle} (${primaryApp.caseNumber}) is currently at "${primaryApp.stage}" (${primaryApp.progressPercent}% complete)` : ' is active'}. Check your portal for next instructions.`;
    },
    [],
  );

  useEffect(() => {
    if (selectedRecord) {
      setEditingApplicant(false);
      const idDoc = selectedRecord.documents.find((d) => d.docType === 'National ID');
      const needsId =
        !idDoc || idDoc.status === 'Missing' || !idDoc.fileName || !idDoc.backFileName;
      const defaultKind = needsId
        ? 'missing_id'
        : selectedRecord.profile.hasPassport === false &&
            selectedRecord.profile.passportFeeStatus !== 'Paid'
          ? 'passport_fee'
          : 'step_fee';
      setWhatsappMsg(buildTemplateMessage(defaultKind, selectedRecord));
    }
  }, [selectedRecord, buildTemplateMessage]);

  const handleCopyMessage = async () => {
    if (!whatsappMsg.trim()) return;
    try {
      await navigator.clipboard.writeText(whatsappMsg);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 1800);
    } catch {
      setFeedbackBanner('Copy failed — select and copy text from the box manually.');
    }
  };

  const handleLogOutreach = async (channel: 'WhatsApp' | 'Phone Call' | 'Email') => {
    if (!selectedRecord || !activeApp) return;
    setActionBusy(`log_${channel}`);
    setFeedbackBanner(null);
    try {
      await logAdminOutreachNote(
        selectedRecord.uid,
        activeApp,
        channel,
        whatsappMsg.trim() || `${channel} follow-up completed by Admin Desk.`,
      );
      setFeedbackBanner(`Logged ${channel} outreach to ${activeApp.caseNumber}.`);
      await fetchRecords(true);
    } finally {
      setActionBusy(null);
    }
  };

  const handleQuickDocDecision = async (
    docItem: VaultDocument,
    status: DocumentStatus,
    note: string,
  ) => {
    if (!selectedRecord) return;
    setActionBusy(`doc_${docItem.id}`);
    setFeedbackBanner(null);
    try {
      await simulateDocumentOfficerReview(selectedRecord.uid, docItem.id, status, note);
      setFeedbackBanner(`${docItem.title} marked as ${status}.`);
      await fetchRecords(true);
    } finally {
      setActionBusy(null);
    }
  };

  const handleQuickVoiceReview = async (
    voiceStatus: 'Approved' | 'Retake Requested',
  ) => {
    if (!selectedRecord) return;
    setActionBusy(`voice_${voiceStatus}`);
    setFeedbackBanner(null);
    try {
      await adminUpdateApplicantProfile(selectedRecord.uid, {
        voiceReviewStatus: voiceStatus,
      });
      setFeedbackBanner(`Voice & language fluency marked as ${voiceStatus}.`);
      await fetchRecords(true);
    } finally {
      setActionBusy(null);
    }
  };

  const handleQuickStageAdvance = async (targetStage: ApplicationStage) => {
    if (!selectedRecord || !activeApp) return;
    setActionBusy('advance_stage');
    setFeedbackBanner(null);
    try {
      await simulateApplicationStageAdvance(
        selectedRecord.uid,
        activeApp,
        targetStage,
        `Admin Desk advanced case to ${targetStage}.`,
      );
      setFeedbackBanner(`Case ${activeApp.caseNumber} moved to ${targetStage}.`);
      await fetchRecords(true);
    } finally {
      setActionBusy(null);
    }
  };

  const handleQuickMarkStepFeePaid = async (fee: FeeItem) => {
    if (!selectedRecord || !activeApp) return;
    setActionBusy(`fee_${fee.id}`);
    setFeedbackBanner(null);
    try {
      const refCode = `ADM-${fee.stepNumber}-${Math.floor(10000 + Math.random() * 90000)}`;
      await payStepFeeAndUnlock(selectedRecord.uid, activeApp, fee, refCode);
      setFeedbackBanner(`Step ${fee.stepNumber} fee marked Paid (${refCode}).`);
      await fetchRecords(true);
    } finally {
      setActionBusy(null);
    }
  };

  const handleQuickMarkPassportPaid = async () => {
    if (!selectedRecord) return;
    setActionBusy('passport_fee');
    setFeedbackBanner(null);
    try {
      const refCode = `ADM-PASS-${Math.floor(10000 + Math.random() * 90000)}`;
      await payPassportProcessingFee(selectedRecord.uid, refCode);
      setFeedbackBanner(`Passport fee (KSh 12,500) marked Paid (${refCode}).`);
      await fetchRecords(true);
    } finally {
      setActionBusy(null);
    }
  };

  // --- Job CRUD Handlers ---
  const openCreateJobForm = () => {
    setEditingJobId(null);
    setJobForm(EMPTY_JOB_FORM);
    setShowJobForm(true);
  };

  const openEditJobForm = (job: JobListing) => {
    setEditingJobId(job.id);
    setJobForm({
      title: job.title,
      employer: job.employer,
      region: job.region,
      country: job.country,
      city: job.city,
      sector: job.sector,
      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      currency: job.currency,
      salaryLabel: job.salaryLabel,
      sponsorshipType: job.sponsorshipType,
      processingWindow: job.processingWindow,
      minExperienceYears: job.minExperienceYears,
      languageRequirement: job.languageRequirement,
      housingIncluded: job.housingIncluded,
      flightCovered: job.flightCovered,
      requiredDocs: job.requiredDocs,
      dutiesSummary: job.dutiesSummary,
      openingsCount: job.openingsCount,
    });
    setShowJobForm(true);
  };

  const handleSaveJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setJobBusy('save_job');
    setFeedbackBanner(null);
    try {
      const id =
        editingJobId ||
        sanitizeIdSegment(`job_adm_${Date.now().toString(36)}`);
      const currencySymbol =
        jobForm.currency === 'EUR'
          ? '€'
          : jobForm.currency === 'KES'
            ? 'KSh '
            : '$';
      const autoLabel =
        jobForm.salaryLabel.trim() ||
        `${currencySymbol}${jobForm.salaryMin.toLocaleString()} – ${currencySymbol}${jobForm.salaryMax.toLocaleString()} ${jobForm.currency}/mo`;

      await upsertAdminJobListing(
        {
          id,
          ...jobForm,
          salaryLabel: autoLabel,
        },
        Boolean(editingJobId),
      );
      setShowJobForm(false);
      setEditingJobId(null);
      setFeedbackBanner(
        editingJobId
          ? `Updated job listing "${jobForm.title}". Live for all applicants.`
          : `Published new job "${jobForm.title}" across the portal.`,
      );
    } finally {
      setJobBusy(null);
    }
  };

  const handleDeleteJob = async (job: JobListing) => {
    setJobBusy(`del_${job.id}`);
    setFeedbackBanner(null);
    try {
      const isBuiltIn = builtInJobIds.has(job.id);
      await hideOrDeleteJobListing(job, isBuiltIn);
      setConfirmDeleteJobId(null);
      setFeedbackBanner(`Removed "${job.title}" from the live job directory.`);
    } finally {
      setJobBusy(null);
    }
  };

  const filteredLiveJobs = useMemo(() => {
    const q = jobSearch.trim().toLowerCase();
    if (!q) return liveJobs;
    return liveJobs.filter(
      (j) =>
        j.title.toLowerCase().includes(q) ||
        j.employer.toLowerCase().includes(q) ||
        j.country.toLowerCase().includes(q) ||
        j.sector.toLowerCase().includes(q),
    );
  }, [liveJobs, jobSearch]);

  if (loading) {
    return (
      <div className="glass-panel rounded-2xl p-10 text-center text-sm font-medium text-[#574134]">
        Loading Admin Desk workspace...
      </div>
    );
  }

  const normalizedPhone = normalizeWhatsAppPhone(
    selectedRecord?.profile.phone,
    selectedRecord?.profile.nationality,
  );
  const waUrl = normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(whatsappMsg)}`
    : '';
  const emailSubject = encodeURIComponent(
    `DiasporaPath Update${activeApp ? ` — ${activeApp.caseNumber}` : ''}`,
  );
  const emailBody = encodeURIComponent(whatsappMsg);
  const mailtoUrl = selectedRecord?.profile.email
    ? `mailto:${selectedRecord.profile.email}?subject=${emailSubject}&body=${emailBody}`
    : '';
  const telUrl = selectedRecord?.profile.phone
    ? `tel:${selectedRecord.profile.phone.replace(/\s+/g, '')}`
    : '';

  const localVoiceClip = selectedRecord
    ? getVoiceClipFromLocal(selectedRecord.uid)
    : null;

  return (
    <div className="space-y-6">
      {/* Top Floating Glass Admin KPI Strip */}
      <GlassReveal>
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-espresso text-white rounded-2xl p-5">
            <p className="text-xs font-medium text-[#E6D7C3]">Registered Applicants</p>
            <p className="font-mono text-2xl font-bold tabular-nums mt-1.5 text-white">
              {kpis.totalApplicants}
            </p>
          </div>
          <div className="glass-espresso text-white rounded-2xl p-5">
            <p className="text-xs font-medium text-[#FDE68A]">Total KSh Collected</p>
            <p className="font-mono text-2xl font-bold text-[#FACC15] tabular-nums mt-1.5">
              {formatKes(kpis.totalCollectedKes)}
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-5">
            <p className="text-xs font-medium text-[#574134]">Live Job Openings</p>
            <p className="font-mono text-2xl font-bold text-[#1F130D] tabular-nums mt-1.5">
              {liveJobs.length}
            </p>
          </div>
          <div className="glass-amber rounded-2xl p-5">
            <p className="text-xs text-[#92400E] font-semibold">Missing ID Card Photos</p>
            <p className="font-mono text-2xl font-bold text-[#1F130D] tabular-nums mt-1.5">
              {kpis.pendingIdChecks}
            </p>
          </div>
        </section>
      </GlassReveal>

      {/* Admin Desk Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 glass-panel rounded-2xl p-3">
        <div className="inline-flex flex-wrap p-1.5 glass-subsurface rounded-xl gap-1">
          <button
            type="button"
            onClick={() => setAdminTab('applicants')}
            className={`min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              adminTab === 'applicants'
                ? 'bg-[#231610] text-[#FACC15] shadow-md'
                : 'text-[#574134] hover:text-[#1F130D]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Applicants &amp; WhatsApp Desk ({records.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminTab('jobs')}
            className={`min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              adminTab === 'jobs'
                ? 'bg-[#231610] text-[#FACC15] shadow-md'
                : 'text-[#574134] hover:text-[#1F130D]'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Manage Jobs: Add, Edit &amp; Delete ({liveJobs.length})</span>
          </button>
        </div>

        {adminTab === 'jobs' && (
          <button
            type="button"
            onClick={openCreateJobForm}
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] rounded-xl shadow-[0_8px_20px_-6px_rgba(234,179,8,0.45)] transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Job Opening</span>
          </button>
        )}
      </div>

      {feedbackBanner && (
        <div className="bg-[#047857]/12 text-[#065F46] rounded-2xl px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
            <span>{feedbackBanner}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-[#047857] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: APPLICANTS & QUICK ACTIONS + DIRECT EDITING */}
      {adminTab === 'applicants' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left 4 Cols: Applicant Directory & Search */}
          <section className="xl:col-span-4 glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[#1F130D]">
                  Applicant Desk Queue
                </h2>
                <button
                  type="button"
                  disabled={refreshing}
                  onClick={() => void fetchRecords(true)}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#574134] glass-subsurface hover:bg-white rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
                  />
                  <span>Refresh</span>
                </button>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#785E4F] absolute left-3.5 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search name, phone, ID, case..."
                  className="w-full min-h-[38px] pl-10 pr-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>

              <div className="flex flex-wrap gap-1 p-1.5 glass-subsurface rounded-xl">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'missing_id', label: 'No ID Photos' },
                  { id: 'passport_due', label: 'Passport Due' },
                  { id: 'active_cases', label: 'With Jobs' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id as AdminFilter)}
                    className={`min-h-[34px] px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      filter === tab.id
                        ? 'bg-[#231610] text-[#FACC15] shadow-sm'
                        : 'text-[#574134] hover:text-[#1F130D]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 max-h-[580px] overflow-y-auto pr-1">
              {filteredRecords.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#785E4F] glass-subsurface rounded-xl">
                  No applicants match the current filter.
                </div>
              ) : (
                filteredRecords.map((rec) => {
                  const isSelected = selectedRecord?.uid === rec.uid;
                  const idDoc = rec.documents.find((d) => d.docType === 'National ID');
                  const idPhotosOk =
                    Boolean(idDoc?.fileName) && Boolean(idDoc?.backFileName);
                  const firstApp = rec.applications[0];
                  return (
                    <button
                      key={rec.uid}
                      type="button"
                      onClick={() => {
                        setSelectedUid(rec.uid);
                        setSelectedAppId(rec.applications[0]?.id || null);
                      }}
                      className={`w-full text-left p-3.5 rounded-xl transition-all duration-150 cursor-pointer block ${
                        isSelected
                          ? 'glass-amber shadow-[0_10px_24px_-10px_rgba(217,119,6,0.3)]'
                          : 'glass-subsurface hover:bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#1F130D] truncate">
                            {rec.profile.fullName}
                          </p>
                          <p className="font-mono text-[11px] text-[#574134] truncate tabular-nums">
                            {rec.profile.phone || 'No phone'} · {rec.profile.nationality}
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-bold whitespace-nowrap ${
                            idPhotosOk ? 'text-[#047857]' : 'text-[#92400E]'
                          }`}
                        >
                          {idPhotosOk ? 'ID Photos OK' : 'ID Missing'}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-[#785E4F]">
                        <span className="truncate">
                          {firstApp ? firstApp.jobTitle : 'No active job yet'}
                        </span>
                        <span className="font-mono tabular-nums shrink-0 ml-2 font-medium text-[#574134]">
                          {rec.profile.voiceRecordedAt ? 'Voice OK' : 'No voice'}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Right 8 Cols: Selected Applicant Quick Actions Console */}
          {selectedRecord ? (
            <div className="xl:col-span-8 space-y-6">
              {/* Applicant Identity Summary Card */}
              <section className="glass-espresso text-white rounded-2xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#FACC15]">
                      Selected Applicant · {selectedRecord.profile.targetRegion} Track
                    </p>
                    <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                      {selectedRecord.profile.fullName}
                    </h3>
                    <p className="text-xs text-[#E6D7C3] mt-1">
                      {selectedRecord.profile.email} ·{' '}
                      <span className="font-mono tabular-nums">
                        {selectedRecord.profile.phone || 'Phone missing'}
                      </span>{' '}
                      · ID #:{' '}
                      <span className="font-mono tabular-nums">
                        {selectedRecord.profile.nationalIdNumber || 'Not entered'}
                      </span>
                    </p>
                    <p className="text-[11px] text-[#D4BFA8] mt-1">
                      {selectedRecord.profile.locality || 'Locality not set'}
                      {selectedRecord.profile.gender ? ` · ${selectedRecord.profile.gender}` : ''}
                      {selectedRecord.profile.educationLevel ? ` · ${selectedRecord.profile.educationLevel}` : ''}
                      {selectedRecord.profile.languages ? ` · ${selectedRecord.profile.languages}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
                    <div className="text-left sm:text-right">
                      <p className="text-[11px] text-[#FDE68A]">Passport Status</p>
                      <p className="text-xs font-semibold text-white mt-0.5">
                        {selectedRecord.profile.hasPassport
                          ? `Valid (${selectedRecord.profile.passportNumber || 'Entered'})`
                          : `No Passport · Fee ${selectedRecord.profile.passportFeeStatus || 'Pending'}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        editingApplicant
                          ? setEditingApplicant(false)
                          : openEditApplicantPanel(selectedRecord)
                      }
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{editingApplicant ? 'Close Editor' : 'Edit Applicant Info'}</span>
                    </button>
                  </div>
                </div>

                {/* 1-Tap Direct Communication Links */}
                <div className="flex flex-wrap items-center gap-2.5 pt-3 bg-white/[0.06] rounded-xl p-3">
                  {waUrl ? (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] rounded-xl whitespace-nowrap shrink-0 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Text via WhatsApp</span>
                    </a>
                  ) : (
                    <span className="text-xs text-[#FDE68A]">
                      No phone number saved for WhatsApp
                    </span>
                  )}

                  {telUrl && (
                    <a
                      href={telUrl}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-white/12 hover:bg-white/20 rounded-xl whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#FACC15]" />
                      <span>Call</span>
                    </a>
                  )}

                  {mailtoUrl && (
                    <a
                      href={mailtoUrl}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-white/12 hover:bg-white/20 rounded-xl whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#FACC15]" />
                      <span>Send Email</span>
                    </a>
                  )}

                  {selectedRecord.profile.hasPassport === false &&
                    selectedRecord.profile.passportFeeStatus !== 'Paid' && (
                      <button
                        type="button"
                        disabled={actionBusy === 'passport_fee'}
                        onClick={() => void handleQuickMarkPassportPaid()}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#1F130D] bg-[#FDE68A] hover:bg-[#FACC15] rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>
                          {actionBusy === 'passport_fee'
                            ? 'Confirming...'
                            : 'Mark KSh 12,500 Passport Fee Paid'}
                        </span>
                      </button>
                    )}
                </div>
              </section>

              {/* Direct Applicant Info Editor */}
              <AnimatePresence initial={false}>
                {editingApplicant && (
                  <motion.form
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleSaveApplicantDirectEdit}
                    className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="font-display text-sm font-bold text-[#1F130D]">
                        Edit Applicant Info Directly
                      </h4>
                      <span className="text-[11px] font-medium text-[#785E4F]">
                        Saves directly to applicant profile
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#574134] mb-1">
                          Full Legal Name
                        </label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full px-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#574134] mb-1">
                          WhatsApp / Phone
                        </label>
                        <input
                          type="text"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#574134] mb-1">
                          Nationality
                        </label>
                        <input
                          type="text"
                          required
                          value={editNationality}
                          onChange={(e) => setEditNationality(e.target.value)}
                          className="w-full px-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#574134] mb-1">
                          National ID Number
                        </label>
                        <input
                          type="text"
                          value={editIdNum}
                          onChange={(e) => setEditIdNum(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#574134] mb-1">
                          Locality
                        </label>
                        <input
                          type="text"
                          value={editLocality}
                          onChange={(e) => setEditLocality(e.target.value)}
                          placeholder="Town / County"
                          className="w-full px-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#574134] mb-1">
                          Gender
                        </label>
                        <select
                          value={editGender}
                          onChange={(e) => setEditGender(e.target.value)}
                          className="w-full px-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        >
                          <option value="">Not specified</option>
                          {GENDER_OPTIONS.map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#574134] mb-1">
                          Education Level
                        </label>
                        <select
                          value={editEducation}
                          onChange={(e) => setEditEducation(e.target.value)}
                          className="w-full px-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        >
                          <option value="">Select education...</option>
                          {editEducation &&
                            !EDUCATION_LEVEL_OPTIONS.includes(
                              editEducation as (typeof EDUCATION_LEVEL_OPTIONS)[number],
                            ) && <option value={editEducation}>{editEducation}</option>}
                          {EDUCATION_LEVEL_OPTIONS.map((edu) => (
                            <option key={edu} value={edu}>
                              {edu}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#574134] mb-1">
                          Target Region
                        </label>
                        <select
                          value={editRegion}
                          onChange={(e) => setEditRegion(e.target.value as TargetRegion)}
                          className="w-full px-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        >
                          <option value="Canada">Canada</option>
                          <option value="Europe">Europe</option>
                          <option value="Gulf">Gulf</option>
                          <option value="All">All</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#574134] mb-1">
                          Primary Work Sector
                        </label>
                        <select
                          value={editSector}
                          onChange={(e) => setEditSector(e.target.value)}
                          className="w-full px-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        >
                          {ALL_SECTORS.filter((s) => s !== 'All Sectors').map((sec) => (
                            <option key={sec} value={sec}>
                              {sec}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#574134] mb-1">
                          Years Experience
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={60}
                          value={editExp}
                          onChange={(e) => setEditExp(Number(e.target.value))}
                          className="w-full px-3 py-2 text-xs font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#574134] mb-1">
                          Spoken Languages
                        </label>
                        <input
                          type="text"
                          value={editLanguages}
                          onChange={(e) => setEditLanguages(e.target.value)}
                          className="w-full px-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#574134] mb-1">
                          Valid Passport?
                        </label>
                        <select
                          value={editHasPassport ? 'yes' : 'no'}
                          onChange={(e) => setEditHasPassport(e.target.value === 'yes')}
                          className="w-full px-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        >
                          <option value="yes">Yes, Valid Passport</option>
                          <option value="no">No Passport Yet</option>
                        </select>
                      </div>
                      {editHasPassport && (
                        <>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#574134] mb-1">
                              Passport Number
                            </label>
                            <input
                              type="text"
                              value={editPassportNum}
                              onChange={(e) => setEditPassportNum(e.target.value)}
                              className="w-full px-3 py-2 text-xs font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#574134] mb-1">
                              Passport Expiry
                            </label>
                            <input
                              type="date"
                              value={editPassportExp}
                              onChange={(e) => setEditPassportExp(e.target.value)}
                              className="w-full px-3 py-2 text-xs font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                            />
                          </div>
                        </>
                      )}
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingApplicant(false)}
                        className="px-3.5 py-2 text-xs font-semibold text-[#574134] glass-subsurface hover:bg-white rounded-xl cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={actionBusy === 'save_profile'}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] rounded-xl cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>
                          {actionBusy === 'save_profile'
                            ? 'Saving...'
                            : 'Save Applicant Changes'}
                        </span>
                      </button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>

              {/* Language Fluency & Recorded Audio Motivation Check */}
              <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-sm font-bold text-[#1F130D] flex items-center gap-2">
                      <Mic className="w-4 h-4 text-[#B45309]" />
                      <span>Language Fluency &amp; Voice Job Motivation Check</span>
                    </h4>
                    <p className="text-xs text-[#574134] mt-0.5">
                      {selectedRecord.profile.fluencyLanguage
                        ? `Tested: ${selectedRecord.profile.fluencyLanguage} · Score: ${selectedRecord.profile.fluencyScore ?? 0}% (${selectedRecord.profile.fluencyLevel || 'Pending'}) · Review: ${selectedRecord.profile.voiceReviewStatus || 'Submitted'}`
                        : 'Applicant has not completed the Language Fluency & Audio Recording test yet.'}
                    </p>
                  </div>

                  {selectedRecord.profile.voiceRecordedAt && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={actionBusy === 'voice_Approved'}
                        onClick={() => void handleQuickVoiceReview('Approved')}
                        className="px-3.5 py-2 text-xs font-bold text-white bg-[#047857] hover:bg-[#065F46] rounded-xl cursor-pointer transition-colors"
                      >
                        Approve Fluency
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy === 'voice_Retake Requested'}
                        onClick={() => void handleQuickVoiceReview('Retake Requested')}
                        className="px-3.5 py-2 text-xs font-bold text-[#1F130D] bg-[#FDE68A] hover:bg-[#FACC15] rounded-xl cursor-pointer transition-colors"
                      >
                        Request Retake
                      </button>
                    </div>
                  )}
                </div>

                {selectedRecord.profile.voiceStatementSummary && (
                  <p className="text-xs text-[#1F130D] glass-subsurface rounded-xl p-3.5">
                    <strong>Spoken Summary:</strong> {selectedRecord.profile.voiceStatementSummary}{' '}
                    {selectedRecord.profile.voiceAudioDurationSec
                      ? `(${selectedRecord.profile.voiceAudioDurationSec}s · ${selectedRecord.profile.voiceAudioSizeLabel || ''})`
                      : ''}
                  </p>
                )}

                {localVoiceClip && (
                  <div className="pt-1">
                    <audio controls src={localVoiceClip.dataUrl} className="w-full h-10" />
                  </div>
                )}
              </section>

              {/* Quick WhatsApp Message Templates & Audit Log Composer */}
              <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-sm font-bold text-[#1F130D] flex items-center gap-2">
                      <MessageCircle className="w-4 h-4 text-[#B45309]" />
                      <span>Quick WhatsApp &amp; Follow-Up Actions</span>
                    </h4>
                    <p className="text-xs text-[#574134] mt-0.5">
                      Pick a quick template below, customize if needed, and launch WhatsApp directly to {selectedRecord.profile.phone || 'applicant'}.
                    </p>
                  </div>
                  {normalizedPhone && (
                    <span className="font-mono text-[11px] font-semibold text-[#574134] whitespace-nowrap">
                      +{normalizedPhone}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'missing_id', label: 'Request ID Front/Back Photos' },
                    { id: 'voice_retake', label: 'Request Audio Fluency Test' },
                    { id: 'step_fee', label: 'Remind Step Fee (KSh)' },
                    { id: 'passport_fee', label: 'Remind Passport Fee (KSh 12,500)' },
                    { id: 'stage_update', label: 'Send Stage Status Update' },
                  ].map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() =>
                        setWhatsappMsg(
                          buildTemplateMessage(
                            tpl.id as
                              | 'missing_id'
                              | 'voice_retake'
                              | 'step_fee'
                              | 'passport_fee'
                              | 'stage_update',
                            selectedRecord,
                          ),
                        )
                      }
                      className="px-3 py-1.5 text-xs font-semibold text-[#574134] glass-subsurface hover:bg-white hover:text-[#1F130D] rounded-xl cursor-pointer transition-colors"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={3}
                  value={whatsappMsg}
                  onChange={(e) => setWhatsappMsg(e.target.value)}
                  className="w-full p-3.5 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706] leading-relaxed"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] rounded-xl whitespace-nowrap transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Open WhatsApp Chat</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopyMessage()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#574134] glass-subsurface hover:bg-white rounded-xl cursor-pointer transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedMsg ? 'Copied Message' : 'Copy Text'}</span>
                    </button>
                  </div>

                  {activeApp && (
                    <button
                      type="button"
                      disabled={actionBusy === 'log_WhatsApp'}
                      onClick={() => void handleLogOutreach('WhatsApp')}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3B2317] disabled:opacity-60 rounded-xl cursor-pointer transition-colors"
                    >
                      {actionBusy === 'log_WhatsApp'
                        ? 'Saving Audit...'
                        : 'Log WhatsApp Outreach on Case'}
                    </button>
                  )}
                </div>
              </section>

              {/* Quick Case Stage & Payment Controls */}
              {activeApp && (
                <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-1.5">
                      <h4 className="font-display text-sm font-bold text-[#1F130D]">
                        Active Case Controls: {activeApp.jobTitle} ({activeApp.caseNumber})
                      </h4>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#574134]">
                        <span>
                          Stage: <strong className="text-[#1F130D]">{activeApp.stage}</strong> ·{' '}
                          {activeApp.progressPercent}% Complete
                        </span>
                        {selectedRecord && selectedRecord.applications.length > 1 && (
                          <select
                            value={activeApp.id}
                            onChange={(e) => setSelectedAppId(e.target.value)}
                            aria-label="Select applicant case"
                            className="px-2.5 py-1 text-xs font-semibold text-[#1F130D] glass-input rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                          >
                            {selectedRecord.applications.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.caseNumber} · {a.jobTitle}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </div>
                    {pendingStepFee && (
                      <button
                        type="button"
                        disabled={actionBusy === `fee_${pendingStepFee.id}`}
                        onClick={() => void handleQuickMarkStepFeePaid(pendingStepFee)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] rounded-xl whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>
                          Mark Step {pendingStepFee.stepNumber} Paid (
                          {formatKes(pendingStepFee.amount, pendingStepFee.currency)})
                        </span>
                      </button>
                    )}
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold text-[#785E4F] mb-2">
                      1-Click Stage Progression
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {APPLICATION_STAGES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={
                            actionBusy === 'advance_stage' ||
                            activeApp.stage === st ||
                            activeApp.stage === 'Arrived & Settled'
                          }
                          onClick={() => void handleQuickStageAdvance(st)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                            activeApp.stage === st
                              ? 'bg-[#231610] text-[#FACC15] shadow-sm'
                              : 'glass-subsurface text-[#574134] hover:bg-white disabled:opacity-50'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {/* Quick Anti-Fraud Document Photo Inspection */}
              <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-3">
                <h4 className="font-display text-sm font-bold text-[#1F130D] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#B45309]" />
                  <span>Anti-Fraud Document &amp; National ID Inspection</span>
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {selectedRecord.documents
                    .filter((d) =>
                      [
                        'National ID',
                        'International Passport',
                        'Birth Certificate',
                        'Police Clearance',
                      ].includes(d.docType),
                    )
                    .map((docItem) => {
                      const frontThumb = getDocPreviewFromLocal(
                        selectedRecord.uid,
                        docItem.id,
                        'front',
                      );
                      const backThumb =
                        docItem.docType === 'National ID'
                          ? getDocPreviewFromLocal(selectedRecord.uid, docItem.id, 'back')
                          : null;

                      return (
                        <div
                          key={docItem.id}
                          className="p-4 glass-subsurface rounded-xl space-y-2.5 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-bold text-[#1F130D]">
                                {docItem.docType}
                              </p>
                              <p className="text-[11px] text-[#574134]">
                                Status:{' '}
                                <span className="font-bold text-[#1F130D]">
                                  {docItem.status}
                                </span>
                                {docItem.referenceNumber
                                  ? ` · #${docItem.referenceNumber}`
                                  : ''}
                              </p>
                              {docItem.fileName && (
                                <p className="font-mono text-[10px] text-[#785E4F] truncate mt-0.5">
                                  Front: {docItem.fileName}
                                  {docItem.backFileName
                                    ? ` · Back: ${docItem.backFileName}`
                                    : ''}
                                </p>
                              )}
                              {docItem.imageFingerprint && (
                                <p className="font-mono text-[10px] text-[#785E4F] truncate">
                                  {docItem.imageDimensions || ''} ·{' '}
                                  {docItem.imageFingerprint}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={actionBusy === `doc_${docItem.id}`}
                                onClick={() =>
                                  void handleQuickDocDecision(
                                    docItem,
                                    'Verified',
                                    'Verified by Admin Desk anti-fraud review.',
                                  )
                                }
                                className="px-2.5 py-1.5 text-[11px] font-bold text-white bg-[#047857] hover:bg-[#065F46] rounded-lg cursor-pointer transition-colors"
                              >
                                Verify
                              </button>
                              <button
                                type="button"
                                disabled={actionBusy === `doc_${docItem.id}`}
                                onClick={() =>
                                  void handleQuickDocDecision(
                                    docItem,
                                    'Action Required',
                                    'Flagged by Admin Desk — re-upload clear photo.',
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-[#1F130D] bg-[#FDE68A] hover:bg-[#FACC15] rounded-lg cursor-pointer transition-colors"
                              >
                                <ShieldAlert className="w-3 h-3" />
                                <span>Flag</span>
                              </button>
                            </div>
                          </div>

                          {(frontThumb || backThumb) && (
                            <div className="flex items-center gap-2 pt-1">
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
              </section>
            </div>
          ) : (
            <div className="xl:col-span-8 glass-panel rounded-2xl p-10 text-center text-sm text-[#785E4F]">
              Select an applicant on the left to inspect ID photos, fees, and quick WhatsApp actions.
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MANAGE OVERSEAS JOBS */}
      {adminTab === 'jobs' && (
        <div className="space-y-6">
          <AnimatePresence initial={false}>
            {showJobForm && (
              <motion.form
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                onSubmit={handleSaveJob}
                className="glass-panel rounded-2xl p-6 space-y-4"
              >
                <div className="flex items-center justify-between pb-2">
                  <h3 className="font-display text-base font-bold text-[#1F130D]">
                    {editingJobId ? 'Edit Overseas Job Listing' : 'Add New Overseas Job Opening'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setShowJobForm(false);
                      setEditingJobId(null);
                    }}
                    className="text-xs font-semibold text-[#574134] hover:text-[#1F130D] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#574134] mb-1">
                      Job Title
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={jobForm.title}
                      onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                      placeholder="e.g., Hotel Security Guard"
                      className="w-full px-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#574134] mb-1">
                      Employer / Hiring Company
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={jobForm.employer}
                      onChange={(e) => setJobForm({ ...jobForm, employer: e.target.value })}
                      placeholder="e.g., Maple Shield Hospitality"
                      className="w-full px-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#574134] mb-1">
                      Region
                    </label>
                    <select
                      value={jobForm.region}
                      onChange={(e) =>
                        setJobForm({ ...jobForm, region: e.target.value as JobRegion })
                      }
                      className="w-full px-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                    >
                      <option value="Canada">Canada</option>
                      <option value="Europe">Europe</option>
                      <option value="Gulf">Gulf</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#574134] mb-1">
                      Sector
                    </label>
                    <select
                      value={jobForm.sector}
                      onChange={(e) =>
                        setJobForm({ ...jobForm, sector: e.target.value as JobSector })
                      }
                      className="w-full px-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                    >
                      {ALL_SECTORS.filter((s) => s !== 'All Sectors').map((sec) => (
                        <option key={sec} value={sec}>
                          {sec}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#574134] mb-1">
                      Country
                    </label>
                    <input
                      type="text"
                      required
                      value={jobForm.country}
                      onChange={(e) => setJobForm({ ...jobForm, country: e.target.value })}
                      placeholder="e.g., Canada / Ireland / UAE"
                      className="w-full px-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#574134] mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      required
                      value={jobForm.city}
                      onChange={(e) => setJobForm({ ...jobForm, city: e.target.value })}
                      placeholder="e.g., Vancouver, BC"
                      className="w-full px-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#574134] mb-1">
                      Salary Currency &amp; Min / Max
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      <select
                        value={jobForm.currency}
                        onChange={(e) =>
                          setJobForm({
                            ...jobForm,
                            currency: e.target.value as FeeCurrency,
                          })
                        }
                        className="px-2 py-2 text-xs glass-input rounded-xl"
                      >
                        <option value="CAD">CAD</option>
                        <option value="EUR">EUR</option>
                        <option value="USD">USD</option>
                        <option value="KES">KES</option>
                      </select>
                      <input
                        type="number"
                        min={0}
                        value={jobForm.salaryMin}
                        onChange={(e) =>
                          setJobForm({ ...jobForm, salaryMin: Number(e.target.value) })
                        }
                        className="px-2 py-2 text-xs font-mono glass-input rounded-xl"
                      />
                      <input
                        type="number"
                        min={0}
                        value={jobForm.salaryMax}
                        onChange={(e) =>
                          setJobForm({ ...jobForm, salaryMax: Number(e.target.value) })
                        }
                        className="px-2 py-2 text-xs font-mono glass-input rounded-xl"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#574134] mb-1">
                      Display Salary Label
                    </label>
                    <input
                      type="text"
                      required
                      value={jobForm.salaryLabel}
                      onChange={(e) =>
                        setJobForm({ ...jobForm, salaryLabel: e.target.value })
                      }
                      placeholder="$3,800 – $4,500 CAD/mo"
                      className="w-full px-3 py-2 text-xs font-mono glass-input rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#574134] mb-1">
                      Language Requirement
                    </label>
                    <input
                      type="text"
                      value={jobForm.languageRequirement}
                      onChange={(e) =>
                        setJobForm({ ...jobForm, languageRequirement: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs glass-input rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#574134] mb-1">
                      Min Experience (Years) &amp; Openings
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={jobForm.minExperienceYears}
                        onChange={(e) =>
                          setJobForm({
                            ...jobForm,
                            minExperienceYears: Number(e.target.value),
                          })
                        }
                        className="px-2.5 py-2 text-xs font-mono glass-input rounded-xl"
                      />
                      <input
                        type="number"
                        min={1}
                        max={5000}
                        value={jobForm.openingsCount}
                        onChange={(e) =>
                          setJobForm({
                            ...jobForm,
                            openingsCount: Number(e.target.value),
                          })
                        }
                        className="px-2.5 py-2 text-xs font-mono glass-input rounded-xl"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-4 pt-5">
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F130D] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={jobForm.housingIncluded}
                        onChange={(e) =>
                          setJobForm({ ...jobForm, housingIncluded: e.target.checked })
                        }
                        className="accent-[#231610]"
                      />
                      <span>Housing Included</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F130D] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={jobForm.flightCovered}
                        onChange={(e) =>
                          setJobForm({ ...jobForm, flightCovered: e.target.checked })
                        }
                        className="accent-[#231610]"
                      />
                      <span>Flight Covered</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#574134] mb-1">
                    Duties Summary
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={jobForm.dutiesSummary}
                    onChange={(e) =>
                      setJobForm({ ...jobForm, dutiesSummary: e.target.value })
                    }
                    placeholder="Describe daily tasks, shift expectations, and worker perks..."
                    className="w-full px-3.5 py-2.5 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="submit"
                    disabled={jobBusy === 'save_job'}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] rounded-xl cursor-pointer transition-colors"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      {jobBusy === 'save_job'
                        ? 'Saving Job...'
                        : editingJobId
                          ? 'Save Job Updates'
                          : 'Publish New Job'}
                    </span>
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#1F130D]">
                  Live Overseas Job Directory ({filteredLiveJobs.length})
                </h3>
                <p className="text-xs text-[#574134]">
                  Create, edit, or delete vacancies here — changes apply live across Dashboard &amp; Jobs Directory.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#785E4F] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={jobSearch}
                  onChange={(e) => setJobSearch(e.target.value)}
                  placeholder="Search jobs..."
                  className="w-full pl-9 pr-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
            </div>

            <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
              {filteredLiveJobs.map((job) => (
                <div
                  key={job.id}
                  className="glass-subsurface rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1F130D]">
                      {job.title}
                    </p>
                    <p className="text-xs text-[#574134] mt-0.5">
                      {job.employer} · {job.city}, {job.country} · {job.sector} ·{' '}
                      <span className="font-mono font-bold text-[#92400E]">
                        {job.salaryLabel}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditJobForm(job)}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3B2317] rounded-xl cursor-pointer transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#FACC15]" />
                      <span>Edit</span>
                    </button>
                    {confirmDeleteJobId === job.id ? (
                      <div className="inline-flex items-center gap-1 bg-[#B91C1C]/10 rounded-xl p-1">
                        <button
                          type="button"
                          disabled={jobBusy === `del_${job.id}`}
                          onClick={() => void handleDeleteJob(job)}
                          className="px-2.5 py-1 text-[11px] font-bold text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          {jobBusy === `del_${job.id}` ? 'Deleting...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteJobId(null)}
                          className="px-2 py-1 text-[11px] font-semibold text-[#574134] hover:bg-white rounded-lg cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteJobId(job.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#B91C1C] bg-[#B91C1C]/10 hover:bg-[#B91C1C]/20 rounded-xl cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
