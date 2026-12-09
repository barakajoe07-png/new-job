import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  CreditCard,
  LogOut,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  EDUCATION_LEVEL_OPTIONS,
  GENDER_OPTIONS,
  REGISTRATION_COUNTRIES,
  REGISTRATION_SECTORS,
} from '../lib/registration';
import {
  processDocumentImage,
  saveDocPreviewToLocal,
  type ProcessedDocImage,
} from '../lib/docImageProcessor';
import type { DocumentStatus, TargetRegion, UserProfile } from '../types/portal';
import type { PaymentRequest } from './PaymentModal';

export interface OnboardingDocumentUploadPayload {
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
}

interface PassportOnboardingGateProps {
  uid: string;
  profile: UserProfile;
  onSignOut: () => void;
  onRequestPayment?: (req: PaymentRequest) => void;
  onCompleteWithPassport: (
    updates: Partial<UserProfile>,
    nationalIdDoc: OnboardingDocumentUploadPayload,
    passportDoc?: OnboardingDocumentUploadPayload,
  ) => Promise<void>;
  onCompleteWithoutPassportAndPay: (
    updates: Partial<UserProfile>,
    paymentRef: string,
    nationalIdDoc: OnboardingDocumentUploadPayload,
  ) => Promise<void>;
  onCompleteWithoutPassportPayLater: (
    updates: Partial<UserProfile>,
    nationalIdDoc: OnboardingDocumentUploadPayload,
  ) => Promise<void>;
}

export const PassportOnboardingGate: React.FC<PassportOnboardingGateProps> = ({
  uid,
  profile,
  onSignOut,
  onRequestPayment,
  onCompleteWithPassport,
  onCompleteWithoutPassportAndPay,
  onCompleteWithoutPassportPayLater,
}) => {
  const [fullName, setFullName] = useState(profile.fullName || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [email, setEmail] = useState(profile.email || '');
  const [locality, setLocality] = useState(profile.locality || '');
  const [gender, setGender] = useState(profile.gender || '');
  const [educationLevel, setEducationLevel] = useState(profile.educationLevel || '');
  const [languages, setLanguages] = useState(profile.languages || '');
  const [nationality, setNationality] = useState(profile.nationality || 'Kenya');
  const [targetRegion, setTargetRegion] = useState<TargetRegion>(
    profile.targetRegion || 'Canada',
  );
  const [primarySector, setPrimarySector] = useState(
    profile.primarySector || 'Hospitality & Hotel',
  );
  const [experienceYears, setExperienceYears] = useState(profile.experienceYears ?? 2);
  const [skillsSummary, setSkillsSummary] = useState(profile.skillsSummary || '');
  const [emergencyContactName, setEmergencyContactName] = useState(
    profile.emergencyContactName || '',
  );
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(
    profile.emergencyContactPhone || '',
  );

  // Anti-Fraud Identity Verification: National ID + Front & Back Images
  const [nationalIdNumber, setNationalIdNumber] = useState(
    profile.nationalIdNumber || '',
  );
  const [idFrontImg, setIdFrontImg] = useState<ProcessedDocImage | null>(null);
  const [idBackImg, setIdBackImg] = useState<ProcessedDocImage | null>(null);

  // Passport Status & Image
  const [hasPassportChoice, setHasPassportChoice] = useState<'yes' | 'no' | null>(
    profile.passportNumber ? 'yes' : null,
  );
  const [passportNumber, setPassportNumber] = useState(profile.passportNumber || '');
  const [passportExpiry, setPassportExpiry] = useState(profile.passportExpiry || '');
  const [passportImg, setPassportImg] = useState<ProcessedDocImage | null>(null);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleImagePick = async (
    file: File | undefined,
    docId: string,
    side: 'front' | 'back',
    setter: (img: ProcessedDocImage | null) => void,
  ) => {
    if (!file) return;
    setErrorMsg(null);
    try {
      const processed = await processDocumentImage(file);
      saveDocPreviewToLocal(uid, docId, side, processed.previewDataUrl);
      setter(processed);
    } catch (err) {
      setter(null);
      setErrorMsg(
        err instanceof Error ? err.message : 'Invalid document image selected.',
      );
    }
  };

  const buildBaseUpdates = (): Partial<UserProfile> => ({
    fullName: fullName.trim(),
    email: email.trim() || profile.email,
    phone: phone.trim(),
    locality: locality.trim(),
    gender,
    educationLevel: educationLevel.trim(),
    languages: languages.trim(),
    nationality,
    targetRegion,
    primarySector,
    nationalIdNumber: nationalIdNumber.trim(),
    experienceYears: Number(experienceYears),
    skillsSummary: skillsSummary.trim(),
    emergencyContactName: emergencyContactName.trim(),
    emergencyContactPhone: emergencyContactPhone.trim(),
    relocationFormCompleted: true,
    onboardingCompleted: true,
  });

  const validatePersonalDetails = (): boolean => {
    if (fullName.trim().length < 2) {
      setErrorMsg('Enter your full legal names.');
      return false;
    }
    if (phone.replace(/\D/g, '').length < 9) {
      setErrorMsg('Enter a valid contact mobile number.');
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Enter a valid email address.');
      return false;
    }
    if (locality.trim().length < 2) {
      setErrorMsg('Enter your locality (town, estate, or county).');
      return false;
    }
    if (!gender) {
      setErrorMsg('Select your gender.');
      return false;
    }
    if (educationLevel.trim().length < 2) {
      setErrorMsg('Select your level of education.');
      return false;
    }
    if (languages.trim().length < 2) {
      setErrorMsg('Enter the language(s) you speak.');
      return false;
    }
    return true;
  };

  const buildNationalIdDocPayload = (): OnboardingDocumentUploadPayload | null => {
    if (nationalIdNumber.trim().length < 5) {
      setErrorMsg(
        'Enter your genuine National ID number (at least 5 characters) to verify your identity.',
      );
      return null;
    }
    if (!idFrontImg || !idBackImg) {
      setErrorMsg(
        'To block fraudsters and spammers, you must upload clear photos of BOTH the Front and Back of your National ID Card.',
      );
      return null;
    }
    return {
      title: 'National Identity Card',
      referenceNumber: nationalIdNumber.trim(),
      issueDate: '',
      expiryDate: '',
      fileName: idFrontImg.fileName,
      fileSizeLabel: idFrontImg.fileSizeLabel,
      backFileName: idBackImg.fileName,
      backFileSizeLabel: idBackImg.fileSizeLabel,
      imageDimensions: idFrontImg.dimensions,
      imageFingerprint: idFrontImg.fingerprint,
      status: 'Uploaded',
    };
  };

  const handleContinueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validatePersonalDetails()) return;
    if (!hasPassportChoice) {
      setErrorMsg('Please select whether you currently have a valid passport.');
      return;
    }
    const idDoc = buildNationalIdDocPayload();
    if (!idDoc) return;

    if (hasPassportChoice === 'yes') {
      if (!passportNumber.trim() || !passportExpiry) {
        setErrorMsg('Enter your International Passport Number and Expiry Date.');
        return;
      }
      if (!passportImg) {
        setErrorMsg(
          'Upload a clear photo of your International Passport bio-data page to proceed.',
        );
        return;
      }
    }

    setErrorMsg(null);
    setBusy(true);
    try {
      if (hasPassportChoice === 'yes' && passportImg) {
        await onCompleteWithPassport(
          {
            ...buildBaseUpdates(),
            hasPassport: true,
            passportNumber: passportNumber.trim(),
            passportExpiry,
            passportFeeStatus: 'Not Needed',
            passportFeeAmount: 0,
          },
          idDoc,
          {
            title: 'Valid International Passport',
            referenceNumber: passportNumber.trim(),
            issueDate: '',
            expiryDate: passportExpiry,
            fileName: passportImg.fileName,
            fileSizeLabel: passportImg.fileSizeLabel,
            imageDimensions: passportImg.dimensions,
            imageFingerprint: passportImg.fingerprint,
            status: 'Uploaded',
          },
        );
      } else {
        await onCompleteWithoutPassportPayLater(
          {
            ...buildBaseUpdates(),
            hasPassport: false,
            passportNumber: '',
            passportExpiry: '',
            passportFeeStatus: 'Pending',
            passportFeeAmount: 12500,
          },
          idDoc,
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePayPassportFeeNow = async () => {
    if (!validatePersonalDetails()) {
      return;
    }
    const idDoc = buildNationalIdDocPayload();
    if (!idDoc) return;

    setErrorMsg(null);
    const executePayment = async (refCode: string) => {
      setBusy(true);
      try {
        await onCompleteWithoutPassportAndPay(
          {
            ...buildBaseUpdates(),
            hasPassport: false,
            passportNumber: '',
            passportExpiry: '',
            passportFeeStatus: 'Paid',
            passportFeeAmount: 12500,
            passportFeeRef: refCode,
            passportFeePaidDate: new Date().toISOString().slice(0, 10),
          },
          refCode,
          idDoc,
        );
      } finally {
        setBusy(false);
      }
    };

    if (onRequestPayment) {
      onRequestPayment({
        title: 'eCitizen Passport Processing Fee',
        subtitle: 'Document packaging, appointment booking & tracking',
        amount: 12500,
        currency: 'KES',
        onConfirm: executePayment,
      });
      return;
    }

    const refCode = `MPESA-PASS-${Math.floor(10000 + Math.random() * 90000)}`;
    await executePayment(refCode);
  };

  const personalOk =
    fullName.trim().length >= 2 &&
    phone.replace(/\D/g, '').length >= 9 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
    locality.trim().length >= 2 &&
    Boolean(gender) &&
    educationLevel.trim().length >= 2 &&
    languages.trim().length >= 2;
  const idOk = nationalIdNumber.trim().length >= 5 && Boolean(idFrontImg) && Boolean(idBackImg);
  const passportOk =
    hasPassportChoice === 'yes'
      ? Boolean(passportNumber.trim() && passportExpiry && passportImg)
      : hasPassportChoice === 'no';

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-8">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-3xl w-full glass-panel rounded-2xl overflow-hidden"
      >
        {/* Deep Espresso Glass Header */}
        <div className="glass-espresso text-white px-6 py-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <span className="font-display text-lg font-bold text-white">
              DiasporaPath
            </span>
            <p className="text-xs text-[#D4BFA8] mt-0.5 truncate">
              Signed in as {profile.email}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-[#FACC15] whitespace-nowrap">
              <ShieldCheck className="w-4 h-4" />
              <span>Identity &amp; Passport Check</span>
            </span>
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#E7D8C5] hover:text-white bg-white/[0.08] hover:bg-white/[0.15] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* 3-Step Onboarding Progress Track */}
        <div className="grid grid-cols-3 gap-2 px-6 sm:px-8 pt-5 text-xs">
          {[
            { num: '01', label: 'Applicant Details', done: personalOk },
            { num: '02', label: 'National ID Photos', done: idOk },
            { num: '03', label: 'Passport Status', done: passportOk },
          ].map((step) => (
            <div
              key={step.num}
              className={`px-3.5 py-2.5 rounded-xl flex items-center gap-2 transition-colors ${
                step.done ? 'glass-amber' : 'bg-[#231610]/[0.04]'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-md font-mono text-[11px] font-bold flex items-center justify-center shrink-0 ${
                  step.done
                    ? 'bg-[#231610] text-[#FACC15]'
                    : 'bg-[#231610]/10 text-[#574134]'
                }`}
              >
                {step.done ? '✓' : step.num}
              </span>
              <span className="font-semibold text-[#1F130D] truncate">
                {step.label}
              </span>
            </div>
          ))}
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#1F130D]">
              Verify Your Identity &amp; Passport Status
            </h1>
            <p className="text-sm text-[#574134] mt-1">
              To keep spammers, jokers, and fraudsters off the platform, every applicant must submit real National ID card photos before browsing jobs or opening an application.
            </p>
          </div>

          {errorMsg && (
            <div className="p-3.5 bg-red-50/90 rounded-xl shadow-[0_10px_24px_-12px_rgba(185,28,28,0.2)] text-xs text-red-800 font-medium flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleContinueSubmit} className="space-y-6">
            {/* Personal & Registration Basics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#574134] mb-1">
                  Full Legal Names (Matching ID) *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Grace Wambui Mwangi"
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#574134] mb-1">
                  Contact Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+254 7XX XXX XXX"
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#574134] mb-1">
                  Email Address *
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
                <label className="block text-xs font-medium text-[#574134] mb-1">
                  Locality (Town / Estate / County) *
                </label>
                <input
                  type="text"
                  required
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="e.g., Westlands, Nairobi"
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#574134] mb-1">
                  Gender *
                </label>
                <select
                  required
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
                <label className="block text-xs font-medium text-[#574134] mb-1">
                  Level of Education *
                </label>
                <select
                  required
                  value={educationLevel}
                  onChange={(e) => setEducationLevel(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                >
                  <option value="">Select level of education...</option>
                  {EDUCATION_LEVEL_OPTIONS.map((edu) => (
                    <option key={edu} value={edu}>
                      {edu}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#574134] mb-1">
                  Spoken Languages *
                </label>
                <input
                  type="text"
                  required
                  value={languages}
                  onChange={(e) => setLanguages(e.target.value)}
                  placeholder="e.g., English (Fluent), Kiswahili"
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#574134] mb-1">
                  Country of Citizenship
                </label>
                <select
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                >
                  {REGISTRATION_COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#574134] mb-1">
                  Preferred Work Sector
                </label>
                <select
                  value={primarySector}
                  onChange={(e) => setPrimarySector(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                >
                  {REGISTRATION_SECTORS.map((sec) => (
                    <option key={sec} value={sec}>
                      {sec}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#574134] mb-1">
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

              <div>
                <label className="block text-xs font-medium text-[#574134] mb-1">
                  Emergency Contact Name
                </label>
                <input
                  type="text"
                  value={emergencyContactName}
                  onChange={(e) => setEmergencyContactName(e.target.value)}
                  placeholder="Next of kin full name"
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#574134] mb-1">
                  Emergency Contact Mobile
                </label>
                <input
                  type="tel"
                  value={emergencyContactPhone}
                  onChange={(e) => setEmergencyContactPhone(e.target.value)}
                  placeholder="+254 7XX XXX XXX"
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#574134] mb-1">
                  Trade Skills &amp; Experience Summary
                </label>
                <input
                  type="text"
                  value={skillsSummary}
                  onChange={(e) => setSkillsSummary(e.target.value)}
                  placeholder="Briefly summarize your job skills, certificates, and prior work..."
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#574134] mb-2">
                Preferred Destination Region
              </label>
              <div className="inline-flex flex-wrap gap-1.5 p-1.5 bg-[#231610]/[0.06] rounded-xl">
                {(['Canada', 'Europe', 'Gulf', 'All'] as TargetRegion[]).map((reg) => (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setTargetRegion(reg)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                      targetRegion === reg
                        ? 'bg-[#231610] text-[#FACC15] shadow-md'
                        : 'text-[#574134] hover:text-[#1F130D]'
                    }`}
                  >
                    {reg === 'All' ? 'All Regions' : reg}
                  </button>
                ))}
              </div>
            </div>

            {/* Mandatory Anti-Fraud National ID Card Photos */}
            <div className="pt-4 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-bold text-[#1F130D]">
                    Mandatory Anti-Fraud Check: National ID Card Images
                  </h2>
                  <p className="text-xs text-[#574134] mt-0.5">
                    Upload clear JPG/PNG photos of both Front and Back sides of your National ID card. Non-image or tiny files are automatically rejected.
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#92400E] whitespace-nowrap tabular-nums">
                  {(idFrontImg ? 1 : 0) + (idBackImg ? 1 : 0)}/2 Photos Verified
                </span>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#574134] mb-1.5">
                  National ID Number
                </label>
                <input
                  type="text"
                  required
                  minLength={5}
                  value={nationalIdNumber}
                  onChange={(e) => setNationalIdNumber(e.target.value)}
                  placeholder="e.g., 34892014"
                  className="w-full sm:max-w-xs min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* National ID Front */}
                <div className="glass-subsurface rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1F130D]">
                      1. National ID — Front Side
                    </span>
                    {idFrontImg && (
                      <span className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                        Photo Ready
                      </span>
                    )}
                  </div>
                  <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-md cursor-pointer whitespace-nowrap">
                    <Camera className="w-3.5 h-3.5 text-[#FACC15]" />
                    <span>{idFrontImg ? 'Replace Front Photo' : 'Upload Front Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) =>
                        void handleImagePick(
                          e.target.files?.[0],
                          'doc_national_id',
                          'front',
                          setIdFrontImg,
                        )
                      }
                      className="sr-only"
                    />
                  </label>
                  {idFrontImg ? (
                    <div className="space-y-1.5">
                      <img
                        src={idFrontImg.previewDataUrl}
                        alt="National ID front preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-28 object-cover rounded-xl shadow-sm"
                      />
                      <p className="font-mono text-[10px] text-[#785E4F] truncate tabular-nums">
                        {idFrontImg.dimensions} · {idFrontImg.fileSizeLabel} · {idFrontImg.fingerprint}
                      </p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#785E4F]">
                      JPG or PNG photo showing portrait and ID number clearly.
                    </p>
                  )}
                </div>

                {/* National ID Back */}
                <div className="glass-subsurface rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1F130D]">
                      2. National ID — Back Side
                    </span>
                    {idBackImg && (
                      <span className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                        Photo Ready
                      </span>
                    )}
                  </div>
                  <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-md cursor-pointer whitespace-nowrap">
                    <Camera className="w-3.5 h-3.5 text-[#FACC15]" />
                    <span>{idBackImg ? 'Replace Back Photo' : 'Upload Back Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) =>
                        void handleImagePick(
                          e.target.files?.[0],
                          'doc_national_id',
                          'back',
                          setIdBackImg,
                        )
                      }
                      className="sr-only"
                    />
                  </label>
                  {idBackImg ? (
                    <div className="space-y-1.5">
                      <img
                        src={idBackImg.previewDataUrl}
                        alt="National ID back preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-28 object-cover rounded-xl shadow-sm"
                      />
                      <p className="font-mono text-[10px] text-[#785E4F] truncate tabular-nums">
                        {idBackImg.dimensions} · {idBackImg.fileSizeLabel} · {idBackImg.fingerprint}
                      </p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#785E4F]">
                      JPG or PNG photo showing fingerprint &amp; district/division details.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Passport Question */}
            <div className="pt-2 space-y-3">
              <label className="block text-sm font-semibold text-[#1F130D]">
                Do you currently have a valid International Passport?
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() => setHasPassportChoice('yes')}
                  className={`p-4 text-left rounded-2xl transition-all cursor-pointer ${
                    hasPassportChoice === 'yes'
                      ? 'glass-espresso text-white'
                      : 'glass-subsurface hover:bg-white/90 text-[#1F130D]'
                  }`}
                >
                  <p
                    className={`text-sm font-semibold ${
                      hasPassportChoice === 'yes' ? 'text-[#FACC15]' : 'text-[#1F130D]'
                    }`}
                  >
                    Yes, I have a passport
                  </p>
                  <p
                    className={`text-xs mt-0.5 ${
                      hasPassportChoice === 'yes' ? 'text-[#E7D8C5]' : 'text-[#574134]'
                    }`}
                  >
                    Enter passport details and upload a clear bio-data page photo.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setHasPassportChoice('no')}
                  className={`p-4 text-left rounded-2xl transition-all cursor-pointer ${
                    hasPassportChoice === 'no'
                      ? 'glass-amber text-[#1F130D]'
                      : 'glass-subsurface hover:bg-white/90 text-[#1F130D]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#1F130D]">
                    No, I do not have a passport yet
                  </p>
                  <p className="text-xs text-[#574134] mt-0.5">
                    Request guided eCitizen passport processing (KSh 12,500).
                  </p>
                </button>
              </div>
            </div>

            {/* If YES -> Passport Number, Expiry & Bio-Data Image */}
            {hasPassportChoice === 'yes' && (
              <div className="pt-2 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#574134] mb-1.5">
                      International Passport Number
                    </label>
                    <input
                      type="text"
                      required
                      value={passportNumber}
                      onChange={(e) => setPassportNumber(e.target.value)}
                      placeholder="e.g., AK0987654"
                      className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#574134] mb-1.5">
                      Passport Expiry Date
                    </label>
                    <input
                      type="date"
                      required
                      value={passportExpiry}
                      onChange={(e) => setPassportExpiry(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                    />
                  </div>
                </div>

                <div className="glass-amber rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#1F130D]">
                      Passport Bio-Data Page Photo (Required)
                    </p>
                    <p className="text-[11px] text-[#574134] mt-0.5">
                      {passportImg
                        ? `${passportImg.fileName} · ${passportImg.dimensions} · ${passportImg.fingerprint}`
                        : 'Upload a clear photo of your passport photo page (JPG/PNG).'}
                    </p>
                  </div>
                  <label className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl cursor-pointer shrink-0 whitespace-nowrap shadow-md">
                    <Camera className="w-3.5 h-3.5 text-[#FACC15]" />
                    <span>{passportImg ? 'Replace Passport Photo' : 'Upload Passport Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) =>
                        void handleImagePick(
                          e.target.files?.[0],
                          'doc_passport',
                          'front',
                          setPassportImg,
                        )
                      }
                      className="sr-only"
                    />
                  </label>
                </div>

                {passportImg && (
                  <img
                    src={passportImg.previewDataUrl}
                    alt="Passport bio-data preview"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-40 object-cover rounded-2xl shadow-md"
                  />
                )}
              </div>
            )}

            {/* If NO -> Demand Passport Processing Fee in KSh */}
            {hasPassportChoice === 'no' && (
              <div className="p-5 glass-amber rounded-2xl space-y-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-[#92400E] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-[#1F130D]">
                      Passport Processing Fee Required: KSh 12,500
                    </p>
                    <p className="text-xs text-[#3B2316] mt-1 leading-relaxed">
                      A valid international passport is required before you can complete visa filing or travel abroad. Our team handles your eCitizen passport application, document packaging, and biometrics appointment booking for a one-time fee of{' '}
                      <strong className="font-mono">KSh 12,500</strong>.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handlePayPassportFeeNow}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 rounded-xl shadow-[0_10px_22px_-8px_rgba(234,179,8,0.5)] cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>
                      {busy
                        ? 'Confirming M-Pesa Payment...'
                        : 'Pay KSh 12,500 Passport Fee via M-Pesa / Card'}
                    </span>
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-md cursor-pointer"
                  >
                    <span>Continue &amp; Pay Later on Dashboard</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#FACC15]" />
                  </button>
                </div>
              </div>
            )}

            {hasPassportChoice === 'yes' && (
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 rounded-xl shadow-[0_12px_26px_-8px_rgba(234,179,8,0.55)] cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{busy ? 'Verifying & Saving...' : 'Verify ID & Enter Dashboard'}</span>
                </button>
              </div>
            )}
          </form>
        </div>
      </motion.div>
    </div>
  );
};
