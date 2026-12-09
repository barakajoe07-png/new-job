import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRegistrationDraftToProfile,
  createEmptyRegistrationDraft,
  sanitizeRegistrationForProfile,
  validateApplicantRegistration,
} from './registration';
import type { UserProfile } from '../types/portal';

test('validateApplicantRegistration rejects empty required sign-in fields', () => {
  const empty = createEmptyRegistrationDraft();
  const res = validateApplicantRegistration(empty);
  assert.equal(res.valid, false);
  assert.ok(res.fieldErrors.fullName);
  assert.ok(res.fieldErrors.phone);
  assert.ok(res.fieldErrors.nationalIdNumber);
  assert.ok(res.fieldErrors.locality);
  assert.ok(res.fieldErrors.email);
  assert.ok(res.fieldErrors.gender);
  assert.ok(res.fieldErrors.educationLevel);
  assert.ok(res.fieldErrors.languages);
  assert.equal(res.errors.length, 8);
});

test('validateApplicantRegistration accepts complete Kenyan applicant registration', () => {
  const res = validateApplicantRegistration({
    fullName: 'Daniel Kiprop Rotich',
    phone: '+254 721 555 888',
    nationalIdNumber: '36201944',
    locality: 'Eldoret, Uasin Gishu',
    email: 'daniel.rotich@example.com',
    gender: 'Male',
    educationLevel: 'College Diploma / Higher Diploma',
    languages: 'English (Fluent), Kiswahili (Native), Kalenjin',
    nationality: 'Kenya',
    primarySector: 'Construction & Skilled Trades',
    targetRegion: 'Canada',
    experienceYears: 4,
    skillsSummary: 'Commercial wiring and solar backup maintenance.',
    emergencyContactName: 'Beatrice Rotich',
    emergencyContactPhone: '+254 711 222 333',
    hasPassport: true,
  });

  assert.equal(res.valid, true);
  assert.equal(res.errors.length, 0);
});

test('sanitizeRegistrationForProfile enforces schema bounds and gender allowlist', () => {
  const profileUpdates = sanitizeRegistrationForProfile({
    fullName: `  ${'A'.repeat(150)}  `,
    phone: '+254700123456',
    nationalIdNumber: '99887766',
    locality: '  Westlands, Nairobi  ',
    email: 'applicant@diaspora.ke',
    gender: 'UnexpectedValue',
    educationLevel: "Bachelor's Degree",
    languages: 'English, Kiswahili',
    nationality: 'Kenya',
    primarySector: 'Caregiving & Support',
    targetRegion: 'Europe',
    experienceYears: 99,
    skillsSummary: 'Patient support and mobility care.',
    emergencyContactName: 'Samuel Kamau',
    emergencyContactPhone: '+254712345678',
  });

  assert.equal(profileUpdates.fullName?.length, 120);
  assert.equal(profileUpdates.locality, 'Westlands, Nairobi');
  assert.equal(profileUpdates.gender, '');
  assert.equal(profileUpdates.experienceYears, 60);
});

test('applyRegistrationDraftToProfile hydrates base profile with all registered details', () => {
  const base: UserProfile = {
    uid: 'uid_123',
    fullName: 'Applicant',
    email: 'fallback@example.com',
    nationality: 'Kenya',
    targetRegion: 'Canada',
    primarySector: 'Hospitality & Hotel',
    experienceYears: 2,
    relocationFormCompleted: false,
  };

  const merged = applyRegistrationDraftToProfile(base, {
    fullName: 'Miriam Achieng Otieno',
    phone: '+254 733 444 555',
    nationalIdNumber: '31445590',
    locality: 'Kisumu Central, Kisumu',
    email: 'miriam.otieno@example.com',
    gender: 'Female',
    educationLevel: 'Vocational / Artisan Trade Certificate',
    languages: 'English, Kiswahili, Dholuo',
    nationality: 'Kenya',
    primarySector: 'Hospitality & Hotel',
    targetRegion: 'Gulf',
    experienceYears: 5,
    skillsSummary: 'Pastry chef and banquet service.',
    emergencyContactName: 'Joseph Otieno',
    emergencyContactPhone: '+254 720 111 222',
  });

  assert.equal(merged.fullName, 'Miriam Achieng Otieno');
  assert.equal(merged.phone, '+254 733 444 555');
  assert.equal(merged.nationalIdNumber, '31445590');
  assert.equal(merged.locality, 'Kisumu Central, Kisumu');
  assert.equal(merged.email, 'miriam.otieno@example.com');
  assert.equal(merged.gender, 'Female');
  assert.equal(merged.educationLevel, 'Vocational / Artisan Trade Certificate');
  assert.equal(merged.languages, 'English, Kiswahili, Dholuo');
  assert.equal(merged.targetRegion, 'Gulf');
  assert.equal(merged.experienceYears, 5);
});
