import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFeeStatement,
  formatFeeStatementFilename,
  inferPaymentMethodLabel,
} from './feeStatement';
import type { FeeItem, JobApplication, UserProfile } from '../types/portal';

const SAMPLE_PROFILE: UserProfile = {
  uid: 'user_1',
  fullName: 'Grace Wambui',
  email: 'grace.wambui@example.com',
  nationality: 'Kenya',
  targetRegion: 'Canada',
  primarySector: 'Hospitality & Hotel',
  experienceYears: 3,
  phone: '+254 712 345 678',
  nationalIdNumber: '34892014',
  locality: 'Westlands, Nairobi',
  gender: 'Female',
  educationLevel: 'College Diploma / Higher Diploma',
  languages: 'English (Fluent), Kiswahili',
  passportNumber: 'AK0987654',
  hasPassport: true,
  passportFeeStatus: 'Not Needed',
  relocationFormCompleted: true,
  onboardingCompleted: true,
};

const SAMPLE_APPS: JobApplication[] = [
  {
    id: 'app_1',
    ownerId: 'user_1',
    jobId: 'job_ca_1',
    jobTitle: 'Hotel Housekeeper & Room Attendant',
    employer: 'Fairmont Banff Springs',
    country: 'Canada',
    city: 'Banff',
    sector: 'Hospitality & Hotel',
    salaryLabel: 'KSh 285,000 / mo',
    caseNumber: 'DP-2026-101AA',
    stage: 'Document Screening',
    progressPercent: 25,
    visaSteps: [],
    activityLog: [
      {
        id: 'log_2',
        timestampIso: '2026-06-12T14:22:00.000Z',
        actor: 'Applicant',
        title: 'Step 2 Unlocked (KSh 8,500 Paid)',
        detail: 'Payment reference CARD-4242-88121 confirmed for "Document Screening & Attestation Fee".',
      },
      {
        id: 'log_1',
        timestampIso: '2026-06-10T09:15:00.000Z',
        actor: 'Applicant',
        title: 'Step 1 Unlocked (KSh 4,500 Paid)',
        detail: 'Payment reference MPESA-STK-55210 confirmed for "Application Form & Dossier Setup Fee".',
      },
    ],
  },
  {
    id: 'app_2',
    ownerId: 'user_1',
    jobId: 'job_eu_1',
    jobTitle: 'Warehouse Picker & Forklift Operator',
    employer: 'DHL Supply Chain Munich',
    country: 'Germany',
    city: 'Munich',
    sector: 'Logistics & Transport',
    salaryLabel: 'KSh 340,000 / mo',
    caseNumber: 'DP-2026-202BB',
    stage: 'Submitted',
    progressPercent: 5,
    visaSteps: [],
    activityLog: [],
  },
];

const SAMPLE_FEES: FeeItem[] = [
  {
    id: 'f1',
    ownerId: 'user_1',
    applicationId: 'app_1',
    stepNumber: 1,
    stepLabel: 'Step 1: Application Form',
    feeLabel: 'Application Form & Dossier Setup Fee',
    category: 'Application & Dossier',
    amount: 4500,
    currency: 'KES',
    payer: 'Applicant',
    status: 'Paid',
    paymentReference: 'MPESA-STK-55210',
    paidDate: '2026-06-10',
  },
  {
    id: 'f2',
    ownerId: 'user_1',
    applicationId: 'app_1',
    stepNumber: 2,
    stepLabel: 'Step 2: Document Screening',
    feeLabel: 'Document Screening & Attestation Fee',
    category: 'Document Attestation',
    amount: 8500,
    currency: 'KES',
    payer: 'Applicant',
    status: 'Paid',
    paymentReference: 'CARD-4242-88121',
    paidDate: '2026-06-12',
  },
  {
    id: 'f3',
    ownerId: 'user_1',
    applicationId: 'app_1',
    stepNumber: 3,
    stepLabel: 'Step 3: Work Permit',
    feeLabel: 'Employer LMIA & Work Permit Filing',
    category: 'Work Permit / LMIA',
    amount: 15500,
    currency: 'KES',
    payer: 'Applicant',
    status: 'Pending',
  },
  {
    id: 'f_app2_1',
    ownerId: 'user_1',
    applicationId: 'app_2',
    stepNumber: 1,
    stepLabel: 'Step 1: Application Form',
    feeLabel: 'Application Form & Dossier Setup Fee',
    category: 'Application & Dossier',
    amount: 50,
    currency: 'EUR',
    payer: 'Applicant',
    status: 'Pending',
  },
];

test('buildFeeStatement builds itemized ledger and chronological payment history for current case', () => {
  const stmt = buildFeeStatement({
    profile: SAMPLE_PROFILE,
    applications: SAMPLE_APPS,
    fees: SAMPLE_FEES,
    selectedAppId: 'app_1',
    scope: 'current',
    generatedAtIso: '2026-06-15T10:30:00.000Z',
  });

  assert.equal(stmt.applicant.locality, 'Westlands, Nairobi');
  assert.equal(stmt.applicant.gender, 'Female');
  assert.equal(stmt.applicant.educationLevel, 'College Diploma / Higher Diploma');
  assert.equal(stmt.applicant.languages, 'English (Fluent), Kiswahili');
  assert.equal(stmt.cases.length, 1);
  assert.equal(stmt.cases[0].caseNumber, 'DP-2026-101AA');
  assert.equal(stmt.itemizedFees.length, 3);
  assert.equal(stmt.totals.scheduledKes, 28500);
  assert.equal(stmt.totals.paidKes, 13000);
  assert.equal(stmt.totals.remainingKes, 15500);
  assert.equal(stmt.totals.paidCount, 2);
  assert.equal(stmt.totals.pendingCount, 1);

  // Payment history sorted newest first using activityLog timestamps
  assert.equal(stmt.paymentHistory.length, 2);
  assert.equal(stmt.paymentHistory[0].paymentReference, 'CARD-4242-88121');
  assert.equal(stmt.paymentHistory[0].methodLabel, 'Visa / Mastercard');
  assert.equal(stmt.paymentHistory[1].paymentReference, 'MPESA-STK-55210');
  assert.equal(stmt.paymentHistory[1].methodLabel, 'M-Pesa STK Push');
});

test('buildFeeStatement includes eCitizen passport fee when hasPassport is false and aggregates all cases', () => {
  const noPassportProfile: UserProfile = {
    ...SAMPLE_PROFILE,
    hasPassport: false,
    passportNumber: '',
    passportFeeStatus: 'Paid',
    passportFeeAmount: 12500,
    passportFeeRef: 'MPESA-SH84K92MPX',
    passportFeePaidDate: '2026-06-08',
  };

  const stmt = buildFeeStatement({
    profile: noPassportProfile,
    applications: SAMPLE_APPS,
    fees: SAMPLE_FEES,
    selectedAppId: 'app_1',
    scope: 'all',
    generatedAtIso: '2026-06-15T10:30:00.000Z',
  });

  assert.equal(stmt.cases.length, 2);
  assert.equal(stmt.itemizedFees[0].isPassportFee, true);
  assert.equal(stmt.itemizedFees[0].amountKes, 12500);
  assert.equal(stmt.itemizedFees[0].status, 'Paid');

  // app_2 fee: 50 EUR * 140 = 7000 KES
  assert.equal(stmt.totals.paidKes, 13000 + 12500);
  assert.equal(stmt.totals.remainingKes, 15500 + 7000);
  assert.equal(stmt.paymentHistory.length, 3);
  assert.equal(stmt.paymentHistory[2].paymentReference, 'MPESA-SH84K92MPX');
});

test('buildFeeStatement handles empty applications gracefully', () => {
  const stmt = buildFeeStatement({
    profile: {
      ...SAMPLE_PROFILE,
      hasPassport: false,
      passportFeeStatus: 'Pending',
    },
    applications: [],
    fees: [],
    scope: 'current',
    generatedAtIso: '2026-06-15T10:30:00.000Z',
  });

  assert.equal(stmt.cases.length, 0);
  assert.equal(stmt.itemizedFees.length, 1);
  assert.equal(stmt.itemizedFees[0].status, 'Pending');
  assert.equal(stmt.totals.remainingKes, 12500);
  assert.equal(stmt.paymentHistory.length, 0);
});

test('inferPaymentMethodLabel and formatFeeStatementFilename produce expected outputs', () => {
  assert.equal(inferPaymentMethodLabel('MPESA-STK-10293'), 'M-Pesa STK Push');
  assert.equal(inferPaymentMethodLabel('MPESA-SH84K92MPX'), 'M-Pesa Paybill 522533');
  assert.equal(inferPaymentMethodLabel('CARD-4242-99101'), 'Visa / Mastercard');

  const singleName = formatFeeStatementFilename({
    scope: 'current',
    cases: [
      {
        id: 'app_1',
        caseNumber: 'DP-2026-101AA',
        jobTitle: 'Test',
        employer: 'Emp',
        location: 'Banff, Canada',
        stage: 'Submitted',
        progressPercent: 10,
      },
    ],
    generatedAtIso: '2026-06-15T10:30:00.000Z',
  });
  assert.equal(singleName, 'DiasporaPath-Fee-Summary-DP-2026-101AA.pdf');

  const allName = formatFeeStatementFilename({
    scope: 'all',
    cases: [],
    generatedAtIso: '2026-06-15T10:30:00.000Z',
  });
  assert.equal(allName, 'DiasporaPath-Fee-Summary-All-Cases-2026-06-15.pdf');
});
