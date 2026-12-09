import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  FileWarning,
  Save,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { ALL_SECTORS } from '../data/jobsCatalog';
import { CORE_VAULT_DOCUMENTS } from '../data/visaTemplates';
import { EDUCATION_LEVEL_OPTIONS, GENDER_OPTIONS } from '../lib/registration';
import {
  getDocPreviewFromLocal,
  processDocumentImage,
  saveDocPreviewToLocal,
  type ProcessedDocImage,
} from '../lib/docImageProcessor';
import type {
  DocumentStatus,
  TargetRegion,
  UserProfile,
  VaultDocument,
} from '../types/portal';
import { GlassReveal } from './GlassMotion';
import type { PaymentRequest } from './PaymentModal';
import { useToast } from './ToastProvider';

interface ProfileVaultViewProps {
  uid: string;
  profile: UserProfile | null;
  documents: VaultDocument[];
  onRequestPayment?: (req: PaymentRequest) => void;
  onSaveProfile: (updates: Partial<UserProfile>) => Promise<void>;
  onPayPassportFee: (paymentRef?: string) => Promise<void>;
  onUploadDocument: (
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
}

const AFRICAN_COUNTRIES = [
  'Kenya',
  'Uganda',
  'Tanzania',
  'Nigeria',
  'Ghana',
  'South Africa',
  'Ethiopia',
  'Cameroon',
  'Zimbabwe',
  'Zambia',
  'Rwanda',
  'Senegal',
  'Morocco',
  'Egypt',
  'Other',
];

export const ProfileVaultView: React.FC<ProfileVaultViewProps> = ({
  uid,
  profile,
  documents,
  onRequestPayment,
  onSaveProfile,
  onPayPassportFee,
  onUploadDocument,
}) => {
  const { notify } = useToast();
  const hasAutoOpenedIdRef = useRef(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [nationality, setNationality] = useState('Kenya');
  const [phone, setPhone] = useState('');
  const [locality, setLocality] = useState('');
  const [gender, setGender] = useState('');
  const [targetRegion, setTargetRegion] = useState<TargetRegion>('Canada');
  const [primarySector, setPrimarySector] = useState('Hospitality & Hotel');
  const [experienceYears, setExperienceYears] = useState(2);
  const [hasPassport, setHasPassport] = useState(true);
  const [passportNumber, setPassportNumber] = useState('');
  const [passportExpiry, setPassportExpiry] = useState('');
  const [payingPassportFee, setPayingPassportFee] = useState(false);
  const [nationalIdNumber, setNationalIdNumber] = useState('');
  const [educationLevel, setEducationLevel] = useState('');
  const [languages, setLanguages] = useState('');
  const [skillsSummary, setSkillsSummary] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState(false);

  // Active document upload inline editor
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [docRefInput, setDocRefInput] = useState('');
  const [docIssueInput, setDocIssueInput] = useState('');
  const [docExpiryInput, setDocExpiryInput] = useState('');
  const [frontImage, setFrontImage] = useState<ProcessedDocImage | null>(null);
  const [backImage, setBackImage] = useState<ProcessedDocImage | null>(null);
  const [docError, setDocError] = useState<string | null>(null);
  const [docBusy, setDocBusy] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '');
      setEmail(profile.email || '');
      setNationality(profile.nationality || 'Kenya');
      setPhone(profile.phone || '');
      setLocality(profile.locality || '');
      setGender(profile.gender || '');
      setTargetRegion(profile.targetRegion || 'Canada');
      setPrimarySector(profile.primarySector || 'Hospitality & Hotel');
      setExperienceYears(profile.experienceYears ?? 2);
      setHasPassport(profile.hasPassport ?? Boolean(profile.passportNumber));
      setPassportNumber(profile.passportNumber || '');
      setPassportExpiry(profile.passportExpiry || '');
      setNationalIdNumber(profile.nationalIdNumber || '');
      setEducationLevel(profile.educationLevel || 'College Diploma / Higher Diploma');
      setLanguages(profile.languages || 'English (Fluent)');
      setSkillsSummary(profile.skillsSummary || '');
      setEmergencyContactName(profile.emergencyContactName || '');
      setEmergencyContactPhone(profile.emergencyContactPhone || '');
    }
  }, [profile]);

  useEffect(() => {
    if (hasAutoOpenedIdRef.current) return;
    const idDoc = documents.find((d) => d.docType === 'National ID');
    if (
      idDoc &&
      (idDoc.status === 'Missing' || !idDoc.fileName || !idDoc.backFileName)
    ) {
      hasAutoOpenedIdRef.current = true;
      setEditingDocId(idDoc.id);
      setDocRefInput(idDoc.referenceNumber || profile?.nationalIdNumber || '');
    }
  }, [documents, profile?.nationalIdNumber]);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileSavedMsg(false);
    try {
      const nextFeeStatus =
        profile?.passportFeeStatus === 'Paid'
          ? 'Paid'
          : hasPassport
            ? 'Not Needed'
            : 'Pending';
      await onSaveProfile({
        fullName,
        email: email.trim() || profile?.email || '',
        nationality,
        phone,
        locality,
        gender,
        targetRegion,
        primarySector,
        experienceYears: Number(experienceYears),
        hasPassport,
        passportFeeStatus: nextFeeStatus,
        passportFeeAmount: hasPassport ? 0 : 12500,
        passportNumber: hasPassport ? passportNumber : '',
        passportExpiry: hasPassport ? passportExpiry : '',
        nationalIdNumber,
        educationLevel,
        languages,
        skillsSummary,
        emergencyContactName,
        emergencyContactPhone,
        relocationFormCompleted: true,
      });
      setProfileSavedMsg(true);
      notify('success', 'Dossier Saved', 'Profile details & eligibility updated.');
    } catch (err) {
      notify(
        'error',
        'Save failed',
        err instanceof Error ? err.message : 'Unable to save relocation profile.',
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePayPassportFeeClick = async () => {
    const confirmPassportPay = async (refCode: string) => {
      setPayingPassportFee(true);
      try {
        await onPayPassportFee(refCode);
        notify(
          'success',
          'Passport Processing Paid',
          `Receipt ${refCode} recorded for KSh 12,500 eCitizen filing.`,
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

  const openDocEditor = (docItem: VaultDocument) => {
    setEditingDocId(docItem.id);
    setDocRefInput(docItem.referenceNumber || '');
    setDocIssueInput(docItem.issueDate || '');
    setDocExpiryInput(docItem.expiryDate || '');
    setFrontImage(null);
    setBackImage(null);
    setDocError(null);
  };

  const handleImagePick = async (
    file: File | undefined,
    docId: string,
    side: 'front' | 'back',
    setter: (img: ProcessedDocImage | null) => void,
  ) => {
    if (!file) return;
    setDocError(null);
    try {
      const processed = await processDocumentImage(file);
      saveDocPreviewToLocal(uid, docId, side, processed.previewDataUrl);
      setter(processed);
    } catch (err) {
      setter(null);
      setDocError(
        err instanceof Error ? err.message : 'Unable to process image file.',
      );
    }
  };

  const handleDocSubmit = async (e: React.FormEvent, docItem: VaultDocument) => {
    e.preventDefault();
    setDocError(null);
    const isNationalId = docItem.docType === 'National ID';
    const hasExistingFront = Boolean(docItem.fileName) && docItem.status !== 'Missing';
    const hasExistingBack = Boolean(docItem.backFileName) && docItem.status !== 'Missing';

    if (!frontImage && !hasExistingFront) {
      setDocError(
        `Select a genuine JPG or PNG photo of your ${docItem.title} before submitting.`,
      );
      return;
    }

    if (isNationalId && !backImage && !hasExistingBack) {
      setDocError(
        'National ID requires clear photos of BOTH Front and Back sides to block fraudsters.',
      );
      return;
    }

    setDocBusy(true);
    try {
      await onUploadDocument(docItem.id, {
        title: docItem.title,
        referenceNumber: docRefInput.trim(),
        issueDate: docIssueInput,
        expiryDate: docExpiryInput,
        fileName: frontImage?.fileName || docItem.fileName || '',
        fileSizeLabel: frontImage?.fileSizeLabel || docItem.fileSizeLabel || '',
        backFileName: isNationalId
          ? backImage?.fileName || docItem.backFileName || ''
          : docItem.backFileName || '',
        backFileSizeLabel: isNationalId
          ? backImage?.fileSizeLabel || docItem.backFileSizeLabel || ''
          : docItem.backFileSizeLabel || '',
        imageDimensions: frontImage?.dimensions || docItem.imageDimensions || '',
        imageFingerprint:
          frontImage?.fingerprint || docItem.imageFingerprint || '',
        status: 'Uploaded',
      });
      setEditingDocId(null);
      notify('success', 'Document Uploaded', `${docItem.title} saved to your vault.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to upload document.';
      setDocError(msg);
      notify('error', 'Upload failed', msg);
    } finally {
      setDocBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Unified Relocation & Work Permit Application Form */}
      <GlassReveal>
        <section className="glass-panel rounded-2xl p-6 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-[#1F130D]">
                Unified Overseas Relocation &amp; Employment Form
              </h2>
              <p className="text-xs text-[#574134] mt-1">
                Fill out your applicant dossier once. One-Click Apply attaches this verified profile to every overseas submission.
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap ${
                profile?.relocationFormCompleted ? 'text-[#047857]' : 'text-[#92400E]'
              }`}
            >
              {profile?.relocationFormCompleted ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <FileWarning className="w-4 h-4 shrink-0" />
              )}
              <span>
                {profile?.relocationFormCompleted ? 'Dossier Complete' : 'Incomplete Form'}
              </span>
            </span>
          </div>

          {profileSavedMsg && (
            <div className="mb-4 p-3.5 bg-[#047857]/10 rounded-xl text-xs text-[#065F46] font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#047857]" />
              <span>
                Relocation Application Form saved. Job eligibility scores updated across all sectors.
              </span>
            </div>
          )}

          <form onSubmit={handleProfileSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                  Full Legal Name (As on Passport)
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                  Country of Citizenship
                </label>
                <select
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                >
                  {AFRICAN_COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                  WhatsApp / Mobile Phone
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+254 7XX XXX XXX"
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="applicant@example.com"
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                  Locality (Town / Estate / County)
                </label>
                <input
                  type="text"
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="e.g., Westlands, Nairobi"
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                  Gender
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                >
                  <option value="">Select gender...</option>
                  {GENDER_OPTIONS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                  Preferred Destination Region
                </label>
                <select
                  value={targetRegion}
                  onChange={(e) => setTargetRegion(e.target.value as TargetRegion)}
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                >
                  <option value="Canada">Canada</option>
                  <option value="Europe">Europe (Ireland, Luxembourg, Germany, UK)</option>
                  <option value="Gulf">Gulf (UAE, Qatar)</option>
                  <option value="All">All Regions</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                  Primary Work Sector
                </label>
                <select
                  value={primarySector}
                  onChange={(e) => setPrimarySector(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                >
                  {ALL_SECTORS.filter((s) => s !== 'All Sectors').map((sec) => (
                    <option key={sec} value={sec}>
                      {sec}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                  Years of Work Experience
                </label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(Number(e.target.value))}
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>

              {/* Passport Selection Subsurface */}
              <div className="sm:col-span-2 lg:col-span-3 glass-subsurface rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#1F130D]">
                      Do you have a valid International Passport?
                    </p>
                    <p className="text-[11px] text-[#574134] mt-0.5">
                      If you do not have a passport yet, our team handles your eCitizen passport application for KSh 12,500.
                    </p>
                  </div>
                  <div className="inline-flex p-1.5 bg-[#231610]/[0.06] rounded-xl shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => setHasPassport(true)}
                      className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                        hasPassport
                          ? 'bg-[#231610] text-[#FACC15] shadow-sm'
                          : 'text-[#574134] hover:text-[#1F130D]'
                      }`}
                    >
                      Yes, I have one
                    </button>
                    <button
                      type="button"
                      onClick={() => setHasPassport(false)}
                      className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                        !hasPassport
                          ? 'bg-[#231610] text-[#FACC15] shadow-sm'
                          : 'text-[#574134] hover:text-[#1F130D]'
                      }`}
                    >
                      No passport yet
                    </button>
                  </div>
                </div>

                {!hasPassport && profile?.passportFeeStatus !== 'Paid' && (
                  <div className="p-4 glass-amber rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 text-xs">
                      <AlertTriangle className="w-4 h-4 text-[#92400E] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold text-[#1F130D]">
                          Passport Processing Fee Required:{' '}
                          <span className="font-mono tabular-nums">KSh 12,500</span>
                        </p>
                        <p className="text-[#574134] mt-0.5">
                          Pay now via M-Pesa or Card to open your passport processing application.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={payingPassportFee}
                      onClick={handlePayPassportFeeClick}
                      className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 rounded-xl shadow-[0_8px_20px_-6px_rgba(234,179,8,0.45)] whitespace-nowrap shrink-0 cursor-pointer transition-all"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>
                        {payingPassportFee ? 'Confirming...' : 'Pay KSh 12,500 Passport Fee'}
                      </span>
                    </button>
                  </div>
                )}

                {profile?.passportFeeStatus === 'Paid' && (
                  <div className="p-3.5 bg-[#047857]/10 rounded-xl text-xs text-[#065F46] font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
                    <span>
                      Passport Processing Fee Paid (
                      <span className="font-mono font-bold tabular-nums">KSh 12,500</span>
                      {profile.passportFeeRef ? ` · Ref: ${profile.passportFeeRef}` : ''}).
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                  International Passport Number
                </label>
                <input
                  type="text"
                  disabled={!hasPassport}
                  value={hasPassport ? passportNumber : ''}
                  onChange={(e) => setPassportNumber(e.target.value)}
                  placeholder={hasPassport ? 'e.g., AK1234567' : 'Pending passport processing'}
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706] disabled:opacity-55"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                  Passport Expiry Date
                </label>
                <input
                  type="date"
                  disabled={!hasPassport}
                  value={hasPassport ? passportExpiry : ''}
                  onChange={(e) => setPassportExpiry(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706] disabled:opacity-55"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                  National ID Number
                </label>
                <input
                  type="text"
                  value={nationalIdNumber}
                  onChange={(e) => setNationalIdNumber(e.target.value)}
                  placeholder="e.g., NIN / Huduma / Ghana Card"
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                  Level of Education / Trade Qualification
                </label>
                <select
                  value={educationLevel}
                  onChange={(e) => setEducationLevel(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                >
                  <option value="">Select level of education...</option>
                  {educationLevel &&
                    !EDUCATION_LEVEL_OPTIONS.includes(
                      educationLevel as (typeof EDUCATION_LEVEL_OPTIONS)[number],
                    ) && (
                      <option value={educationLevel}>{educationLevel}</option>
                    )}
                  {EDUCATION_LEVEL_OPTIONS.map((edu) => (
                    <option key={edu} value={edu}>
                      {edu}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                  Spoken Languages
                </label>
                <input
                  type="text"
                  value={languages}
                  onChange={(e) => setLanguages(e.target.value)}
                  placeholder="e.g., English (Fluent), French (Basic)"
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                  Emergency Contact Name &amp; Phone
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={emergencyContactName}
                    onChange={(e) => setEmergencyContactName(e.target.value)}
                    placeholder="Contact Name"
                    className="w-full min-h-[42px] px-3 py-2 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                  />
                  <input
                    type="text"
                    value={emergencyContactPhone}
                    onChange={(e) => setEmergencyContactPhone(e.target.value)}
                    placeholder="Phone"
                    className="w-full min-h-[42px] px-3 py-2 text-xs font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                Trade Skills &amp; Prior Work Summary
              </label>
              <textarea
                rows={2}
                value={skillsSummary}
                onChange={(e) => setSkillsSummary(e.target.value)}
                placeholder="Summarize your hospitality, retail, caregiving, factory, farming, or construction trade experience..."
                className="w-full px-3.5 py-2.5 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 rounded-xl shadow-[0_10px_24px_-6px_rgba(234,179,8,0.45)] transition-all cursor-pointer whitespace-nowrap"
              >
                <Save className="w-4 h-4" />
                <span>
                  {savingProfile ? 'Saving Dossier...' : 'Save Relocation Form & Verify Profile'}
                </span>
              </button>
            </div>
          </form>
        </section>
      </GlassReveal>

      {/* 2. Secure Document Vault */}
      <GlassReveal delay={0.08}>
        <section className="glass-panel rounded-2xl p-6 sm:p-7 space-y-5">
          <div>
            <h3 className="font-display text-lg font-bold text-[#1F130D] flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-[#B45309]" />
              <span>Secure Document Submission Vault</span>
            </h3>
            <p className="text-xs text-[#574134] mt-1">
              Submit your Passport, National ID, Birth Certificate, and supporting credentials once for instant eligibility &amp; embassy filings.
            </p>
          </div>

          <div className="space-y-3">
            {documents.map((docItem) => {
              const meta = CORE_VAULT_DOCUMENTS.find((c) => c.docType === docItem.docType);
              const isEditing = editingDocId === docItem.id;
              const isNationalId = docItem.docType === 'National ID';
              const frontThumb = getDocPreviewFromLocal(uid, docItem.id, 'front');
              const backThumb = isNationalId
                ? getDocPreviewFromLocal(uid, docItem.id, 'back')
                : null;

              const statusColor =
                docItem.status === 'Verified'
                  ? 'text-[#047857]'
                  : docItem.status === 'Uploaded' || docItem.status === 'Under Review'
                    ? 'text-[#1F130D]'
                    : docItem.status === 'Action Required'
                      ? 'text-[#B91C1C]'
                      : 'text-[#92400E]';

              return (
                <div
                  key={docItem.id}
                  className="glass-subsurface rounded-2xl p-5 transition-shadow hover:shadow-[0_14px_34px_-14px_rgba(35,22,16,0.16)]"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-[#1F130D]">
                          {docItem.title}
                        </p>
                        {meta?.requiredForAll && (
                          <span className="text-[11px] font-semibold text-[#92400E]">
                            · Mandatory Photo
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#574134]">
                        {meta?.description}
                      </p>
                      {(docItem.fileName || docItem.referenceNumber) && (
                        <p className="font-mono text-[11px] text-[#574134] tabular-nums">
                          {docItem.fileName
                            ? `Front: ${docItem.fileName} (${docItem.fileSizeLabel})`
                            : ''}
                          {docItem.backFileName
                            ? ` · Back: ${docItem.backFileName} (${docItem.backFileSizeLabel})`
                            : ''}
                          {docItem.referenceNumber ? ` · Ref: ${docItem.referenceNumber}` : ''}
                          {docItem.imageDimensions ? ` · ${docItem.imageDimensions}` : ''}
                        </p>
                      )}
                      {docItem.imageFingerprint && (
                        <p className="font-mono text-[10px] text-[#785E4F]">
                          Verified Image Hash: {docItem.imageFingerprint}
                        </p>
                      )}
                      {docItem.officerNote && (
                        <p className="text-xs font-medium text-[#92400E]">
                          Officer note: {docItem.officerNote}
                        </p>
                      )}
                      {(frontThumb || backThumb) && (
                        <div className="flex flex-wrap items-center gap-3 pt-1.5">
                          {frontThumb && (
                            <div className="space-y-1">
                              <img
                                src={frontThumb}
                                alt={`${docItem.title} front`}
                                referrerPolicy="no-referrer"
                                className="h-20 w-32 object-cover rounded-xl shadow-[0_6px_16px_-4px_rgba(35,22,16,0.22)]"
                              />
                              {isNationalId && (
                                <span className="block text-[10px] font-medium text-[#785E4F]">
                                  Front Side
                                </span>
                              )}
                            </div>
                          )}
                          {backThumb && (
                            <div className="space-y-1">
                              <img
                                src={backThumb}
                                alt={`${docItem.title} back`}
                                referrerPolicy="no-referrer"
                                className="h-20 w-32 object-cover rounded-xl shadow-[0_6px_16px_-4px_rgba(35,22,16,0.22)]"
                              />
                              <span className="block text-[10px] font-medium text-[#785E4F]">
                                Back Side
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <span className={`text-xs font-bold ${statusColor}`}>
                        {docItem.status}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          isEditing ? setEditingDocId(null) : openDocEditor(docItem)
                        }
                        className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3B2317] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#FACC15]" />
                        <span>
                          {docItem.status === 'Missing'
                            ? 'Upload Photo'
                            : 'Update Photo'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                    {isEditing && (
                      <motion.form
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                        onSubmit={(e) => handleDocSubmit(e, docItem)}
                        className="overflow-hidden"
                      >
                        <div className="mt-4 pt-4 bg-[#FAF5EB]/70 rounded-xl p-4 space-y-4">
                          {docError && (
                            <div className="p-3 bg-[#B91C1C]/10 rounded-xl text-xs text-[#991B1B] font-medium flex items-center gap-2">
                              <ShieldAlert className="w-4 h-4 text-[#B91C1C] shrink-0" />
                              <span>{docError}</span>
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <div>
                              <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                                {isNationalId
                                  ? 'National ID Front Photo (JPG/PNG)'
                                  : 'Document Photo (JPG/PNG)'}
                              </label>
                              <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#FACC15] bg-[#231610] hover:bg-[#3B2317] rounded-xl cursor-pointer whitespace-nowrap transition-colors">
                                <Camera className="w-3.5 h-3.5" />
                                <span>
                                  {frontImage ? 'Replace Front Photo' : 'Select Front Photo'}
                                </span>
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  onChange={(e) =>
                                    void handleImagePick(
                                      e.target.files?.[0],
                                      docItem.id,
                                      'front',
                                      setFrontImage,
                                    )
                                  }
                                  className="sr-only"
                                />
                              </label>
                              {frontImage && (
                                <p className="text-[11px] font-mono text-[#047857] mt-1.5 truncate">
                                  {frontImage.fileName} · {frontImage.dimensions}
                                </p>
                              )}
                            </div>

                            {isNationalId && (
                              <div>
                                <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                                  National ID Back Photo (JPG/PNG)
                                </label>
                                <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#FACC15] bg-[#231610] hover:bg-[#3B2317] rounded-xl cursor-pointer whitespace-nowrap transition-colors">
                                  <Camera className="w-3.5 h-3.5" />
                                  <span>
                                    {backImage ? 'Replace Back Photo' : 'Select Back Photo'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={(e) =>
                                      void handleImagePick(
                                        e.target.files?.[0],
                                        docItem.id,
                                        'back',
                                        setBackImage,
                                      )
                                    }
                                    className="sr-only"
                                  />
                                </label>
                                {backImage && (
                                  <p className="text-[11px] font-mono text-[#047857] mt-1.5 truncate">
                                    {backImage.fileName} · {backImage.dimensions}
                                  </p>
                                )}
                              </div>
                            )}

                            <div>
                              <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                                Document Reference / ID Number
                              </label>
                              <input
                                type="text"
                                required
                                minLength={4}
                                value={docRefInput}
                                onChange={(e) => setDocRefInput(e.target.value)}
                                placeholder="Document number"
                                className="w-full min-h-[40px] px-3 py-1.5 text-xs font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                                Issue Date
                              </label>
                              <input
                                type="date"
                                value={docIssueInput}
                                onChange={(e) => setDocIssueInput(e.target.value)}
                                className="w-full min-h-[40px] px-3 py-1.5 text-xs font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-[#574134] mb-1.5">
                                Expiry Date (if applicable)
                              </label>
                              <input
                                type="date"
                                value={docExpiryInput}
                                onChange={(e) => setDocExpiryInput(e.target.value)}
                                className="w-full min-h-[40px] px-3 py-1.5 text-xs font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingDocId(null)}
                              className="min-h-[38px] px-4 py-1.5 text-xs font-semibold text-[#574134] bg-white/75 hover:bg-white rounded-xl cursor-pointer transition-colors"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={docBusy}
                              className="min-h-[38px] px-4 py-1.5 text-xs font-bold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] rounded-xl shadow-[0_8px_18px_-6px_rgba(234,179,8,0.45)] cursor-pointer transition-all"
                            >
                              {docBusy ? 'Verifying & Saving...' : 'Submit Document Photos'}
                            </button>
                          </div>
                        </div>
                      </motion.form>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </section>
      </GlassReveal>
    </div>
  );
};
