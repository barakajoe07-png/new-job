import { APPLICATION_STAGES } from '../data/visaTemplates';
import { clampStr, formatKes } from './validation';
import type {
  ActivityLogItem,
  ApplicationStage,
  FeeItem,
  FlightStatus,
  JobApplication,
  VisaStepItem,
  VisaStepStatus,
} from '../types/portal';

export const STAGE_BY_STEP: Record<number, ApplicationStage> = {
  1: 'Document Screening',
  2: 'Employer Shortlisted',
  3: 'Job Offer Signed',
  4: 'Visa & Permit Filing',
  5: 'Arrived & Settled',
};

export const STAGE_PROGRESS_MAP: Record<ApplicationStage, number> = {
  'Submitted': 10,
  'Document Screening': 25,
  'Employer Shortlisted': 45,
  'Job Offer Signed': 60,
  'Visa & Permit Filing': 80,
  'Flight Scheduled': 90,
  'Arrived & Settled': 100,
};

export const STAGE_NEXT_ACTION_MAP: Record<ApplicationStage, string> = {
  'Submitted': 'Pay Step 1 fee to unlock the Application Form',
  'Document Screening': 'Officer reviewing Passport, ID & Birth Certificate',
  'Employer Shortlisted': 'Employer preparing job offer & work permit filing',
  'Job Offer Signed': 'Proceed to Step 4 Embassy Visa & Medical clearance',
  'Visa & Permit Filing': 'Visa stamped — proceed to Step 5 Flight Booking',
  'Flight Scheduled': 'Flight confirmed — prepare for arrival registration',
  'Arrived & Settled': 'All relocation milestones completed',
};

export function computeStepPaymentResult(
  app: Pick<JobApplication, 'stage' | 'progressPercent' | 'visaSteps' | 'activityLog'>,
  fee: Pick<FeeItem, 'stepNumber' | 'feeLabel' | 'amount' | 'currency'>,
  paymentReference: string,
  nowIso = new Date().toISOString(),
): {
  refCode: string;
  paidDate: string;
  updatedSteps: VisaStepItem[];
  progressPercent: number;
  nextActionLabel: string;
  newLogItem: ActivityLogItem;
} {
  const refCode = clampStr(
    paymentReference || `MPESA-${fee.stepNumber}-${Date.now().toString().slice(-6)}`,
    80,
  );
  const paidDate = nowIso.slice(0, 10);

  const updatedSteps = app.visaSteps.map((s) =>
    s.stepNumber === fee.stepNumber && s.status === 'Not Started'
      ? { ...s, status: 'In Progress' as VisaStepStatus }
      : s,
  );

  const stepTitle =
    updatedSteps.find((s) => s.stepNumber === fee.stepNumber)?.title || '';

  const newLogItem: ActivityLogItem = {
    id: `log_${Date.now().toString(36)}`,
    timestampIso: nowIso,
    actor: 'Applicant',
    title: `Step ${fee.stepNumber} Unlocked (${formatKes(fee.amount, fee.currency)} Paid)`,
    detail: `Payment reference ${refCode} confirmed for "${fee.feeLabel}". Step ${fee.stepNumber} guidance is now unlocked.`,
  };

  const progressPercent =
    app.stage === 'Arrived & Settled'
      ? app.progressPercent
      : Math.min(95, Math.max(app.progressPercent, fee.stepNumber * 15));

  return {
    refCode,
    paidDate,
    updatedSteps,
    progressPercent,
    nextActionLabel: clampStr(
      `Complete Step ${fee.stepNumber}: ${stepTitle}`,
      160,
    ),
    newLogItem,
  };
}

export function computeStepCompletionResult(
  app: Pick<JobApplication, 'stage' | 'visaSteps'>,
  stepNumber: number,
  summaryNote: string,
  nowIso = new Date().toISOString(),
): {
  updatedSteps: VisaStepItem[];
  completedCount: number;
  progressPercent: number;
  nextStage: ApplicationStage;
  nextActionLabel: string;
  newLog: ActivityLogItem;
} {
  const totalSteps = app.visaSteps.length;
  const completedDate = nowIso.slice(0, 10);

  const updatedSteps = app.visaSteps.map((step) => {
    if (step.stepNumber === stepNumber) {
      return {
        ...step,
        status: 'Completed' as VisaStepStatus,
        completedDate,
        officerNote: clampStr(summaryNote, 200),
      };
    }
    if (step.stepNumber === stepNumber + 1 && step.status === 'Not Started') {
      return {
        ...step,
        status: 'In Progress' as VisaStepStatus,
      };
    }
    return step;
  });

  const completedCount = updatedSteps.filter((s) => s.status === 'Completed').length;
  const progressPercent = Math.min(
    100,
    Math.round((completedCount / Math.max(1, totalSteps)) * 100),
  );
  const nextStage = STAGE_BY_STEP[Math.min(5, stepNumber)] || app.stage;
  const nextStepObj = updatedSteps.find((s) => s.stepNumber === stepNumber + 1);

  const newLog: ActivityLogItem = {
    id: `log_${Date.now().toString(36)}`,
    timestampIso: nowIso,
    actor: stepNumber >= 3 ? 'Visa Officer' : 'Applicant',
    title: `Step ${stepNumber} Completed`,
    detail: clampStr(summaryNote, 220),
  };

  return {
    updatedSteps,
    completedCount,
    progressPercent,
    nextStage,
    nextActionLabel: nextStepObj
      ? clampStr(
          `Next: Pay & complete Step ${nextStepObj.stepNumber} (${nextStepObj.title})`,
          160,
        )
      : 'All 5 relocation milestones completed',
    newLog,
  };
}

export function computeStageAdvanceResult(
  app: Pick<JobApplication, 'caseNumber' | 'visaSteps'>,
  targetStage: ApplicationStage,
  officerNote: string,
  nowIso = new Date().toISOString(),
): {
  progressPercent: number;
  nextActionLabel: string;
  updatedVisaSteps: VisaStepItem[];
  newEntry: ActivityLogItem;
} {
  const stageIdx = APPLICATION_STAGES.indexOf(targetStage);
  const today = nowIso.slice(0, 10);

  const updatedVisaSteps: VisaStepItem[] = app.visaSteps.map((step) => {
    let status: VisaStepStatus = step.status;
    if (stageIdx >= 1 && step.stepNumber === 1) status = 'Completed';
    if (stageIdx >= 2 && step.stepNumber <= 2) status = 'Completed';
    if (stageIdx >= 4 && step.stepNumber <= 3) status = 'Completed';
    if (stageIdx >= 5 && step.stepNumber <= 4) status = 'Completed';
    if (stageIdx === 6) status = 'Completed';

    return {
      ...step,
      status,
      completedDate:
        status === 'Completed' && !step.completedDate
          ? today
          : step.completedDate || '',
    };
  });

  const newEntry: ActivityLogItem = {
    id: `log_${Date.now().toString(36)}`,
    timestampIso: nowIso,
    actor: stageIdx >= 4 ? 'Visa Officer' : 'Employer',
    title: `Stage Updated: ${targetStage}`,
    detail: clampStr(
      officerNote || `Case ${app.caseNumber} moved to ${targetStage}.`,
      220,
    ),
  };

  return {
    progressPercent: STAGE_PROGRESS_MAP[targetStage],
    nextActionLabel: STAGE_NEXT_ACTION_MAP[targetStage],
    updatedVisaSteps,
    newEntry,
  };
}

export interface FlightFormInput {
  airline: string;
  flightNumber: string;
  originAirport: string;
  destinationAirport: string;
  departureDate: string;
  arrivalDate: string;
  bookingRef: string;
  status?: FlightStatus;
}

export function validateFlightItinerary(
  input: FlightFormInput,
): { valid: true } | { valid: false; error: string } {
  if (input.airline.trim().length < 2) {
    return { valid: false, error: 'Enter the airline name (e.g., Kenya Airways or Qatar Airways).' };
  }
  if (input.flightNumber.trim().length < 2) {
    return { valid: false, error: 'Enter a valid flight number (e.g., KQ100 or AC873).' };
  }
  if (input.bookingRef.trim().length < 3) {
    return { valid: false, error: 'Enter your 5–6 character airline PNR booking reference.' };
  }
  if (input.originAirport.trim().length < 2 || input.destinationAirport.trim().length < 2) {
    return { valid: false, error: 'Enter both origin and destination airports.' };
  }
  if (!input.departureDate || !input.arrivalDate) {
    return { valid: false, error: 'Select both departure and arrival dates.' };
  }
  if (input.arrivalDate < input.departureDate) {
    return { valid: false, error: 'Arrival date cannot be earlier than departure date.' };
  }
  return { valid: true };
}

export type PaymentMethod = 'mpesa_stk' | 'mpesa_code' | 'card';

export function validatePaymentInput(params: {
  method: PaymentMethod;
  phone: string;
  mpesaCode: string;
  cardLast4: string;
}): { valid: true; reference: string } | { valid: false; error: string } {
  const { method, phone, mpesaCode, cardLast4 } = params;
  if (method === 'mpesa_stk') {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 9 || digits.length > 15) {
      return {
        valid: false,
        error: 'Enter a valid M-Pesa phone number (e.g., +254 712 345 678 or 0712345678).',
      };
    }
    const suffix = Math.floor(10000 + Math.random() * 90000);
    return { valid: true, reference: `MPESA-STK-${suffix}` };
  }
  if (method === 'mpesa_code') {
    const cleaned = mpesaCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length < 6 || cleaned.length > 20) {
      return {
        valid: false,
        error: 'Enter a valid M-Pesa confirmation code (6–20 letters/digits, e.g., SH84K92MPX).',
      };
    }
    return { valid: true, reference: `MPESA-${cleaned}` };
  }
  const cardDigits = cardLast4.replace(/\D/g, '');
  if (cardDigits.length < 4) {
    return {
      valid: false,
      error: 'Enter the last 4 digits of your Visa/Mastercard to confirm payment.',
    };
  }
  const suffix = Math.floor(10000 + Math.random() * 90000);
  return { valid: true, reference: `CARD-${cardDigits.slice(-4)}-${suffix}` };
}
