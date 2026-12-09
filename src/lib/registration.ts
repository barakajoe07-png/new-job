import { ALL_SECTORS } from '../data/jobsCatalog';
import type { TargetRegion, UserProfile } from '../types/portal';
import { clampNumber, clampStr } from './validation';

const PENDING_REG_KEY = 'dp_pending_registration_v1';

export const GENDER_OPTIONS = [
  'Female',
  'Male',
  'Non-binary',
  'Prefer not to say',
] as const;

export const EDUCATION_LEVEL_OPTIONS = [
  'Primary / KCPE Certificate',
  'Secondary / KCSE Certificate',
  'Vocational / Artisan Trade Certificate',
  'College Diploma / Higher Diploma',
  "Bachelor's Degree",
  "Master's / Postgraduate Degree",
] as const;

export const REGISTRATION_COUNTRIES = [
  'Kenya',
  'Uganda',
  'Tanzania',
  'Nigeria',
  'Ghana',
  'South Africa',
  'Rwanda',
  'Ethiopia',
  'Cameroon',
  'Zimbabwe',
  'Zambia',
  'Senegal',
  'Morocco',
  'Egypt',
  'Other',
] as const;

export const REGISTRATION_SECTORS = ALL_SECTORS.filter(
  (sector) => sector !== 'All Sectors',
);

export interface ApplicantRegistrationDraft {
  fullName: string;
  phone: string;
  nationalIdNumber: string;
  locality: string;
  email: string;
  gender: string;
  educationLevel: string;
  languages: string;
  nationality: string;
  primarySector: string;
  targetRegion: TargetRegion;
  experienceYears: number;
  skillsSummary: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  hasPassport?: boolean;
}

export function createEmptyRegistrationDraft(): ApplicantRegistrationDraft {
  return {
    fullName: '',
    phone: '',
    nationalIdNumber: '',
    locality: '',
    email: '',
    gender: '',
    educationLevel: '',
    languages: '',
    nationality: 'Kenya',
    primarySector: 'Hospitality & Hotel',
    targetRegion: 'Canada',
    experienceYears: 2,
    skillsSummary: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    hasPassport: false,
  };
}

export interface RegistrationValidationResult {
  valid: boolean;
  errors: string[];
  fieldErrors: Partial<Record<keyof ApplicantRegistrationDraft, string>>;
}

export function validateApplicantRegistration(
  draft: ApplicantRegistrationDraft,
): RegistrationValidationResult {
  const fieldErrors: Partial<Record<keyof ApplicantRegistrationDraft, string>> = {};
  const errors: string[] = [];

  const fullName = draft.fullName.trim();
  if (fullName.length < 2) {
    const msg = 'Enter your full legal names (at least 2 characters).';
    fieldErrors.fullName = msg;
    errors.push(msg);
  }

  const phoneDigits = draft.phone.replace(/\D/g, '');
  if (phoneDigits.length < 9) {
    const msg = 'Enter a valid contact mobile number (at least 9 digits).';
    fieldErrors.phone = msg;
    errors.push(msg);
  }

  const idNum = draft.nationalIdNumber.trim();
  if (idNum.length < 5) {
    const msg = 'Enter your National ID number (at least 5 characters).';
    fieldErrors.nationalIdNumber = msg;
    errors.push(msg);
  }

  const locality = draft.locality.trim();
  if (locality.length < 2) {
    const msg = 'Enter your locality (town, estate, or county).';
    fieldErrors.locality = msg;
    errors.push(msg);
  }

  const email = draft.email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const msg = 'Enter a valid email address.';
    fieldErrors.email = msg;
    errors.push(msg);
  }

  const gender = draft.gender.trim();
  if (!gender || !GENDER_OPTIONS.includes(gender as (typeof GENDER_OPTIONS)[number])) {
    const msg = 'Select your gender.';
    fieldErrors.gender = msg;
    errors.push(msg);
  }

  const education = draft.educationLevel.trim();
  if (education.length < 2) {
    const msg = 'Select your level of education.';
    fieldErrors.educationLevel = msg;
    errors.push(msg);
  }

  const languages = draft.languages.trim();
  if (languages.length < 2) {
    const msg = 'Enter the spoken language(s) you communicate in.';
    fieldErrors.languages = msg;
    errors.push(msg);
  }

  return {
    valid: errors.length === 0,
    errors,
    fieldErrors,
  };
}

export function sanitizeRegistrationForProfile(
  draft: ApplicantRegistrationDraft,
): Partial<UserProfile> {
  const safeGender = GENDER_OPTIONS.includes(
    draft.gender.trim() as (typeof GENDER_OPTIONS)[number],
  )
    ? draft.gender.trim()
    : '';
  const safeRegion: TargetRegion = ['Canada', 'Europe', 'Gulf', 'All'].includes(
    draft.targetRegion,
  )
    ? draft.targetRegion
    : 'Canada';

  return {
    fullName: clampStr(draft.fullName, 120) || 'Applicant',
    phone: clampStr(draft.phone, 40),
    nationalIdNumber: clampStr(draft.nationalIdNumber, 40),
    locality: clampStr(draft.locality, 120),
    email: clampStr(draft.email, 160),
    gender: clampStr(safeGender, 40),
    educationLevel: clampStr(draft.educationLevel, 80),
    languages: clampStr(draft.languages, 160),
    nationality: clampStr(draft.nationality || 'Kenya', 80),
    primarySector: clampStr(draft.primarySector || 'Hospitality & Hotel', 80),
    targetRegion: safeRegion,
    experienceYears: clampNumber(Number(draft.experienceYears ?? 0), 0, 60),
    skillsSummary: clampStr(draft.skillsSummary, 600),
    emergencyContactName: clampStr(draft.emergencyContactName, 120),
    emergencyContactPhone: clampStr(draft.emergencyContactPhone, 40),
    hasPassport: Boolean(draft.hasPassport),
  };
}

export function applyRegistrationDraftToProfile(
  baseProfile: UserProfile,
  draft: ApplicantRegistrationDraft | null,
): UserProfile {
  if (!draft) return baseProfile;
  const sanitized = sanitizeRegistrationForProfile(draft);
  return {
    ...baseProfile,
    fullName:
      sanitized.fullName && sanitized.fullName !== 'Applicant'
        ? sanitized.fullName
        : baseProfile.fullName,
    email: sanitized.email || baseProfile.email,
    phone: sanitized.phone || baseProfile.phone,
    nationalIdNumber: sanitized.nationalIdNumber || baseProfile.nationalIdNumber,
    locality: sanitized.locality || baseProfile.locality,
    gender: sanitized.gender || baseProfile.gender,
    educationLevel: sanitized.educationLevel || baseProfile.educationLevel,
    languages: sanitized.languages || baseProfile.languages,
    nationality: sanitized.nationality || baseProfile.nationality,
    primarySector: sanitized.primarySector || baseProfile.primarySector,
    targetRegion: sanitized.targetRegion || baseProfile.targetRegion,
    experienceYears:
      typeof sanitized.experienceYears === 'number'
        ? sanitized.experienceYears
        : baseProfile.experienceYears,
    skillsSummary: sanitized.skillsSummary || baseProfile.skillsSummary,
    emergencyContactName:
      sanitized.emergencyContactName || baseProfile.emergencyContactName,
    emergencyContactPhone:
      sanitized.emergencyContactPhone || baseProfile.emergencyContactPhone,
  };
}

export function savePendingRegistrationDraft(draft: ApplicantRegistrationDraft): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PENDING_REG_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPendingRegistrationDraft(): ApplicantRegistrationDraft | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(PENDING_REG_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ApplicantRegistrationDraft;
  } catch {
    return null;
  }
}

export function clearPendingRegistrationDraft(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(PENDING_REG_KEY);
  } catch {
    // Ignore errors
  }
}
