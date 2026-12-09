import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFeeScheduleForJob, buildInitialVisaSteps } from '../data/visaTemplates';
import {
  computeStageAdvanceResult,
  computeStepCompletionResult,
  computeStepPaymentResult,
  validateFlightItinerary,
  validatePaymentInput,
} from './workflow';
import type { JobApplication } from '../types/portal';

function createSampleApp(): JobApplication {
  return {
    id: 'app_1',
    ownerId: 'u1',
    jobId: 'job_hosp_housekeeper',
    jobTitle: 'Hotel Housekeeper',
    employer: 'Pacific Harbour Hotels',
    country: 'Canada',
    city: 'Vancouver, BC',
    sector: 'Hospitality & Hotel',
    salaryLabel: '$3,600 – $4,200 CAD/mo',
    caseNumber: 'DP-2026-ABC12',
    stage: 'Submitted',
    progressPercent: 5,
    visaSteps: buildInitialVisaSteps('Canada'),
    activityLog: [
      {
        id: 'log_0',
        timestampIso: '2026-12-01T10:00:00.000Z',
        actor: 'Applicant',
        title: 'Role Selected',
        detail: 'Opened case.',
      },
    ],
  };
}

test('computeStepPaymentResult unlocks Step 2 and increments progress cleanly', () => {
  const app = createSampleApp();
  const fees = buildFeeScheduleForJob('Canada', 'CAD', false);
  const res = computeStepPaymentResult(app, fees[1], 'MPESA-SH8829', '2026-12-08T12:00:00.000Z');
  assert.equal(res.refCode, 'MPESA-SH8829');
  assert.equal(res.paidDate, '2026-12-08');
  assert.equal(res.updatedSteps[1].status, 'In Progress');
  assert.equal(res.progressPercent, 30);
});

test('computeStepCompletionResult advances stage and opens next step', () => {
  const app = createSampleApp();
  const res = computeStepCompletionResult(app, 1, 'Dossier submitted', '2026-12-08T12:00:00.000Z');
  assert.equal(res.completedCount, 1);
  assert.equal(res.progressPercent, 20);
  assert.equal(res.nextStage, 'Document Screening');
  assert.equal(res.updatedSteps[0].status, 'Completed');
  assert.equal(res.updatedSteps[1].status, 'In Progress');
});

test('computeStageAdvanceResult marks prior milestones completed', () => {
  const app = createSampleApp();
  const res = computeStageAdvanceResult(app, 'Visa & Permit Filing', 'Visa filed', '2026-12-08T12:00:00.000Z');
  assert.equal(res.progressPercent, 80);
  assert.equal(res.updatedVisaSteps[0].status, 'Completed');
  assert.equal(res.updatedVisaSteps[1].status, 'Completed');
  assert.equal(res.updatedVisaSteps[2].status, 'Completed');
});

test('validateFlightItinerary rejects empty fields and inverted dates', () => {
  const bad = validateFlightItinerary({
    airline: '',
    flightNumber: 'KQ100',
    originAirport: 'NBO',
    destinationAirport: 'YYZ',
    departureDate: '2026-12-20',
    arrivalDate: '2026-12-21',
    bookingRef: 'PNR123',
  });
  assert.equal(bad.valid, false);

  const inverted = validateFlightItinerary({
    airline: 'Kenya Airways',
    flightNumber: 'KQ100',
    originAirport: 'NBO',
    destinationAirport: 'YYZ',
    departureDate: '2026-12-22',
    arrivalDate: '2026-12-20',
    bookingRef: 'PNR123',
  });
  assert.equal(inverted.valid, false);

  const ok = validateFlightItinerary({
    airline: 'Kenya Airways',
    flightNumber: 'KQ100',
    originAirport: 'NBO (Nairobi)',
    destinationAirport: 'YYZ (Toronto)',
    departureDate: '2026-12-20',
    arrivalDate: '2026-12-21',
    bookingRef: 'PNR123',
  });
  assert.equal(ok.valid, true);
});

test('validatePaymentInput validates M-Pesa STK, M-Pesa code, and Card', () => {
  assert.equal(validatePaymentInput({ method: 'mpesa_stk', phone: '123', mpesaCode: '', cardLast4: '' }).valid, false);
  const stkOk = validatePaymentInput({ method: 'mpesa_stk', phone: '+254712345678', mpesaCode: '', cardLast4: '' });
  assert.equal(stkOk.valid, true);

  assert.equal(validatePaymentInput({ method: 'mpesa_code', phone: '', mpesaCode: 'AB', cardLast4: '' }).valid, false);
  const codeOk = validatePaymentInput({ method: 'mpesa_code', phone: '', mpesaCode: 'SH84K92MPX', cardLast4: '' });
  assert.equal(codeOk.valid, true);
  if (codeOk.valid) {
    assert.equal(codeOk.reference, 'MPESA-SH84K92MPX');
  }

  assert.equal(validatePaymentInput({ method: 'card', phone: '', mpesaCode: '', cardLast4: '12' }).valid, false);
  assert.equal(validatePaymentInput({ method: 'card', phone: '', mpesaCode: '', cardLast4: '4242' }).valid, true);
});
