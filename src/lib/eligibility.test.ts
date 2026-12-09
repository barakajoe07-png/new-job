import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateEligibility } from './eligibility';
import type { JobListing, UserProfile, VaultDocument } from '../types/portal';

const sampleJob: JobListing = {
  id: 'job_test_1',
  title: 'Hotel Housekeeper',
  employer: 'Banff Alpine Lodge',
  region: 'Canada',
  country: 'Canada',
  city: 'Banff, AB',
  sector: 'Hospitality & Hotel',
  salaryMin: 3600,
  salaryMax: 4200,
  currency: 'CAD',
  salaryLabel: '$3,600 – $4,200 CAD/mo',
  sponsorshipType: 'LMIA Work Permit',
  processingWindow: '4–6 weeks',
  minExperienceYears: 1,
  languageRequirement: 'Basic English',
  housingIncluded: true,
  flightCovered: false,
  requiredDocs: ['International Passport', 'National ID', 'Birth Certificate'],
  dutiesSummary: 'Suite upkeep and linen turnover.',
  openingsCount: 10,
};

const futureDate = new Date(Date.now() + 1000 * 60 * 60 * 24 * 365)
  .toISOString()
  .slice(0, 10);

const completeProfile: UserProfile = {
  uid: 'u1',
  fullName: 'Grace Wambui',
  email: 'grace@example.com',
  nationality: 'Kenya',
  targetRegion: 'Canada',
  primarySector: 'Hospitality & Hotel',
  experienceYears: 3,
  passportNumber: 'AK998877',
  passportExpiry: futureDate,
  relocationFormCompleted: true,
};

const verifiedDocs: VaultDocument[] = [
  { id: 'doc_passport', ownerId: 'u1', docType: 'International Passport', title: 'Passport', status: 'Verified' },
  { id: 'doc_national_id', ownerId: 'u1', docType: 'National ID', title: 'National ID', status: 'Uploaded' },
  { id: 'doc_birth_certificate', ownerId: 'u1', docType: 'Birth Certificate', title: 'Birth Certificate', status: 'Under Review' },
];

test('evaluateEligibility returns 100% when profile and all required docs are ready', () => {
  const res = evaluateEligibility(sampleJob, completeProfile, verifiedDocs);
  assert.equal(res.eligibleNow, true);
  assert.equal(res.scorePercent, 100);
  assert.equal(res.missingChecks.length, 0);
});

test('evaluateEligibility detects missing profile and missing docs', () => {
  const res = evaluateEligibility(sampleJob, null, []);
  assert.equal(res.eligibleNow, false);
  assert.equal(res.scorePercent, 0);
});

test('evaluateEligibility flags Action Required documents and low experience', () => {
  const docsWithFlag: VaultDocument[] = [
    ...verifiedDocs.slice(0, 2),
    { id: 'doc_birth_certificate', ownerId: 'u1', docType: 'Birth Certificate', title: 'Birth Certificate', status: 'Action Required' },
  ];
  const res = evaluateEligibility(
    sampleJob,
    { ...completeProfile, experienceYears: 0 },
    docsWithFlag,
  );
  assert.equal(res.eligibleNow, false);
  assert.ok(res.missingChecks.some((m) => m.includes('Action Required')));
  assert.ok(res.missingChecks.some((m) => m.includes('experience')));
});
