import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  FileText,
  Lock,
  Plane,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  getDocPreviewFromLocal,
  processDocumentImage,
  saveDocPreviewToLocal,
  type ProcessedDocImage,
} from '../lib/docImageProcessor';
import { formatKes } from '../lib/validation';
import { validateFlightItinerary } from '../lib/workflow';
import { EDUCATION_LEVEL_OPTIONS, GENDER_OPTIONS } from '../lib/registration';
import type {
  DocumentStatus,
  FeeItem,
  FlightBooking,
  FlightStatus,
  JobApplication,
  UserProfile,
  VaultDocument,
} from '../types/portal';
import type { PaymentRequest } from './PaymentModal';
import { useToast } from './ToastProvider';

interface GuidedApplicationStepsProps {
  uid: string;
  app: JobApplication;
  profile: UserProfile | null;
  documents: VaultDocument[];
  fees: FeeItem[];
  flight: FlightBooking | null;
  onRequestPayment?: (req: PaymentRequest) => void;
  onPayStepFee: (fee: FeeItem, paymentRef: string) => Promise<void>;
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
  onCompleteStep: (stepNumber: number, note: string) => Promise<void>;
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
}

export const GuidedApplicationSteps: React.FC<GuidedApplicationStepsProps> = ({
  uid,
  app,
  profile,
  documents,
  fees,
  flight,
  onRequestPayment,
  onPayStepFee,
  onPayPassportFee,
  onSaveProfileAndCompleteStep1,
  onUploadDoc,
  onCompleteStep,
  onSaveFlightAndCompleteStep5,
}) => {
  const { notify } = useToast();
  const appFees = fees.filter((f) => f.applicationId === app.id);

  const firstPendingStep =
    app.visaSteps.find((s) => s.status !== 'Completed')?.stepNumber || 5;
  const [expandedStep, setExpandedStep] = useState<number>(firstPendingStep);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Step 1: Guided Application Form state
  const nationalIdDoc = documents.find((d) => d.docType === 'National ID');
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [locality, setLocality] = useState(profile?.locality || '');
  const [gender, setGender] = useState(profile?.gender || '');
  const [educationLevel, setEducationLevel] = useState(profile?.educationLevel || '');
  const [languages, setLanguages] = useState(profile?.languages || '');
  const [nationality, setNationality] = useState(profile?.nationality || 'Kenya');
  const [nationalIdNumber, setNationalIdNumber] = useState(
    profile?.nationalIdNumber || nationalIdDoc?.referenceNumber || '',
  );
  const [step1IdFront, setStep1IdFront] = useState<ProcessedDocImage | null>(null);
  const [step1IdBack, setStep1IdBack] = useState<ProcessedDocImage | null>(null);
  const [showIdReplacer, setShowIdReplacer] = useState(false);
  const [step1Error, setStep1Error] = useState<string | null>(null);
  const [passportNumber, setPassportNumber] = useState(profile?.passportNumber || '');
  const [passportExpiry, setPassportExpiry] = useState(profile?.passportExpiry || '');
  const [experienceYears, setExperienceYears] = useState(profile?.experienceYears ?? 2);
  const [emergencyContactName, setEmergencyContactName] = useState(
    profile?.emergencyContactName || '',
  );
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(
    profile?.emergencyContactPhone || '',
  );

  // Step 2: Inline document image submission state
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [docRef, setDocRef] = useState('');
  const [frontImg, setFrontImg] = useState<ProcessedDocImage | null>(null);
  const [backImg, setBackImg] = useState<ProcessedDocImage | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  // Step 3: Employer Contract & Permit Filing state
  const [contractRef, setContractRef] = useState(
    `EMP-${app.caseNumber.slice(-5)}`,
  );
  const [contractTermsChecked, setContractTermsChecked] = useState(false);
  const [permitFilingChecked, setPermitFilingChecked] = useState(false);
  const [step3Error, setStep3Error] = useState<string | null>(null);

  // Step 4: Embassy Visa & Medical state
  const [medicalRef, setMedicalRef] = useState(
    `IOM-NBO-${app.caseNumber.slice(-4)}`,
  );
  const [biometricsRef, setBiometricsRef] = useState(
    `VFS-KE-${app.caseNumber.slice(-4)}`,
  );
  const [visaStampedChecked, setVisaStampedChecked] = useState(false);
  const [step4Error, setStep4Error] = useState<string | null>(null);

  // Step 5: Flight Form state
  const [airline, setAirline] = useState(flight?.airline || '');
  const [flightNumber, setFlightNumber] = useState(flight?.flightNumber || '');
  const [originAirport, setOriginAirport] = useState(flight?.originAirport || '');
  const [destinationAirport, setDestinationAirport] = useState(
    flight?.destinationAirport || `${app.city} Intl Airport`,
  );
  const [departureDate, setDepartureDate] = useState(flight?.departureDate || '');
  const [arrivalDate, setArrivalDate] = useState(flight?.arrivalDate || '');
  const [bookingRef, setBookingRef] = useState(flight?.bookingRef || '');
  const [step5Error, setStep5Error] = useState<string | null>(null);

  useEffect(() => {
    setExpandedStep(firstPendingStep);
    setContractRef(`EMP-${app.caseNumber.slice(-5)}`);
    setMedicalRef(`IOM-NBO-${app.caseNumber.slice(-4)}`);
    setBiometricsRef(`VFS-KE-${app.caseNumber.slice(-4)}`);
    setContractTermsChecked(false);
    setPermitFilingChecked(false);
    setVisaStampedChecked(false);
    setStep3Error(null);
    setStep4Error(null);
    setStep5Error(null);
  }, [app.id, app.caseNumber, firstPendingStep]);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '');
      setEmail(profile.email || '');
      setPhone(profile.phone || '');
      setLocality(profile.locality || '');
      setGender(profile.gender || '');
      setEducationLevel(profile.educationLevel || '');
      setLanguages(profile.languages || '');
      setNationality(profile.nationality || 'Kenya');
      setNationalIdNumber(
        profile.nationalIdNumber || nationalIdDoc?.referenceNumber || '',
      );
      setPassportNumber(profile.passportNumber || '');
      setPassportExpiry(profile.passportExpiry || '');
      setExperienceYears(profile.experienceYears ?? 2);
      setEmergencyContactName(profile.emergencyContactName || '');
      setEmergencyContactPhone(profile.emergencyContactPhone || '');
    }
  }, [profile, nationalIdDoc?.referenceNumber]);

  useEffect(() => {
    if (flight) {
      setAirline(
        flight.airline === 'Pending Step 5 Flight Booking' ? '' : flight.airline,
      );
      setFlightNumber(flight.flightNumber === 'TBD' ? '' : flight.flightNumber);
      setOriginAirport(
        flight.originAirport === 'Home International Airport' ? '' : flight.originAirport,
      );
      setDestinationAirport(flight.destinationAirport || `${app.city} Intl Airport`);
      setDepartureDate(
        flight.departureDate === 'Pending Step 4 Visa' ? '' : flight.departureDate,
      );
      setArrivalDate(
        flight.arrivalDate === 'Pending Step 4 Visa' ? '' : flight.arrivalDate,
      );
      setBookingRef(flight.bookingRef === 'PENDING' ? '' : flight.bookingRef);
    }
  }, [flight, app.city]);

  const handlePayFee = async (fee: FeeItem) => {
    const confirmPayment = async (refCode: string) => {
      setBusyAction(`pay_${fee.stepNumber}`);
      try {
        await onPayStepFee(fee, refCode);
        setExpandedStep(fee.stepNumber);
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
        setBusyAction(null);
      }
    };

    if (onRequestPayment) {
      onRequestPayment({
        title: fee.stepLabel,
        subtitle: `${fee.feeLabel} · ${app.jobTitle}`,
        amount: fee.amount,
        currency: fee.currency,
        onConfirm: confirmPayment,
      });
      return;
    }

    const fallbackRef = `MPESA-${fee.stepNumber}-${Math.floor(10000 + Math.random() * 90000)}`;
    await confirmPayment(fallbackRef);
  };

  const handlePayPassportClick = async () => {
    const confirmPassportPay = async (refCode: string) => {
      setBusyAction('pay_passport');
      try {
        await onPayPassportFee(refCode);
        notify(
          'success',
          'Passport Processing Paid',
          `Receipt ${refCode} confirmed for KSh 12,500 eCitizen filing.`,
        );
      } catch (err) {
        notify(
          'error',
          'Payment failed',
          err instanceof Error ? err.message : 'Unable to process passport fee.',
        );
        throw err;
      } finally {
        setBusyAction(null);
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

  const handlePickStep1IdImage = async (
    file: File | undefined,
    side: 'front' | 'back',
    setter: (img: ProcessedDocImage | null) => void,
  ) => {
    if (!file) return;
    setStep1Error(null);
    try {
      const processed = await processDocumentImage(file);
      saveDocPreviewToLocal(uid, 'doc_national_id', side, processed.previewDataUrl);
      setter(processed);
    } catch (err) {
      setter(null);
      setStep1Error(err instanceof Error ? err.message : 'Invalid National ID photo.');
    }
  };

  const handleStep1FormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStep1Error(null);

    const trimmedId = nationalIdNumber.trim();
    if (trimmedId.length < 5) {
      setStep1Error('Enter your genuine National ID number (at least 5 characters).');
      return;
    }

    const existingIdFront =
      Boolean(nationalIdDoc?.fileName) && nationalIdDoc?.status !== 'Missing';
    const existingIdBack =
      Boolean(nationalIdDoc?.backFileName) && nationalIdDoc?.status !== 'Missing';

    const hasFront = Boolean(step1IdFront) || existingIdFront;
    const hasBack = Boolean(step1IdBack) || existingIdBack;

    if (!hasFront || !hasBack) {
      setStep1Error(
        'Anti-fraud verification requires clear JPG/PNG photos of BOTH the Front and Back of your National ID Card.',
      );
      return;
    }

    setBusyAction('step1');
    try {
      if (step1IdFront || step1IdBack || nationalIdDoc?.status === 'Missing') {
        await onUploadDoc('doc_national_id', {
          title: nationalIdDoc?.title || 'National Identity Card',
          referenceNumber: trimmedId,
          issueDate: nationalIdDoc?.issueDate || '',
          expiryDate: nationalIdDoc?.expiryDate || '',
          fileName: step1IdFront?.fileName || nationalIdDoc?.fileName || '',
          fileSizeLabel:
            step1IdFront?.fileSizeLabel || nationalIdDoc?.fileSizeLabel || '',
          backFileName: step1IdBack?.fileName || nationalIdDoc?.backFileName || '',
          backFileSizeLabel:
            step1IdBack?.fileSizeLabel || nationalIdDoc?.backFileSizeLabel || '',
          imageDimensions:
            step1IdFront?.dimensions || nationalIdDoc?.imageDimensions || '',
          imageFingerprint:
            step1IdFront?.fingerprint || nationalIdDoc?.imageFingerprint || '',
          status:
            nationalIdDoc?.status === 'Verified' ? 'Verified' : 'Uploaded',
        });
      }

      await onSaveProfileAndCompleteStep1({
        fullName,
        email: email.trim() || profile?.email || '',
        phone,
        locality,
        gender,
        nationality,
        targetRegion: profile?.targetRegion || 'Canada',
        primarySector: profile?.primarySector || app.sector,
        experienceYears: Number(experienceYears),
        passportNumber: profile?.hasPassport === false ? '' : passportNumber,
        passportExpiry: profile?.hasPassport === false ? '' : passportExpiry,
        nationalIdNumber: trimmedId,
        educationLevel: educationLevel || profile?.educationLevel || 'College Diploma / Higher Diploma',
        languages: languages || profile?.languages || 'English (Fluent)',
        skillsSummary: profile?.skillsSummary || '',
        emergencyContactName,
        emergencyContactPhone,
        relocationFormCompleted: true,
      });
      await onCompleteStep(
        1,
        `Application Form & National ID photos submitted for ${app.jobTitle}. Ready for Step 2.`,
      );
      setExpandedStep(2);
      setShowIdReplacer(false);
      notify('success', 'Step 1 Completed', 'Application dossier saved. Proceed to Step 2.');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to submit Step 1 application form.';
      setStep1Error(msg);
      notify('error', 'Step 1 submission failed', msg);
    } finally {
      setBusyAction(null);
    }
  };

  const handlePickStep2Image = async (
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
      setDocError(err instanceof Error ? err.message : 'Invalid document photo.');
    }
  };

  const handleQuickDocUpload = async (e: React.FormEvent, docItem: VaultDocument) => {
    e.preventDefault();
    setDocError(null);

    const needsBackSide = docItem.docType === 'National ID';
    const hasExistingFront = Boolean(docItem.fileName) && docItem.status !== 'Missing';
    const hasExistingBack = Boolean(docItem.backFileName) && docItem.status !== 'Missing';

    if (!frontImg && !hasExistingFront) {
      setDocError(
        `Upload a clear JPG or PNG photo of your ${docItem.title} before saving.`,
      );
      return;
    }

    if (needsBackSide && !backImg && !hasExistingBack) {
      setDocError(
        'Upload BOTH Front and Back photos of your National ID Card to prevent fraud.',
      );
      return;
    }

    setBusyAction(`doc_${docItem.id}`);
    try {
      await onUploadDoc(docItem.id, {
        title: docItem.title,
        referenceNumber: docRef.trim(),
        issueDate: docItem.issueDate || '',
        expiryDate: docItem.expiryDate || '',
        fileName: frontImg?.fileName || docItem.fileName || '',
        fileSizeLabel: frontImg?.fileSizeLabel || docItem.fileSizeLabel || '',
        backFileName: needsBackSide
          ? backImg?.fileName || docItem.backFileName || ''
          : docItem.backFileName || '',
        backFileSizeLabel: needsBackSide
          ? backImg?.fileSizeLabel || docItem.backFileSizeLabel || ''
          : docItem.backFileSizeLabel || '',
        imageDimensions: frontImg?.dimensions || docItem.imageDimensions || '',
        imageFingerprint: frontImg?.fingerprint || docItem.imageFingerprint || '',
        status: 'Uploaded',
      });
      setActiveDocId(null);
      setDocRef('');
      setFrontImg(null);
      setBackImg(null);
      notify('success', 'Document Saved', `${docItem.title} updated in your vault.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save document.';
      setDocError(msg);
      notify('error', 'Upload failed', msg);
    } finally {
      setBusyAction(null);
    }
  };

  const handleStep3Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStep3Error(null);
    if (contractRef.trim().length < 3) {
      setStep3Error('Enter your signed employment contract or permit reference.');
      return;
    }
    if (!contractTermsChecked || !permitFilingChecked) {
      setStep3Error('Confirm both contract review and work permit sponsorship checkboxes.');
      return;
    }

    setBusyAction('step3');
    try {
      await onCompleteStep(
        3,
        `Contract (${contractRef.trim()}) signed and ${app.country} Work Permit filing approved.`,
      );
      setExpandedStep(4);
      notify('success', 'Step 3 Completed', 'Contract & work permit confirmed. Proceed to Step 4.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete Step 3.';
      setStep3Error(msg);
      notify('error', 'Step 3 error', msg);
    } finally {
      setBusyAction(null);
    }
  };

  const handleStep4Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStep4Error(null);
    if (medicalRef.trim().length < 3 || biometricsRef.trim().length < 3) {
      setStep4Error('Enter both IOM/panel medical clearance and VFS biometrics tracking numbers.');
      return;
    }
    if (!visaStampedChecked) {
      setStep4Error('Confirm that biometrics, medicals, and passport visa stamping are complete.');
      return;
    }

    setBusyAction('step4');
    try {
      await onCompleteStep(
        4,
        `Medical (${medicalRef.trim()}) & Biometrics (${biometricsRef.trim()}) cleared — ${app.country} Visa stamped.`,
      );
      setExpandedStep(5);
      notify('success', 'Step 4 Completed', 'Visa stamped. Unlock Step 5 to confirm your flight.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete Step 4.';
      setStep4Error(msg);
      notify('error', 'Step 4 error', msg);
    } finally {
      setBusyAction(null);
    }
  };

  const handleFillSampleItinerary = () => {
    setStep5Error(null);
    setAirline('Kenya Airways');
    setFlightNumber('KQ100');
    setOriginAirport('NBO (Nairobi JKIA)');
    setDestinationAirport(`${app.city} Intl Airport`);
    setDepartureDate('2027-01-18');
    setArrivalDate('2027-01-19');
    setBookingRef('PNR8842K');
  };

  const handleStep5Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStep5Error(null);
    if (!flight) return;

    const validation = validateFlightItinerary({
      airline,
      flightNumber,
      originAirport,
      destinationAirport,
      departureDate,
      arrivalDate,
      bookingRef,
    });
    if (validation.valid === false) {
      setStep5Error(validation.error);
      return;
    }

    setBusyAction('step5');
    try {
      await onSaveFlightAndCompleteStep5(flight.id, {
        airline: airline.trim(),
        flightNumber: flightNumber.trim().toUpperCase(),
        originAirport: originAirport.trim(),
        destinationAirport: destinationAirport.trim(),
        departureDate,
        arrivalDate,
        bookingRef: bookingRef.trim().toUpperCase(),
        status: 'Ticket Issued',
        baggageAllowance: '2 x 23kg Checked',
        transitCity: 'Direct / 1-Stop Hub',
        terminalNotes: 'Arrival reception & city registration scheduled.',
      });
      await onCompleteStep(
        5,
        `Flight ${flightNumber.trim().toUpperCase()} (${bookingRef.trim().toUpperCase()}) & arrival settlement completed.`,
      );
      notify(
        'success',
        'Relocation Flight Confirmed',
        `${airline.trim()} ${flightNumber.trim().toUpperCase()} (${bookingRef.trim().toUpperCase()}) recorded.`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save flight itinerary.';
      setStep5Error(msg);
      notify('error', 'Flight save failed', msg);
    } finally {
      setBusyAction(null);
    }
  };

  const coreDocs = documents.filter((d) =>
    ['International Passport', 'National ID', 'Birth Certificate'].includes(d.docType),
  );
  const coreDocsUploadedCount = coreDocs.filter((d) => d.status !== 'Missing').length;
  const needsPassportFee =
    profile?.hasPassport === false && profile?.passportFeeStatus !== 'Paid';

  return (
    <section className="glass-panel rounded-2xl overflow-hidden p-5 sm:p-6 space-y-4">
      {/* Ledger Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-base font-bold text-[#1F130D]">
          5-Step Relocation Milestone Ledger
        </h3>
        <span className="font-mono text-xs font-medium text-[#92400E] tabular-nums">
          All fees in Kenyan Shillings (KSh)
        </span>
      </div>

      {/* Clickable 5-Step Progress Strip */}
      <div className="grid grid-cols-5 gap-2">
        {app.visaSteps.map((step) => {
          const fee = appFees.find((f) => f.stepNumber === step.stepNumber);
          const isPaid = !fee || fee.status === 'Paid' || fee.status === 'Waived';
          const isCompleted = step.status === 'Completed';
          const isSelected = expandedStep === step.stepNumber;
          return (
            <button
              key={step.stepNumber}
              type="button"
              onClick={() => setExpandedStep(step.stepNumber)}
              className={`px-2.5 py-2.5 rounded-xl text-left transition-all cursor-pointer ${
                isSelected
                  ? 'glass-espresso text-white'
                  : isCompleted
                    ? 'glass-amber text-[#1F130D]'
                    : 'bg-white/60 hover:bg-white/90 text-[#574134] shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`font-mono text-[11px] font-bold tabular-nums ${
                    isSelected
                      ? 'text-[#FACC15]'
                      : isCompleted
                        ? 'text-emerald-800'
                        : isPaid
                          ? 'text-[#1F130D]'
                          : 'text-[#8C705C]'
                  }`}
                >
                  {isCompleted ? '✓ ' : ''}0{step.stepNumber}
                </span>
                <span
                  className={`hidden sm:inline font-mono text-[10px] tabular-nums ${
                    isSelected ? 'text-[#E7D8C5]' : 'text-[#785E4F]'
                  }`}
                >
                  {isCompleted ? 'Done' : isPaid ? 'Open' : 'Due'}
                </span>
              </div>
              <p className="text-[11px] font-semibold line-clamp-2 leading-snug mt-1">{step.title}</p>
            </button>
          );
        })}
      </div>

      {/* Borderless Glass Step Cards */}
      <div className="space-y-3">
        {app.visaSteps.map((step) => {
          const fee = appFees.find((f) => f.stepNumber === step.stepNumber);
          const isPaid = !fee || fee.status === 'Paid' || fee.status === 'Waived';
          const isCompleted = step.status === 'Completed';
          const isExpanded = expandedStep === step.stepNumber;
          const prevStep = app.visaSteps.find((s) => s.stepNumber === step.stepNumber - 1);
          const prevCompleted = step.stepNumber === 1 || prevStep?.status === 'Completed';

          return (
            <div
              key={step.stepNumber}
              className={`rounded-2xl overflow-hidden transition-shadow ${
                isExpanded
                  ? 'bg-white/85 shadow-[0_18px_40px_-14px_rgba(35,22,16,0.14)]'
                  : 'glass-subsurface'
              }`}
            >
              {/* Step Row Trigger */}
              <button
                type="button"
                onClick={() => setExpandedStep(isExpanded ? 0 : step.stepNumber)}
                className={`w-full px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left transition-colors duration-150 cursor-pointer ${
                  isExpanded ? 'bg-[#FEF3C7]/45' : 'hover:bg-white/60'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-xl font-mono text-xs font-bold tabular-nums flex items-center justify-center shrink-0 mt-0.5 ${
                      isCompleted
                        ? 'bg-[#231610] text-[#FACC15]'
                        : isPaid
                          ? 'bg-[#FACC15] text-[#1F130D]'
                          : 'bg-[#231610]/10 text-[#574134]'
                    }`}
                  >
                    {isCompleted ? '✓' : `0${step.stepNumber}`}
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-[#1F130D] leading-snug">
                      Step {step.stepNumber}: {step.title}
                    </p>
                    <p className="text-xs text-[#574134] mt-0.5 leading-snug">
                      {step.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 pl-11 sm:pl-0 pt-2 sm:pt-0 shrink-0">
                  {fee && (
                    <div className="flex sm:flex-col items-baseline sm:items-end gap-2 sm:gap-0 sm:text-right">
                      <span className="font-mono text-xs font-bold text-[#1F130D] tabular-nums whitespace-nowrap">
                        {formatKes(fee.amount, fee.currency)}
                      </span>
                      <span
                        className={`text-[11px] font-semibold whitespace-nowrap ${
                          isPaid ? 'text-emerald-700' : 'text-[#92400E]'
                        }`}
                      >
                        {isPaid ? 'Paid' : 'Due'}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-semibold whitespace-nowrap ${
                        isCompleted
                          ? 'text-emerald-700'
                          : isPaid
                            ? 'text-[#1F130D]'
                            : 'text-[#8C705C]'
                      }`}
                    >
                      {isCompleted ? 'Completed' : isPaid ? 'In Progress' : 'Locked'}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-[#785E4F] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#785E4F] shrink-0" />
                    )}
                  </div>
                </div>
              </button>

              {/* Animated Expanded Workspace Panel */}
              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="px-5 pb-6 pt-4 space-y-5">
                      {!prevCompleted && (
                        <div className="py-2.5 px-3.5 bg-[#231610]/[0.04] rounded-xl text-xs text-[#574134]">
                          Complete Step {step.stepNumber - 1} first to proceed in order.
                        </div>
                      )}

                      {/* Pay-to-Unlock Strip */}
                      {fee && !isPaid && (
                        <div className="p-4 glass-espresso text-white rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="space-y-1">
                            <p className="text-xs font-bold text-white flex items-center gap-1.5">
                              <Lock className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
                              <span>{fee.feeLabel}</span>
                            </p>
                            <p className="text-xs text-[#E7D8C5]">{fee.notes}</p>
                          </div>
                          <button
                            type="button"
                            disabled={busyAction === `pay_${fee.stepNumber}` || !prevCompleted}
                            onClick={() => void handlePayFee(fee)}
                            className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-50 rounded-xl shadow-[0_8px_20px_-6px_rgba(250,204,21,0.5)] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>
                              {busyAction === `pay_${fee.stepNumber}`
                                ? 'Confirming Payment...'
                                : `Pay ${formatKes(fee.amount, fee.currency)} via M-Pesa / Card`}
                            </span>
                          </button>
                        </div>
                      )}

                      {/* Step 1 Form + National ID Verification */}
                      {isPaid && step.stepNumber === 1 && (
                        <form onSubmit={handleStep1FormSubmit} className="space-y-5">
                          <div className="glass-espresso text-white rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-4">
                            <div className="flex items-center gap-2 text-xs font-semibold">
                              <FileText className="w-4 h-4 text-[#FACC15] shrink-0" />
                              <span>Application Dossier Open — {app.jobTitle}</span>
                            </div>
                            {fee?.paymentReference && (
                              <span className="font-mono text-[11px] font-semibold text-[#FACC15] tabular-nums whitespace-nowrap pl-6 sm:pl-0">
                                Receipt: {fee.paymentReference}
                              </span>
                            )}
                          </div>

                          {step1Error && (
                            <div className="p-3 bg-red-50/90 rounded-xl text-xs text-red-800 font-medium flex items-start gap-2">
                              <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                              <span>{step1Error}</span>
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div>
                              <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                Full Legal Name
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
                              <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                WhatsApp / Phone
                              </label>
                              <input
                                type="text"
                                required
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="+254 7XX XXX XXX"
                                className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                Nationality
                              </label>
                              <input
                                type="text"
                                required
                                value={nationality}
                                onChange={(e) => setNationality(e.target.value)}
                                className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                Email Address
                              </label>
                              <input
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                Locality (Town / County)
                              </label>
                              <input
                                type="text"
                                required
                                value={locality}
                                onChange={(e) => setLocality(e.target.value)}
                                placeholder="e.g., Eldoret, Uasin Gishu"
                                className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                Gender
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
                              <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                Level of Education
                              </label>
                              <select
                                required
                                value={educationLevel}
                                onChange={(e) => setEducationLevel(e.target.value)}
                                className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                              >
                                <option value="">Select education...</option>
                                {educationLevel &&
                                  !EDUCATION_LEVEL_OPTIONS.includes(
                                    educationLevel as (typeof EDUCATION_LEVEL_OPTIONS)[number],
                                  ) && <option value={educationLevel}>{educationLevel}</option>}
                                {EDUCATION_LEVEL_OPTIONS.map((edu) => (
                                  <option key={edu} value={edu}>
                                    {edu}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                Languages Spoken
                              </label>
                              <input
                                type="text"
                                required
                                value={languages}
                                onChange={(e) => setLanguages(e.target.value)}
                                placeholder="English, Kiswahili"
                                className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                Years Experience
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

                            {profile?.hasPassport === false ? (
                              <div className="sm:col-span-2 py-2.5 px-3.5 glass-amber rounded-xl flex flex-col justify-center">
                                <p className="text-[11px] font-bold text-[#78350F]">
                                  Passport Status: eCitizen Processing (KSh 12,500)
                                </p>
                                <p className="text-xs text-[#3B2316] mt-0.5">
                                  {profile.passportFeeStatus === 'Paid'
                                    ? `Fee Paid (${profile.passportFeeRef || 'Confirmed'}) — number updates once issued.`
                                    : 'Pending passport processing fee — pay in Profile or Step 2.'}
                                </p>
                              </div>
                            ) : (
                              <>
                                <div>
                                  <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                    Passport Number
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
                                    Passport Expiry
                                  </label>
                                  <input
                                    type="date"
                                    required
                                    value={passportExpiry}
                                    onChange={(e) => setPassportExpiry(e.target.value)}
                                    className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                                  />
                                </div>
                              </>
                            )}

                            <div>
                              <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                Emergency Contact Name
                              </label>
                              <input
                                type="text"
                                required
                                value={emergencyContactName}
                                onChange={(e) => setEmergencyContactName(e.target.value)}
                                placeholder="Next of kin name"
                                className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                Emergency Phone
                              </label>
                              <input
                                type="text"
                                required
                                value={emergencyContactPhone}
                                onChange={(e) => setEmergencyContactPhone(e.target.value)}
                                placeholder="+254 7XX XXX XXX"
                                className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                              />
                            </div>
                          </div>

                          {/* National ID Anti-Fraud Section */}
                          {(() => {
                            const savedFrontThumb = getDocPreviewFromLocal(
                              uid,
                              'doc_national_id',
                              'front',
                            );
                            const savedBackThumb = getDocPreviewFromLocal(
                              uid,
                              'doc_national_id',
                              'back',
                            );
                            const hasStoredFront =
                              Boolean(nationalIdDoc?.fileName) &&
                              nationalIdDoc?.status !== 'Missing';
                            const hasStoredBack =
                              Boolean(nationalIdDoc?.backFileName) &&
                              nationalIdDoc?.status !== 'Missing';

                            const activeFrontPreview =
                              step1IdFront?.previewDataUrl || savedFrontThumb;
                            const activeBackPreview =
                              step1IdBack?.previewDataUrl || savedBackThumb;
                            const readyCount =
                              (step1IdFront || hasStoredFront ? 1 : 0) +
                              (step1IdBack || hasStoredBack ? 1 : 0);
                            const bothAlreadyStored = hasStoredFront && hasStoredBack;

                            return (
                              <div className="pt-2 space-y-4">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                  <div>
                                    <p className="text-xs font-bold text-[#1F130D]">
                                      Mandatory Anti-Fraud Check: National ID Card Photos
                                    </p>
                                    <p className="text-xs text-[#574134] mt-0.5">
                                      National ID number and Front &amp; Back photos confirm your identity before screening.
                                    </p>
                                  </div>
                                  <span className="font-mono text-xs font-semibold text-[#92400E] whitespace-nowrap tabular-nums">
                                    {readyCount}/2 Ready
                                  </span>
                                </div>

                                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                                  <div className="w-full sm:max-w-xs">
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
                                      className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                                    />
                                  </div>

                                  {bothAlreadyStored && (
                                    <button
                                      type="button"
                                      onClick={() => setShowIdReplacer((v) => !v)}
                                      className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[#1F130D] bg-[#231610]/[0.07] hover:bg-[#231610]/[0.14] rounded-xl cursor-pointer whitespace-nowrap self-start sm:self-end"
                                    >
                                      {showIdReplacer ? 'Hide ID Uploaders' : 'Replace ID Photos'}
                                    </button>
                                  )}
                                </div>

                                {bothAlreadyStored && !showIdReplacer && (
                                  <div className="bg-emerald-950/[0.06] rounded-xl px-4 py-3 text-xs text-emerald-950 flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                                      <span className="truncate">
                                        On file: {nationalIdDoc?.fileName} &amp; {nationalIdDoc?.backFileName} ({nationalIdDoc?.status})
                                      </span>
                                    </div>
                                    <span className="font-mono text-[11px] font-semibold text-emerald-800 whitespace-nowrap shrink-0">
                                      2/2 Verified
                                    </span>
                                  </div>
                                )}

                                {(!bothAlreadyStored || showIdReplacer) && (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div className="glass-subsurface rounded-xl p-4 space-y-3">
                                      <p className="text-xs font-semibold text-[#1F130D]">
                                        1. National ID — Front Side
                                      </p>
                                      <label className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-sm cursor-pointer whitespace-nowrap">
                                        <Camera className="w-3.5 h-3.5 text-[#FACC15]" />
                                        <span>
                                          {activeFrontPreview || hasStoredFront
                                            ? 'Replace Front Photo'
                                            : 'Upload Front Photo'}
                                        </span>
                                        <input
                                          type="file"
                                          accept="image/jpeg,image/png,image/webp"
                                          onChange={(e) =>
                                            void handlePickStep1IdImage(
                                              e.target.files?.[0],
                                              'front',
                                              setStep1IdFront,
                                            )
                                          }
                                          className="sr-only"
                                        />
                                      </label>
                                      {activeFrontPreview ? (
                                        <img
                                          src={activeFrontPreview}
                                          alt="National ID front preview"
                                          referrerPolicy="no-referrer"
                                          className="w-full h-24 object-cover rounded-xl shadow-sm"
                                        />
                                      ) : hasStoredFront ? (
                                        <p className="font-mono text-[11px] text-emerald-700">
                                          Saved on file: {nationalIdDoc?.fileName}
                                        </p>
                                      ) : null}
                                    </div>

                                    <div className="glass-subsurface rounded-xl p-4 space-y-3">
                                      <p className="text-xs font-semibold text-[#1F130D]">
                                        2. National ID — Back Side
                                      </p>
                                      <label className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-sm cursor-pointer whitespace-nowrap">
                                        <Camera className="w-3.5 h-3.5 text-[#FACC15]" />
                                        <span>
                                          {activeBackPreview || hasStoredBack
                                            ? 'Replace Back Photo'
                                            : 'Upload Back Photo'}
                                        </span>
                                        <input
                                          type="file"
                                          accept="image/jpeg,image/png,image/webp"
                                          onChange={(e) =>
                                            void handlePickStep1IdImage(
                                              e.target.files?.[0],
                                              'back',
                                              setStep1IdBack,
                                            )
                                          }
                                          className="sr-only"
                                        />
                                      </label>
                                      {activeBackPreview ? (
                                        <img
                                          src={activeBackPreview}
                                          alt="National ID back preview"
                                          referrerPolicy="no-referrer"
                                          className="w-full h-24 object-cover rounded-xl shadow-sm"
                                        />
                                      ) : hasStoredBack ? (
                                        <p className="font-mono text-[11px] text-emerald-700">
                                          Saved on file: {nationalIdDoc?.backFileName}
                                        </p>
                                      ) : null}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })()}

                          <div className="flex justify-end pt-1">
                            <button
                              type="submit"
                              disabled={busyAction === 'step1' || isCompleted}
                              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 text-xs font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-50 rounded-xl shadow-[0_10px_22px_-8px_rgba(234,179,8,0.5)] transition-all duration-150 cursor-pointer"
                            >
                              {isCompleted
                                ? 'Application Form Submitted'
                                : busyAction === 'step1'
                                  ? 'Verifying & Saving...'
                                  : 'Submit Application Form & Continue to Step 2'}
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Step 2: Document Submission & Verification */}
                      {isPaid && step.stepNumber === 2 && (
                        <div className="space-y-4">
                          {needsPassportFee && (
                            <div className="p-4 glass-amber rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="flex items-start gap-2.5">
                                <AlertTriangle className="w-4 h-4 text-[#92400E] shrink-0 mt-0.5" />
                                <div className="text-xs">
                                  <p className="font-bold text-[#1F130D]">
                                    Passport Processing Fee Due:{' '}
                                    <span className="font-mono tabular-nums">KSh 12,500</span>
                                  </p>
                                  <p className="text-[#3B2316] mt-0.5">
                                    Pay the KSh 12,500 passport processing fee so our desk files your passport while verifying your ID &amp; Birth Certificate.
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={busyAction === 'pay_passport'}
                                onClick={() => void handlePayPassportClick()}
                                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 rounded-xl shadow-md whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                <span>
                                  {busyAction === 'pay_passport'
                                    ? 'Confirming...'
                                    : 'Pay KSh 12,500'}
                                </span>
                              </button>
                            </div>
                          )}

                          <p className="text-xs text-[#574134]">
                            Upload clear JPG/PNG document photos below ({coreDocsUploadedCount}/3 submitted). National ID requires both Front and Back images.
                          </p>

                          <div className="space-y-2.5">
                            {coreDocs.map((docItem) => {
                              const isNationalId = docItem.docType === 'National ID';
                              const frontThumb = getDocPreviewFromLocal(
                                uid,
                                docItem.id,
                                'front',
                              );
                              const backThumb = isNationalId
                                ? getDocPreviewFromLocal(uid, docItem.id, 'back')
                                : null;

                              return (
                                <div key={docItem.id} className="glass-subsurface rounded-xl p-4">
                                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                    <div className="space-y-1">
                                      <p className="text-xs font-semibold text-[#1F130D]">
                                        {docItem.title}
                                      </p>
                                      <p className="text-[11px] text-[#574134]">
                                        Status:{' '}
                                        <span className="font-semibold text-[#1F130D]">
                                          {docItem.status}
                                        </span>
                                        {docItem.fileName ? ` · Front: ${docItem.fileName}` : ''}
                                        {docItem.backFileName
                                          ? ` · Back: ${docItem.backFileName}`
                                          : ''}
                                        {docItem.imageDimensions
                                          ? ` · ${docItem.imageDimensions}`
                                          : ''}
                                      </p>
                                      {docItem.imageFingerprint && (
                                        <p className="font-mono text-[10px] text-[#785E4F]">
                                          Audit Hash: {docItem.imageFingerprint}
                                        </p>
                                      )}
                                      {docItem.officerNote && (
                                        <p className="text-[11px] text-emerald-700">
                                          {docItem.officerNote}
                                        </p>
                                      )}
                                      {(frontThumb || backThumb) && (
                                        <div className="flex items-center gap-2 pt-1.5">
                                          {frontThumb && (
                                            <img
                                              src={frontThumb}
                                              alt={`${docItem.title} front`}
                                              referrerPolicy="no-referrer"
                                              className="h-14 w-24 object-cover rounded-lg shadow-sm"
                                            />
                                          )}
                                          {backThumb && (
                                            <img
                                              src={backThumb}
                                              alt={`${docItem.title} back`}
                                              referrerPolicy="no-referrer"
                                              className="h-14 w-24 object-cover rounded-lg shadow-sm"
                                            />
                                          )}
                                        </div>
                                      )}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveDocId(
                                          activeDocId === docItem.id ? null : docItem.id,
                                        );
                                        setDocRef(docItem.referenceNumber || '');
                                        setFrontImg(null);
                                        setBackImg(null);
                                        setDocError(null);
                                      }}
                                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl cursor-pointer whitespace-nowrap shrink-0 self-start shadow-sm"
                                    >
                                      <Upload className="w-3.5 h-3.5 text-[#FACC15]" />
                                      <span>
                                        {activeDocId === docItem.id
                                          ? 'Close Editor'
                                          : docItem.status === 'Missing'
                                            ? 'Upload Photo'
                                            : 'Update Photo'}
                                      </span>
                                    </button>
                                  </div>

                                  {activeDocId === docItem.id && (
                                    <form
                                      onSubmit={(e) => handleQuickDocUpload(e, docItem)}
                                      className="mt-3 pt-3 space-y-3"
                                    >
                                      {docError && (
                                        <div className="p-2.5 bg-red-50/90 rounded-lg text-xs text-red-800 flex items-center gap-1.5">
                                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                                          <span>{docError}</span>
                                        </div>
                                      )}

                                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                                        <div>
                                          <label className="block text-[11px] font-medium text-[#574134] mb-1">
                                            {isNationalId
                                              ? 'National ID Front Photo (JPG/PNG)'
                                              : 'Document Photo (JPG/PNG)'}
                                          </label>
                                          <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl cursor-pointer shadow-sm">
                                            <Camera className="w-3.5 h-3.5 text-[#FACC15]" />
                                            <span>
                                              {frontImg
                                                ? 'Photo Selected'
                                                : docItem.fileName
                                                  ? 'Replace Front Image'
                                                  : 'Choose Front Image'}
                                            </span>
                                            <input
                                              type="file"
                                              accept="image/jpeg,image/png,image/webp"
                                              onChange={(e) =>
                                                void handlePickStep2Image(
                                                  e.target.files?.[0],
                                                  docItem.id,
                                                  'front',
                                                  setFrontImg,
                                                )
                                              }
                                              className="sr-only"
                                            />
                                          </label>
                                          {frontImg && (
                                            <p className="font-mono text-[10px] text-emerald-700 mt-1 truncate">
                                              {frontImg.fileName} ({frontImg.dimensions})
                                            </p>
                                          )}
                                        </div>

                                        {isNationalId && (
                                          <div>
                                            <label className="block text-[11px] font-medium text-[#574134] mb-1">
                                              National ID Back Photo (JPG/PNG)
                                            </label>
                                            <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl cursor-pointer shadow-sm">
                                              <Camera className="w-3.5 h-3.5 text-[#FACC15]" />
                                              <span>
                                                {backImg
                                                  ? 'Back Photo Selected'
                                                  : docItem.backFileName
                                                    ? 'Replace Back Image'
                                                    : 'Choose Back Image'}
                                              </span>
                                              <input
                                                type="file"
                                                accept="image/jpeg,image/png,image/webp"
                                                onChange={(e) =>
                                                  void handlePickStep2Image(
                                                    e.target.files?.[0],
                                                    docItem.id,
                                                    'back',
                                                    setBackImg,
                                                  )
                                                }
                                                className="sr-only"
                                              />
                                            </label>
                                            {backImg && (
                                              <p className="font-mono text-[10px] text-emerald-700 mt-1 truncate">
                                                {backImg.fileName} ({backImg.dimensions})
                                              </p>
                                            )}
                                          </div>
                                        )}

                                        <div>
                                          <label className="block text-[11px] font-medium text-[#574134] mb-1">
                                            Document Reference / ID Number
                                          </label>
                                          <input
                                            type="text"
                                            required
                                            minLength={4}
                                            value={docRef}
                                            onChange={(e) => setDocRef(e.target.value)}
                                            placeholder="ID / Cert Number"
                                            className="w-full min-h-[40px] px-3 py-2 text-xs font-mono glass-input rounded-xl"
                                          />
                                        </div>
                                      </div>

                                      <div className="flex justify-end gap-2">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setActiveDocId(null);
                                            setDocError(null);
                                          }}
                                          className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-[#574134] bg-[#231610]/[0.07] hover:bg-[#231610]/[0.14] rounded-xl cursor-pointer"
                                        >
                                          Cancel
                                        </button>
                                        <button
                                          type="submit"
                                          disabled={busyAction === `doc_${docItem.id}`}
                                          className="min-h-[40px] px-4 py-2 text-xs font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] rounded-xl shadow-sm cursor-pointer"
                                        >
                                          {busyAction === `doc_${docItem.id}`
                                            ? 'Saving Verified Photo...'
                                            : 'Save Document Photos'}
                                        </button>
                                      </div>
                                    </form>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {!isCompleted && (
                            <div className="flex justify-end">
                              <button
                                type="button"
                                disabled={
                                  needsPassportFee ||
                                  coreDocsUploadedCount < 3 ||
                                  busyAction === 'step2'
                                }
                                onClick={async () => {
                                  setBusyAction('step2');
                                  try {
                                    await onCompleteStep(
                                      2,
                                      'Passport, National ID & Birth Certificate verified and packaged.',
                                    );
                                    setExpandedStep(3);
                                    notify(
                                      'success',
                                      'Step 2 Completed',
                                      'Core documents verified. Proceed to Step 3.',
                                    );
                                  } catch (err) {
                                    notify(
                                      'error',
                                      'Step 2 error',
                                      err instanceof Error
                                        ? err.message
                                        : 'Unable to complete Step 2.',
                                    );
                                  } finally {
                                    setBusyAction(null);
                                  }
                                }}
                                className="min-h-[42px] px-5 py-2.5 text-xs font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-50 rounded-xl shadow-md cursor-pointer"
                              >
                                {needsPassportFee
                                  ? 'Pay KSh 12,500 Passport Fee & Upload Docs to Continue'
                                  : coreDocsUploadedCount < 3
                                    ? `Upload all 3 required docs to continue (${coreDocsUploadedCount}/3)`
                                    : 'Complete Document Review & Continue to Step 3'}
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Step 3: Employer Submission & Work Permit */}
                      {isPaid && step.stepNumber === 3 && (
                        <form onSubmit={handleStep3Submit} className="space-y-4">
                          <div className="glass-subsurface rounded-xl p-4 space-y-2">
                            <p className="text-xs font-semibold text-[#1F130D] flex items-center gap-1.5">
                              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                              <span>Employer Contract &amp; {app.sponsorshipType || 'Work Permit'} Filing</span>
                            </p>
                            <p className="text-xs text-[#574134] leading-relaxed">
                              Employer: <strong className="text-[#1F130D]">{app.employer}</strong> ({app.city}, {app.country}) · Salary:{' '}
                              <span className="font-mono font-semibold text-[#1F130D]">{app.salaryLabel}</span>
                            </p>
                          </div>

                          {step3Error && (
                            <div className="p-3 bg-red-50/90 rounded-xl text-xs text-red-800 flex items-start gap-2">
                              <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                              <span>{step3Error}</span>
                            </div>
                          )}

                          {isCompleted ? (
                            <div className="p-3.5 bg-emerald-950/[0.06] rounded-xl text-xs text-emerald-950">
                              <strong>Completed:</strong> {step.officerNote || 'Contract signed & permit filed.'}
                            </div>
                          ) : (
                            <>
                              <div>
                                <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                  Signed Contract / Employer Permit Reference
                                </label>
                                <input
                                  type="text"
                                  required
                                  value={contractRef}
                                  onChange={(e) => setContractRef(e.target.value)}
                                  className="w-full sm:max-w-xs min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                                />
                              </div>

                              <div className="space-y-2.5 text-xs text-[#3B2316]">
                                <label className="flex items-start gap-2.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={contractTermsChecked}
                                    onChange={(e) => setContractTermsChecked(e.target.checked)}
                                    className="mt-0.5 accent-[#231610]"
                                  />
                                  <span>
                                    I have reviewed the offered salary ({app.salaryLabel}), housing terms, and 24-month employment contract with {app.employer}.
                                  </span>
                                </label>
                                <label className="flex items-start gap-2.5 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={permitFilingChecked}
                                    onChange={(e) => setPermitFilingChecked(e.target.checked)}
                                    className="mt-0.5 accent-[#231610]"
                                  />
                                  <span>
                                    Confirm {app.country} Entry Authorisation / Work Permit sponsorship package is approved.
                                  </span>
                                </label>
                              </div>

                              <div className="flex justify-end">
                                <button
                                  type="submit"
                                  disabled={busyAction === 'step3'}
                                  className="min-h-[42px] px-5 py-2.5 text-xs font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-50 rounded-xl shadow-md cursor-pointer"
                                >
                                  {busyAction === 'step3'
                                    ? 'Recording Permit Approval...'
                                    : 'Confirm Contract & Permit Approved → Step 4'}
                                </button>
                              </div>
                            </>
                          )}
                        </form>
                      )}

                      {/* Step 4: Embassy Visa & Medical Clearance */}
                      {isPaid && step.stepNumber === 4 && (
                        <form onSubmit={handleStep4Submit} className="space-y-4">
                          <div className="glass-subsurface rounded-xl p-4 space-y-1.5">
                            <p className="text-xs font-semibold text-[#1F130D] flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                              <span>Embassy Type D / Work Visa &amp; Panel Medical Filing</span>
                            </p>
                            <p className="text-xs text-[#574134] leading-relaxed">
                              Record your IOM / approved clinic medical clearance and VFS Nairobi biometrics tracking reference once your {app.country} visa vignette is stamped.
                            </p>
                          </div>

                          {step4Error && (
                            <div className="p-3 bg-red-50/90 rounded-xl text-xs text-red-800 flex items-start gap-2">
                              <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                              <span>{step4Error}</span>
                            </div>
                          )}

                          {isCompleted ? (
                            <div className="p-3.5 bg-emerald-950/[0.06] rounded-xl text-xs text-emerald-950">
                              <strong>Completed:</strong> {step.officerNote || 'Medical & Embassy Visa cleared.'}
                            </div>
                          ) : (
                            <>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                  <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                    Panel Medical Clearance Ref
                                  </label>
                                  <input
                                    type="text"
                                    required
                                    value={medicalRef}
                                    onChange={(e) => setMedicalRef(e.target.value)}
                                    className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                    Embassy / VFS Biometrics Tracking Ref
                                  </label>
                                  <input
                                    type="text"
                                    required
                                    value={biometricsRef}
                                    onChange={(e) => setBiometricsRef(e.target.value)}
                                    className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                                  />
                                </div>
                              </div>

                              <label className="flex items-start gap-2.5 text-xs text-[#3B2316] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={visaStampedChecked}
                                  onChange={(e) => setVisaStampedChecked(e.target.checked)}
                                  className="mt-0.5 accent-[#231610]"
                                />
                                <span>
                                  Biometrics captured, panel medical fitness cleared, and {app.country} Work Visa stamped in my passport.
                                </span>
                              </label>

                              <div className="flex justify-end">
                                <button
                                  type="submit"
                                  disabled={busyAction === 'step4'}
                                  className="min-h-[42px] px-5 py-2.5 text-xs font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-50 rounded-xl shadow-md cursor-pointer"
                                >
                                  {busyAction === 'step4'
                                    ? 'Confirming Visa...'
                                    : 'Confirm Visa Stamped → Step 5 Flight'}
                                </button>
                              </div>
                            </>
                          )}
                        </form>
                      )}

                      {/* Step 5: Flight Booking & Arrival Settlement */}
                      {isPaid && step.stepNumber === 5 && (
                        <form onSubmit={handleStep5Submit} className="space-y-4">
                          <div className="glass-espresso text-white rounded-xl px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-medium">
                            <div className="flex items-center gap-2">
                              <Plane className="w-4 h-4 text-[#FACC15] shrink-0" />
                              <span>
                                Step 5 Open — Confirm your flight itinerary to {app.city},{' '}
                                {app.country} and complete arrival registration.
                              </span>
                            </div>
                            {!isCompleted && (
                              <button
                                type="button"
                                onClick={handleFillSampleItinerary}
                                className="px-3 py-1.5 text-[11px] font-semibold bg-[#FACC15] hover:bg-[#EAB308] text-[#1F130D] rounded-lg whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
                              >
                                Fill Sample Nairobi Itinerary
                              </button>
                            )}
                          </div>

                          {step5Error && (
                            <div className="p-3 bg-red-50/90 rounded-xl text-xs text-red-800 flex items-start gap-2">
                              <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                              <span>{step5Error}</span>
                            </div>
                          )}

                          {isCompleted && flight ? (
                            <div className="glass-espresso text-white rounded-2xl p-5 space-y-4">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-[#FACC15]">
                                  Confirmed Boarding Pass &amp; Arrival Settlement
                                </span>
                                <span className="font-mono text-xs font-bold text-white tabular-nums">
                                  PNR: {flight.bookingRef}
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1 text-xs">
                                <div className="rounded-xl bg-white/[0.06] p-3">
                                  <span className="text-[#D4BFA8] block">Carrier &amp; Flight</span>
                                  <span className="font-semibold text-white mt-0.5 block">
                                    {flight.airline} · {flight.flightNumber}
                                  </span>
                                </div>
                                <div className="rounded-xl bg-white/[0.06] p-3">
                                  <span className="text-[#D4BFA8] block">Route</span>
                                  <span className="font-semibold text-white mt-0.5 block">
                                    {flight.originAirport} → {flight.destinationAirport}
                                  </span>
                                </div>
                                <div className="rounded-xl bg-white/[0.06] p-3">
                                  <span className="text-[#D4BFA8] block">Schedule</span>
                                  <span className="font-mono text-white mt-0.5 block tabular-nums">
                                    {flight.departureDate} → {flight.arrivalDate}
                                  </span>
                                </div>
                                <div className="rounded-xl bg-white/[0.06] p-3">
                                  <span className="text-[#D4BFA8] block">Baggage &amp; Status</span>
                                  <span className="font-semibold text-[#FACC15] mt-0.5 block">
                                    {flight.baggageAllowance} · {flight.status}
                                  </span>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                <div>
                                  <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                    Airline
                                  </label>
                                  <input
                                    type="text"
                                    required
                                    value={airline}
                                    onChange={(e) => setAirline(e.target.value)}
                                    placeholder="e.g., Kenya Airways / Qatar Airways"
                                    className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                    Flight # &amp; Booking PNR
                                  </label>
                                  <div className="grid grid-cols-2 gap-2">
                                    <input
                                      type="text"
                                      required
                                      value={flightNumber}
                                      onChange={(e) => setFlightNumber(e.target.value)}
                                      placeholder="KQ100"
                                      className="w-full min-h-[42px] px-3 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                                    />
                                    <input
                                      type="text"
                                      required
                                      value={bookingRef}
                                      onChange={(e) => setBookingRef(e.target.value)}
                                      placeholder="PNR8842K"
                                      className="w-full min-h-[42px] px-3 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                                    />
                                  </div>
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                    Origin → Destination
                                  </label>
                                  <div className="grid grid-cols-2 gap-2">
                                    <input
                                      type="text"
                                      required
                                      value={originAirport}
                                      onChange={(e) => setOriginAirport(e.target.value)}
                                      placeholder="NBO (Nairobi)"
                                      className="w-full min-h-[42px] px-3 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                                    />
                                    <input
                                      type="text"
                                      required
                                      value={destinationAirport}
                                      onChange={(e) => setDestinationAirport(e.target.value)}
                                      className="w-full min-h-[42px] px-3 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                                    />
                                  </div>
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                    Departure Date
                                  </label>
                                  <input
                                    type="date"
                                    required
                                    value={departureDate}
                                    onChange={(e) => setDepartureDate(e.target.value)}
                                    className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-[#574134] mb-1.5">
                                    Arrival Date
                                  </label>
                                  <input
                                    type="date"
                                    required
                                    value={arrivalDate}
                                    onChange={(e) => setArrivalDate(e.target.value)}
                                    className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                                  />
                                </div>
                              </div>

                              <div className="flex justify-end">
                                <button
                                  type="submit"
                                  disabled={busyAction === 'step5' || isCompleted}
                                  className="min-h-[44px] px-5 py-2.5 text-xs font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-50 rounded-xl shadow-md cursor-pointer"
                                >
                                  {busyAction === 'step5'
                                    ? 'Confirming...'
                                    : 'Confirm Flight & Complete Relocation'}
                                </button>
                              </div>
                            </>
                          )}
                        </form>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </section>
  );
};
