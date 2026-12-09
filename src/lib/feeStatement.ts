import { formatKes, sanitizeIdSegment, toKenyanShillings } from './validation';
import type {
  FeeItem,
  JobApplication,
  UserProfile,
} from '../types/portal';

export type FeeStatementScope = 'current' | 'all';

export interface BuildFeeStatementInput {
  profile: UserProfile | null;
  applications: JobApplication[];
  fees: FeeItem[];
  selectedAppId?: string | null;
  scope: FeeStatementScope;
  generatedAtIso?: string;
}

export interface StatementFeeRow {
  id: string;
  caseNumber: string;
  jobTitle: string;
  stepOrder: number;
  stepLabel: string;
  feeLabel: string;
  category: string;
  payer: string;
  amountKes: number;
  amountFormatted: string;
  status: 'Paid' | 'Pending' | 'Waived';
  paymentReference: string;
  paidDate: string;
  notes: string;
  isPassportFee: boolean;
}

export interface StatementPaymentEvent {
  id: string;
  date: string;
  timestampSortKey: string;
  caseNumber: string;
  description: string;
  category: string;
  methodLabel: string;
  paymentReference: string;
  amountKes: number;
  amountFormatted: string;
  status: 'Confirmed' | 'Waived';
}

export interface FeeStatementSummary {
  statementNumber: string;
  generatedAtIso: string;
  generatedDateLabel: string;
  scope: FeeStatementScope;
  applicant: {
    fullName: string;
    email: string;
    phone: string;
    nationality: string;
    locality: string;
    gender: string;
    educationLevel: string;
    languages: string;
    nationalIdNumber: string;
    passportStatusLabel: string;
    targetRegion: string;
  };
  cases: Array<{
    id: string;
    caseNumber: string;
    jobTitle: string;
    employer: string;
    location: string;
    stage: string;
    progressPercent: number;
  }>;
  itemizedFees: StatementFeeRow[];
  paymentHistory: StatementPaymentEvent[];
  totals: {
    scheduledKes: number;
    paidKes: number;
    waivedKes: number;
    remainingKes: number;
    itemCount: number;
    paidCount: number;
    pendingCount: number;
  };
}

export function inferPaymentMethodLabel(reference: string | undefined): string {
  const ref = (reference || '').trim().toUpperCase();
  if (!ref) return 'Verified Receipt';
  if (ref.startsWith('MPESA-STK')) return 'M-Pesa STK Push';
  if (ref.startsWith('MPESA-')) return 'M-Pesa Paybill 522533';
  if (ref.startsWith('CARD-')) return 'Visa / Mastercard';
  return 'DiasporaPath Checkout';
}

function resolvePassportStatusLabel(profile: UserProfile | null): string {
  if (!profile) return 'Not provided';
  if (profile.hasPassport && profile.passportNumber) {
    return `Valid Passport (${profile.passportNumber})`;
  }
  if (profile.hasPassport) {
    return 'Valid Passport Held';
  }
  if (profile.passportFeeStatus === 'Paid') {
    return 'eCitizen Processing (Fee Paid)';
  }
  return 'Passport Application Pending';
}

export function buildFeeStatement(
  input: BuildFeeStatementInput,
): FeeStatementSummary {
  const generatedAtIso = input.generatedAtIso || new Date().toISOString();
  const datePart = generatedAtIso.slice(0, 10);

  const selectedApp =
    input.applications.find((a) => a.id === input.selectedAppId) ||
    input.applications[0] ||
    null;

  const includedApps: JobApplication[] =
    input.scope === 'current'
      ? selectedApp
        ? [selectedApp]
        : []
      : input.applications;

  const appMap = new Map<string, JobApplication>();
  for (const app of includedApps) {
    appMap.set(app.id, app);
  }

  const includedFees = input.fees
    .filter((fee) => appMap.has(fee.applicationId))
    .slice()
    .sort((a, b) => {
      const appA = appMap.get(a.applicationId)?.caseNumber || '';
      const appB = appMap.get(b.applicationId)?.caseNumber || '';
      if (appA !== appB) return appA.localeCompare(appB);
      return a.stepNumber - b.stepNumber;
    });

  const itemizedFees: StatementFeeRow[] = includedFees.map((fee) => {
    const app = appMap.get(fee.applicationId);
    const amountKes = toKenyanShillings(fee.amount, fee.currency);
    return {
      id: fee.id,
      caseNumber: app?.caseNumber || 'CASE-UNASSIGNED',
      jobTitle: app?.jobTitle || 'Overseas Placement',
      stepOrder: fee.stepNumber,
      stepLabel: fee.stepLabel,
      feeLabel: fee.feeLabel,
      category: fee.category,
      payer: fee.payer,
      amountKes,
      amountFormatted: formatKes(fee.amount, fee.currency),
      status: fee.status,
      paymentReference: fee.paymentReference || '',
      paidDate: fee.paidDate || '',
      notes: fee.notes || '',
      isPassportFee: false,
    };
  });

  const profile = input.profile;
  const shouldIncludePassportFee = Boolean(
    profile &&
      (profile.hasPassport === false ||
        profile.passportFeeStatus === 'Paid' ||
        profile.passportFeeStatus === 'Pending'),
  );

  if (shouldIncludePassportFee && profile) {
    const passportAmount =
      profile.passportFeeAmount && profile.passportFeeAmount > 0
        ? profile.passportFeeAmount
        : 12500;
    const passportPaid = profile.passportFeeStatus === 'Paid';
    itemizedFees.unshift({
      id: 'fee_ecitizen_passport',
      caseNumber: 'PASSPORT-ECITIZEN',
      jobTitle: 'Pre-Screening Prerequisite',
      stepOrder: 0,
      stepLabel: 'Pre-Screening',
      feeLabel: 'eCitizen Passport Processing & Filing Fee',
      category: 'Document Attestation',
      payer: 'Applicant',
      amountKes: passportAmount,
      amountFormatted: formatKes(passportAmount, 'KES'),
      status: passportPaid ? 'Paid' : 'Pending',
      paymentReference: profile.passportFeeRef || '',
      paidDate: profile.passportFeePaidDate || '',
      notes: passportPaid
        ? 'One-time eCitizen passport processing fee settled.'
        : 'Required before embassy biometric stage unless passport number is updated.',
      isPassportFee: true,
    });
  }

  // Build chronological payment history from paid/waived fee rows + activityLog timestamps
  const logTimeByRef = new Map<string, string>();
  for (const app of includedApps) {
    for (const log of app.activityLog || []) {
      const refMatch = log.detail.match(/\b((?:MPESA|CARD)-[A-Z0-9-]+)\b/i);
      if (refMatch) {
        logTimeByRef.set(refMatch[1].toUpperCase(), log.timestampIso);
      }
    }
  }

  const paymentHistory: StatementPaymentEvent[] = [];
  for (const row of itemizedFees) {
    if (row.status === 'Paid' || row.status === 'Waived') {
      const normalizedRef = row.paymentReference.trim().toUpperCase();
      const matchedTimestamp = normalizedRef
        ? logTimeByRef.get(normalizedRef)
        : undefined;
      const effectiveDate = row.paidDate || matchedTimestamp?.slice(0, 10) || datePart;
      paymentHistory.push({
        id: `pay_${row.id}`,
        date: effectiveDate,
        timestampSortKey: matchedTimestamp || `${effectiveDate}T00:00:00.000Z`,
        caseNumber: row.caseNumber,
        description: row.isPassportFee
          ? row.feeLabel
          : `Step 0${row.stepOrder} · ${row.feeLabel}`,
        category: row.category,
        methodLabel:
          row.status === 'Waived'
            ? 'Waived'
            : inferPaymentMethodLabel(row.paymentReference),
        paymentReference:
          row.paymentReference ||
          (row.status === 'Waived' ? 'WAIVED' : 'CONFIRMED'),
        amountKes: row.amountKes,
        amountFormatted: row.amountFormatted,
        status: row.status === 'Waived' ? 'Waived' : 'Confirmed',
      });
    }
  }

  paymentHistory.sort((a, b) =>
    b.timestampSortKey.localeCompare(a.timestampSortKey),
  );

  let scheduledKes = 0;
  let paidKes = 0;
  let waivedKes = 0;
  let remainingKes = 0;
  let paidCount = 0;
  let pendingCount = 0;

  for (const row of itemizedFees) {
    scheduledKes += row.amountKes;
    if (row.status === 'Paid') {
      paidKes += row.amountKes;
      paidCount += 1;
    } else if (row.status === 'Waived') {
      waivedKes += row.amountKes;
    } else {
      remainingKes += row.amountKes;
      pendingCount += 1;
    }
  }

  const caseTag =
    input.scope === 'current' && includedApps.length === 1
      ? includedApps[0].caseNumber.replace(/[^A-Z0-9]/gi, '').slice(-6)
      : 'ALL';
  const statementNumber = `STMT-${datePart.replace(/-/g, '')}-${caseTag || 'PORTAL'}`;

  return {
    statementNumber,
    generatedAtIso,
    generatedDateLabel: `${datePart} · ${generatedAtIso.slice(11, 16)} UTC`,
    scope: input.scope,
    applicant: {
      fullName: profile?.fullName || 'Applicant',
      email: profile?.email || 'Not provided',
      phone: profile?.phone || 'Not provided',
      nationality: profile?.nationality || 'Kenya',
      locality: profile?.locality || 'Not provided',
      gender: profile?.gender || 'Not specified',
      educationLevel: profile?.educationLevel || 'Not provided',
      languages: profile?.languages || 'Not provided',
      nationalIdNumber: profile?.nationalIdNumber || 'Pending',
      passportStatusLabel: resolvePassportStatusLabel(profile),
      targetRegion: profile?.targetRegion || 'Canada',
    },
    cases: includedApps.map((app) => ({
      id: app.id,
      caseNumber: app.caseNumber,
      jobTitle: app.jobTitle,
      employer: app.employer,
      location: `${app.city}, ${app.country}`,
      stage: app.stage,
      progressPercent: app.progressPercent,
    })),
    itemizedFees,
    paymentHistory,
    totals: {
      scheduledKes,
      paidKes,
      waivedKes,
      remainingKes,
      itemCount: itemizedFees.length,
      paidCount,
      pendingCount,
    },
  };
}

export function formatFeeStatementFilename(
  statement: Pick<FeeStatementSummary, 'scope' | 'cases' | 'generatedAtIso'>,
): string {
  const datePart = statement.generatedAtIso.slice(0, 10);
  if (statement.scope === 'current' && statement.cases.length === 1) {
    const safeCase = sanitizeIdSegment(statement.cases[0].caseNumber);
    return `DiasporaPath-Fee-Summary-${safeCase}.pdf`;
  }
  return `DiasporaPath-Fee-Summary-All-Cases-${datePart}.pdf`;
}
