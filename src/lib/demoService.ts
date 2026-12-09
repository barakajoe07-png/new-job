import {
  buildFeeScheduleForJob,
  buildInitialVisaSteps,
  CORE_VAULT_DOCUMENTS,
} from '../data/visaTemplates';
import { clampNumber, clampStr, sanitizeIdSegment } from './validation';
import {
  applyRegistrationDraftToProfile,
  type ApplicantRegistrationDraft,
} from './registration';
import {
  computeStageAdvanceResult,
  computeStepCompletionResult,
  computeStepPaymentResult,
} from './workflow';
import type {
  ApplicationStage,
  DocumentStatus,
  DocumentType,
  FeeItem,
  FlightBooking,
  FlightStatus,
  JobApplication,
  JobListing,
  UserProfile,
  VaultDocument,
} from '../types/portal';

const DEMO_STORAGE_KEY = 'dp_demo_workspace_v1';
export const DEMO_UID = 'demo_grace_wambui';

const DOC_ID_MAP: Record<DocumentType, string> = {
  'International Passport': 'doc_passport',
  'National ID': 'doc_national_id',
  'Birth Certificate': 'doc_birth_certificate',
  'Police Clearance': 'doc_police_clearance',
  'Medical Fitness Report': 'doc_medical_report',
  'Trade / Skill Certificate': 'doc_trade_certificate',
  'CV / Resume': 'doc_cv_resume',
  'Employment Reference': 'doc_employment_reference',
};

export interface DemoWorkspaceState {
  profile: UserProfile;
  documents: VaultDocument[];
  applications: JobApplication[];
  fees: FeeItem[];
  flights: FlightBooking[];
}

function createInitialDemoState(): DemoWorkspaceState {
  const profile: UserProfile = {
    uid: DEMO_UID,
    fullName: 'Grace Wambui',
    email: 'grace.wambui@diasporapath.demo',
    nationality: 'Kenya',
    targetRegion: 'Canada',
    primarySector: 'Hospitality & Hotel',
    experienceYears: 3,
    phone: '+254 712 345 678',
    passportNumber: 'AK0987654',
    passportExpiry: '2029-08-15',
    nationalIdNumber: '34892014',
    locality: 'Westlands, Nairobi',
    gender: 'Female',
    educationLevel: 'College Diploma / Higher Diploma',
    languages: 'English (Fluent), Kiswahili (Native)',
    skillsSummary: '3 years front-desk & executive housekeeping at Sarova Panafric Nairobi.',
    emergencyContactName: 'Peter Mwangi',
    emergencyContactPhone: '+254 722 908 112',
    relocationFormCompleted: true,
    onboardingCompleted: true,
    hasPassport: true,
    passportFeeStatus: 'Not Needed',
    passportFeeAmount: 0,
    voiceReviewStatus: 'Not Submitted',
  };

  const documents: VaultDocument[] = CORE_VAULT_DOCUMENTS.map((item) => {
    const id = DOC_ID_MAP[item.docType];
    if (item.docType === 'National ID') {
      return {
        id,
        ownerId: DEMO_UID,
        docType: item.docType,
        title: item.title,
        status: 'Verified',
        referenceNumber: '34892014',
        fileName: 'national_id_front.jpg',
        fileSizeLabel: '412 KB',
        backFileName: 'national_id_back.jpg',
        backFileSizeLabel: '398 KB',
        imageDimensions: '1200×760 px',
        imageFingerprint: 'SHA256:9f2c8810a4e1',
        officerNote: 'National ID front and back verified by Nairobi screening desk.',
      };
    }
    if (item.docType === 'International Passport') {
      return {
        id,
        ownerId: DEMO_UID,
        docType: item.docType,
        title: item.title,
        status: 'Verified',
        referenceNumber: 'AK0987654',
        expiryDate: '2029-08-15',
        fileName: 'passport_biodata.jpg',
        fileSizeLabel: '520 KB',
        imageDimensions: '1280×900 px',
        imageFingerprint: 'SHA256:4a77d190b3f2',
        officerNote: 'Bio-data page verified with 12+ months validity.',
      };
    }
    return {
      id,
      ownerId: DEMO_UID,
      docType: item.docType,
      title: item.title,
      status: 'Missing',
    };
  });

  return {
    profile,
    documents,
    applications: [],
    fees: [],
    flights: [],
  };
}

export function loadDemoState(): DemoWorkspaceState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as DemoWorkspaceState;
    }
  } catch {
    // Fallback to initial state
  }
  const initial = createInitialDemoState();
  saveDemoState(initial);
  return initial;
}

export function saveDemoState(state: DemoWorkspaceState): void {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetDemoState(withOnboarding = false): DemoWorkspaceState {
  const base = createInitialDemoState();
  if (withOnboarding) {
    base.profile.onboardingCompleted = false;
    base.profile.relocationFormCompleted = false;
  }
  saveDemoState(base);
  return base;
}

export function createRegisteredDemoState(
  draft: ApplicantRegistrationDraft,
  options?: { onboardingCompleted?: boolean },
): DemoWorkspaceState {
  const onboardingCompleted = options?.onboardingCompleted ?? true;
  const freshBaseProfile: UserProfile = {
    uid: DEMO_UID,
    fullName: 'Applicant',
    email: '',
    nationality: 'Kenya',
    targetRegion: 'Canada',
    primarySector: 'Hospitality & Hotel',
    experienceYears: 2,
    phone: '',
    passportNumber: '',
    passportExpiry: '',
    nationalIdNumber: '',
    locality: '',
    gender: '',
    educationLevel: '',
    languages: '',
    skillsSummary: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    relocationFormCompleted: onboardingCompleted,
    onboardingCompleted,
    hasPassport: Boolean(draft.hasPassport),
    passportFeeStatus: draft.hasPassport ? 'Not Needed' : 'Pending',
    passportFeeAmount: draft.hasPassport ? 0 : 12500,
    voiceReviewStatus: 'Not Submitted',
  };

  const hydratedProfile = applyRegistrationDraftToProfile(freshBaseProfile, draft);

  const documents: VaultDocument[] = CORE_VAULT_DOCUMENTS.map((item) => {
    const id = DOC_ID_MAP[item.docType];
    if (item.docType === 'National ID') {
      return {
        id,
        ownerId: DEMO_UID,
        docType: item.docType,
        title: item.title,
        status: 'Missing',
        referenceNumber: hydratedProfile.nationalIdNumber || '',
      };
    }
    return {
      id,
      ownerId: DEMO_UID,
      docType: item.docType,
      title: item.title,
      status: 'Missing',
    };
  });

  const nextState: DemoWorkspaceState = {
    profile: hydratedProfile,
    documents,
    applications: [],
    fees: [],
    flights: [],
  };
  saveDemoState(nextState);
  return nextState;
}

export function demoStartJob(
  state: DemoWorkspaceState,
  job: JobListing,
): { nextState: DemoWorkspaceState; appId: string } {
  const suffix = Date.now().toString(36);
  const appId = sanitizeIdSegment(`app_${job.id}_${suffix}`);
  const caseNumber = `DP-${new Date().getFullYear()}-${suffix.slice(-5).toUpperCase()}`;
  const nowIso = new Date().toISOString();

  const newApp: JobApplication = {
    id: appId,
    ownerId: DEMO_UID,
    jobId: job.id,
    jobTitle: clampStr(job.title, 120),
    employer: clampStr(job.employer, 120),
    country: clampStr(job.country, 64),
    city: clampStr(job.city, 64),
    sector: clampStr(job.sector, 80),
    salaryLabel: clampStr(job.salaryLabel, 64),
    sponsorshipType: clampStr(job.sponsorshipType, 80),
    caseNumber,
    stage: 'Submitted',
    progressPercent: 5,
    nextActionLabel: 'Pay Step 1 fee to unlock the Application Form',
    officerSummary:
      'Case opened. Complete Step 1 payment to access your application form and coordinator support.',
    visaSteps: buildInitialVisaSteps(job.country),
    activityLog: [
      {
        id: `log_${suffix}`,
        timestampIso: nowIso,
        actor: 'Applicant',
        title: 'Role Selected · Step 1 Ready',
        detail: `${state.profile.fullName} selected ${job.title} (${job.employer}). Pay the Step 1 fee to unlock the guided Application Form.`,
      },
    ],
  };

  const feeTemplates = buildFeeScheduleForJob(
    job.region,
    job.currency,
    job.flightCovered,
  );
  const newFees: FeeItem[] = feeTemplates.map((tpl, idx) => ({
    id: sanitizeIdSegment(`fee_${appId}_${idx + 1}`),
    ownerId: DEMO_UID,
    applicationId: appId,
    stepNumber: tpl.stepNumber,
    stepLabel: tpl.stepLabel,
    feeLabel: tpl.feeLabel,
    category: tpl.category,
    amount: tpl.amount,
    currency: tpl.currency,
    payer: tpl.payer,
    status: 'Pending',
    paymentReference: '',
    paidDate: '',
    notes: tpl.notes,
  }));

  const newFlight: FlightBooking = {
    id: sanitizeIdSegment(`flt_${appId}`),
    ownerId: DEMO_UID,
    applicationId: appId,
    airline: 'Pending Step 5 Flight Booking',
    flightNumber: 'TBD',
    originAirport: 'Home International Airport',
    destinationAirport: `${job.city} Intl Airport`,
    departureDate: 'Pending Step 4 Visa',
    arrivalDate: 'Pending Step 4 Visa',
    bookingRef: 'PENDING',
    status: 'Not Scheduled',
    baggageAllowance: '2 x 23kg Checked',
    transitCity: 'Direct / 1-Stop Hub',
    terminalNotes: 'Unlocks in Step 5 after Embassy Visa approval.',
  };

  const nextState: DemoWorkspaceState = {
    ...state,
    applications: [newApp, ...state.applications],
    fees: [...state.fees, ...newFees],
    flights: [...state.flights, newFlight],
  };
  saveDemoState(nextState);
  return { nextState, appId };
}

export function demoPayStepFee(
  state: DemoWorkspaceState,
  app: JobApplication,
  fee: FeeItem,
  paymentRef: string,
): DemoWorkspaceState {
  const result = computeStepPaymentResult(app, fee, paymentRef);
  const nextFees = state.fees.map((f) =>
    f.id === fee.id
      ? {
          ...f,
          status: 'Paid' as const,
          paymentReference: result.refCode,
          paidDate: result.paidDate,
          notes: `Paid to unlock Step ${fee.stepNumber}`,
        }
      : f,
  );

  const nextApps = state.applications.map((a) =>
    a.id === app.id && a.stage !== 'Arrived & Settled'
      ? {
          ...a,
          progressPercent: result.progressPercent,
          nextActionLabel: result.nextActionLabel,
          visaSteps: result.updatedSteps,
          activityLog: [result.newLogItem, ...a.activityLog].slice(0, 24),
        }
      : a,
  );

  const nextState = { ...state, fees: nextFees, applications: nextApps };
  saveDemoState(nextState);
  return nextState;
}

export function demoCompleteStep(
  state: DemoWorkspaceState,
  app: JobApplication,
  stepNumber: number,
  note: string,
): DemoWorkspaceState {
  const res = computeStepCompletionResult(app, stepNumber, note);
  const nextApps = state.applications.map((a) =>
    a.id === app.id
      ? {
          ...a,
          stage: res.nextStage,
          progressPercent: res.progressPercent,
          nextActionLabel: res.nextActionLabel,
          officerSummary: clampStr(note, 400),
          visaSteps: res.updatedSteps,
          activityLog: [res.newLog, ...a.activityLog].slice(0, 24),
        }
      : a,
  );
  const nextState = { ...state, applications: nextApps };
  saveDemoState(nextState);
  return nextState;
}

export function demoSimulateStage(
  state: DemoWorkspaceState,
  app: JobApplication,
  targetStage: ApplicationStage,
  note: string,
): DemoWorkspaceState {
  const res = computeStageAdvanceResult(app, targetStage, note);
  const nextApps = state.applications.map((a) =>
    a.id === app.id
      ? {
          ...a,
          stage: targetStage,
          progressPercent: res.progressPercent,
          nextActionLabel: res.nextActionLabel,
          officerSummary: clampStr(note || res.nextActionLabel, 400),
          visaSteps: res.updatedVisaSteps,
          activityLog: [res.newEntry, ...a.activityLog].slice(0, 24),
        }
      : a,
  );
  const nextState = { ...state, applications: nextApps };
  saveDemoState(nextState);
  return nextState;
}

export function demoSaveProfile(
  state: DemoWorkspaceState,
  updates: Partial<UserProfile>,
): DemoWorkspaceState {
  const nextProfile: UserProfile = {
    ...state.profile,
    ...updates,
    experienceYears:
      updates.experienceYears !== undefined
        ? clampNumber(Number(updates.experienceYears), 0, 60)
        : state.profile.experienceYears,
  };
  const nextState = { ...state, profile: nextProfile };
  saveDemoState(nextState);
  return nextState;
}

export function demoPayPassportFee(
  state: DemoWorkspaceState,
  paymentRef?: string,
  profileUpdates?: Partial<UserProfile>,
): DemoWorkspaceState {
  const refCode = clampStr(
    paymentRef || `MPESA-PASS-${Math.floor(10000 + Math.random() * 90000)}`,
    80,
  );
  const paidDate = new Date().toISOString().slice(0, 10);
  const nextProfile: UserProfile = {
    ...state.profile,
    ...profileUpdates,
    hasPassport: false,
    passportFeeStatus: 'Paid',
    passportFeeAmount: 12500,
    passportFeeRef: refCode,
    passportFeePaidDate: paidDate,
    onboardingCompleted: true,
    passportNumber: '',
    passportExpiry: '',
  };
  const nextDocs = state.documents.map((d) =>
    d.id === 'doc_passport'
      ? {
          ...d,
          status: 'Under Review' as const,
          officerNote: `Passport processing fee paid (KSh 12,500 · Ref: ${refCode}). eCitizen application in progress.`,
        }
      : d,
  );
  const nextState = { ...state, profile: nextProfile, documents: nextDocs };
  saveDemoState(nextState);
  return nextState;
}

export function demoUploadDocument(
  state: DemoWorkspaceState,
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
): DemoWorkspaceState {
  const nextDocs = state.documents.map((d) =>
    d.id === docId
      ? {
          ...d,
          title: clampStr(payload.title, 120),
          status: payload.status || ('Uploaded' as const),
          referenceNumber: clampStr(payload.referenceNumber, 64),
          issueDate: clampStr(payload.issueDate, 20),
          expiryDate: clampStr(payload.expiryDate, 20),
          fileName: clampStr(payload.fileName, 160),
          fileSizeLabel: clampStr(payload.fileSizeLabel, 32),
          backFileName: payload.backFileName ?? d.backFileName,
          backFileSizeLabel: payload.backFileSizeLabel ?? d.backFileSizeLabel,
          imageDimensions: payload.imageDimensions ?? d.imageDimensions,
          imageFingerprint: payload.imageFingerprint ?? d.imageFingerprint,
        }
      : d,
  );
  const nextState = { ...state, documents: nextDocs };
  saveDemoState(nextState);
  return nextState;
}

export function demoSimulateDocReview(
  state: DemoWorkspaceState,
  docId: string,
  status: DocumentStatus,
  note: string,
): DemoWorkspaceState {
  const nextDocs = state.documents.map((d) =>
    d.id === docId ? { ...d, status, officerNote: note } : d,
  );
  const nextState = { ...state, documents: nextDocs };
  saveDemoState(nextState);
  return nextState;
}

export function demoSaveFlight(
  state: DemoWorkspaceState,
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
): DemoWorkspaceState {
  const nextFlights = state.flights.map((fl) =>
    fl.id === flightId ? { ...fl, ...payload } : fl,
  );
  const nextState = { ...state, flights: nextFlights };
  saveDemoState(nextState);
  return nextState;
}

export function demoDeleteApplication(
  state: DemoWorkspaceState,
  appId: string,
): DemoWorkspaceState {
  const nextState: DemoWorkspaceState = {
    ...state,
    applications: state.applications.filter((a) => a.id !== appId),
    fees: state.fees.filter((f) => f.applicationId !== appId),
    flights: state.flights.filter((fl) => fl.applicationId !== appId),
  };
  saveDemoState(nextState);
  return nextState;
}
