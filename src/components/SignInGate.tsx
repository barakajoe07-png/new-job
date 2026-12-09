import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  CreditCard,
  Globe2,
  PlaneTakeoff,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { motion } from 'motion/react';
import { KENYAN_TESTIMONIALS } from '../data/testimonials';
import { signInWithGoogle } from '../lib/firebase';
import {
  createEmptyRegistrationDraft,
  EDUCATION_LEVEL_OPTIONS,
  GENDER_OPTIONS,
  REGISTRATION_COUNTRIES,
  REGISTRATION_SECTORS,
  savePendingRegistrationDraft,
  validateApplicantRegistration,
  type ApplicantRegistrationDraft,
} from '../lib/registration';
import type { TargetRegion } from '../types/portal';
import { GlassReveal } from './GlassMotion';

const FIVE_STEPS_PREVIEW = [
  {
    num: '01',
    title: 'Select Role & Application Form',
    fee: 'KSh 4,500',
    detail:
      'Pick an employer-sponsored job and open your verified application dossier.',
  },
  {
    num: '02',
    title: 'Document Screening',
    fee: 'KSh 8,500',
    detail:
      'Submit National ID, Birth Certificate, and Passport (or KSh 12,500 passport filing).',
  },
  {
    num: '03',
    title: 'Employer & Work Permit',
    fee: 'KSh 15,500',
    detail:
      'Signed overseas employment contract and labour entry authorisation filing.',
  },
  {
    num: '04',
    title: 'Embassy Visa & Medicals',
    fee: 'KSh 24,000',
    detail:
      'Biometrics appointment, panel medical screening, and Type D visa stamping.',
  },
  {
    num: '05',
    title: 'Flight & Arrival Settlement',
    fee: 'From KSh 11,000',
    detail:
      'Flight itinerary booking, airport pickup dispatch, and city registration.',
  },
];

const FEATURED_CORRIDORS = [
  {
    sector: 'Hospitality & Hotel',
    roles: 'Housekeepers, Front Desk, Kitchen Stewards',
    regions: 'Banff, Toronto, Dublin',
    pay: 'KSh 340,000 – 450,000 / mo eq.',
  },
  {
    sector: 'Caregiving & Support',
    roles: 'Live-in Caregivers, Senior Support Aides',
    regions: 'Mississauga, Ottawa, Surrey',
    pay: 'KSh 360,000 – 480,000 / mo eq.',
  },
  {
    sector: 'Construction & Skilled Trades',
    roles: 'Electricians, Welders, Plumbers, Carpenters',
    regions: 'Munich, Calgary, Rotterdam',
    pay: 'KSh 440,000 – 620,000 / mo eq.',
  },
  {
    sector: 'Factory, Agriculture & Logistics',
    roles: 'Packers, Greenhouse Workers, Warehouse Pickers',
    regions: 'Guelph, Montreal, Doha',
    pay: 'KSh 290,000 – 430,000 / mo eq.',
  },
];

interface SignInGateProps {
  onEnterDemo?: () => void;
  onRegisterDemo?: (draft: ApplicantRegistrationDraft) => void;
}

export const SignInGate: React.FC<SignInGateProps> = ({
  onEnterDemo,
  onRegisterDemo,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [regDraft, setRegDraft] = useState<ApplicantRegistrationDraft>(
    createEmptyRegistrationDraft,
  );
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof ApplicantRegistrationDraft, string>>
  >({});
  const [regNotice, setRegNotice] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [corridorImgFailed, setCorridorImgFailed] = useState(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const updateField = <K extends keyof ApplicantRegistrationDraft>(
    key: K,
    value: ApplicantRegistrationDraft[K],
  ) => {
    setRegDraft((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleQuickGoogleLogin = async () => {
    setLoading(true);
    setErrorMsg(null);
    setRegNotice(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Unable to sign in with Google.';
      setErrorMsg(msg);
      setLoading(false);
    }
  };

  const validateAndPrepareRegistration = (): boolean => {
    const result = validateApplicantRegistration(regDraft);
    setFieldErrors(result.fieldErrors);
    if (!result.valid) {
      setErrorMsg(result.errors[0] || 'Please complete all required registration fields.');
      return false;
    }
    setErrorMsg(null);
    savePendingRegistrationDraft(regDraft);
    return true;
  };

  const handleRegisterAndGoogleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateAndPrepareRegistration()) return;

    setLoading(true);
    setRegNotice('Registration saved. Opening Google verification to activate your account...');
    try {
      await signInWithGoogle();
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Unable to complete Google sign-in right now.';
      setErrorMsg(msg);
      setRegNotice(null);
      setLoading(false);
    }
  };

  const handleRegisterIntoDemo = () => {
    if (!validateAndPrepareRegistration()) return;
    if (onRegisterDemo) {
      onRegisterDemo(regDraft);
    } else {
      onEnterDemo?.();
    }
  };

  const focusRegistrationForm = () => {
    const el = document.getElementById('register');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => nameInputRef.current?.focus(), 250);
  };

  return (
    <div className="min-h-screen text-[#1F130D] relative">
      {/* 3-Zone Frosted Glass Top Navigation Bar */}
      <header className="sticky top-0 z-20 bg-[#FFFCF5]/80 backdrop-blur-xl shadow-[0_12px_32px_-16px_rgba(35,22,16,0.14)]">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-6">
          <a
            href="#top"
            className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-[#1F130D] whitespace-nowrap shrink-0"
          >
            <span className="w-7 h-7 rounded-lg bg-[#231610] text-[#FACC15] flex items-center justify-center text-sm shadow-md">
              D
            </span>
            <span>DiasporaPath</span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#574134]">
            <a
              href="#register"
              className="hover:text-[#1F130D] hover:underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Register
            </a>
            <a
              href="#process"
              className="hover:text-[#1F130D] hover:underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              5-Step Process
            </a>
            <a
              href="#passport-help"
              className="hover:text-[#1F130D] hover:underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Passport Support
            </a>
            <a
              href="#stories"
              className="hover:text-[#1F130D] hover:underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Kenyan Stories
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleQuickGoogleLogin}
              disabled={loading}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 rounded-xl shadow-[0_10px_22px_-8px_rgba(234,179,8,0.55)] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{loading ? 'Connecting...' : 'Sign In with Google'}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section: Left Editorial + Documentary Spotlight, Right Borderless Registration Panel */}
      <main id="top">
        <section className="max-w-[1240px] mx-auto px-5 sm:px-8 pt-8 pb-14 lg:pt-12 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left 5 Columns: Editorial Pitch + Placement Spotlight + Metrics */}
            <GlassReveal className="lg:col-span-5 flex flex-col gap-6">
              <div>
                <p className="text-xs font-semibold text-[#92400E] tracking-wide mb-3">
                  Kenya to Canada, Europe &amp; Gulf · Verified Employment Corridors
                </p>
                <h1
                  className="font-display font-bold text-[#1F130D] tracking-tight leading-[1.08] text-balance mb-4"
                  style={{ fontSize: 'clamp(2rem, 3.2vw, 3rem)' }}
                >
                  Register once &amp; start your overseas job and visa journey.
                </h1>
                <p className="text-sm sm:text-base text-[#574134] leading-relaxed">
                  Create your verified applicant profile with your National ID, locality, education, and spoken languages, then browse 41+ employer-sponsored roles with transparent KSh milestone payments.
                </p>

                <div className="flex flex-wrap items-center gap-3 mt-5">
                  <button
                    type="button"
                    onClick={focusRegistrationForm}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] rounded-xl shadow-[0_12px_26px_-8px_rgba(234,179,8,0.55)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span>Start Registration</span>
                  </button>
                  {onEnterDemo && (
                    <button
                      type="button"
                      onClick={onEnterDemo}
                      className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-[0_12px_26px_-10px_rgba(35,22,16,0.4)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Explore Interactive Demo</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Documentary Spotlight Card */}
              <div className="glass-espresso rounded-2xl overflow-hidden flex flex-col">
                <div className="relative h-52 bg-[#2D1B13]">
                  {heroImgFailed ? (
                    <div className="w-full h-full bg-[#231610] flex flex-col items-center justify-center p-6 text-center text-white">
                      <Globe2 className="w-10 h-10 text-[#FACC15] mb-3" />
                      <p className="font-display text-base font-semibold">
                        Kenyan Hospitality &amp; Trade Placements
                      </p>
                    </div>
                  ) : (
                    <img
                      src="/src/assets/images/kenyan_worker_placement_1796746812883.jpg"
                      alt="Kenyan hospitality supervisors on duty at a Canadian hotel reception"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="bg-gradient-to-br from-[#231610] to-[#3B2316] text-white p-5">
                  <p className="text-xs font-semibold text-[#FACC15] mb-1">
                    Verified Placement · Toronto &amp; Banff Corridors
                  </p>
                  <p className="font-display text-sm font-semibold leading-snug text-[#FEF9EC]">
                    Direct employer contracts across hospitality, caregiving, trades, and cold-chain logistics.
                  </p>
                </div>
              </div>

              {/* Borderless Frosted Quantitative Bar */}
              <div className="grid grid-cols-3 gap-3">
                <div className="glass-panel rounded-2xl p-3.5">
                  <p className="font-mono text-xl font-bold text-[#1F130D] tabular-nums">
                    41+
                  </p>
                  <p className="text-[11px] text-[#574134] mt-0.5 leading-snug">
                    Verified Roles
                  </p>
                </div>
                <div className="glass-amber rounded-2xl p-3.5">
                  <p className="font-mono text-xl font-bold text-[#78350F] tabular-nums">
                    KSh 4,500
                  </p>
                  <p className="text-[11px] text-[#574134] mt-0.5 leading-snug">
                    Step 1 Fee
                  </p>
                </div>
                <div className="glass-panel rounded-2xl p-3.5">
                  <p className="font-mono text-xl font-bold text-[#1F130D] tabular-nums">
                    5 Steps
                  </p>
                  <p className="text-[11px] text-[#574134] mt-0.5 leading-snug">
                    Form to Arrival
                  </p>
                </div>
              </div>
            </GlassReveal>

            {/* Right 7 Columns: Full Borderless Glass Applicant Registration Form */}
            <GlassReveal delay={0.08} className="lg:col-span-7">
              <section
                id="register"
                aria-labelledby="registration-card-heading"
                className="glass-panel rounded-2xl overflow-hidden"
              >
                <div className="glass-espresso text-white px-5 sm:px-7 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FACC15]">
                      Applicant Sign-In &amp; Registration
                    </p>
                    <h2
                      id="registration-card-heading"
                      className="font-display text-lg sm:text-xl font-bold text-white"
                    >
                      Create Your Relocation Profile
                    </h2>
                  </div>
                  <span className="text-xs text-[#E7D8C5] whitespace-nowrap">
                    Saves straight to your dossier
                  </span>
                </div>

                <form
                  onSubmit={handleRegisterAndGoogleSignIn}
                  noValidate
                  className="p-5 sm:p-7 space-y-4"
                >
                  {errorMsg && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-xl bg-red-50/95 shadow-[0_10px_24px_-12px_rgba(185,28,28,0.2)] text-xs text-red-800 space-y-1.5"
                    >
                      <div className="flex items-start gap-2 font-semibold">
                        <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                        <span>{errorMsg}</span>
                      </div>
                      {onEnterDemo && (
                        <button
                          type="button"
                          onClick={onEnterDemo}
                          className="font-semibold text-[#92400E] underline hover:text-[#1F130D] cursor-pointer"
                        >
                          Or open Grace Wambui starter demo instead →
                        </button>
                      )}
                    </div>
                  )}

                  {regNotice && (
                    <div className="p-3.5 rounded-xl bg-[#047857]/10 text-xs text-[#065F46] font-medium flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
                      <span>{regNotice}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="reg-full-name"
                        className="block text-xs font-semibold text-[#574134] mb-1"
                      >
                        Full Legal Names (As on ID) *
                      </label>
                      <input
                        id="reg-full-name"
                        ref={nameInputRef}
                        type="text"
                        required
                        value={regDraft.fullName}
                        onChange={(e) => updateField('fullName', e.target.value)}
                        placeholder="e.g., Daniel Kiprop Rotich"
                        className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      />
                      {fieldErrors.fullName && (
                        <p className="text-[11px] text-red-700 mt-1 font-medium">
                          {fieldErrors.fullName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="reg-phone"
                        className="block text-xs font-semibold text-[#574134] mb-1"
                      >
                        Contact Mobile Number *
                      </label>
                      <input
                        id="reg-phone"
                        type="tel"
                        required
                        value={regDraft.phone}
                        onChange={(e) => updateField('phone', e.target.value)}
                        placeholder="+254 712 345 678"
                        className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      />
                      {fieldErrors.phone && (
                        <p className="text-[11px] text-red-700 mt-1 font-medium">
                          {fieldErrors.phone}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="reg-id-number"
                        className="block text-xs font-semibold text-[#574134] mb-1"
                      >
                        National ID Number *
                      </label>
                      <input
                        id="reg-id-number"
                        type="text"
                        required
                        value={regDraft.nationalIdNumber}
                        onChange={(e) => updateField('nationalIdNumber', e.target.value)}
                        placeholder="e.g., 36201944"
                        className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      />
                      {fieldErrors.nationalIdNumber && (
                        <p className="text-[11px] text-red-700 mt-1 font-medium">
                          {fieldErrors.nationalIdNumber}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="reg-locality"
                        className="block text-xs font-semibold text-[#574134] mb-1"
                      >
                        Locality (Town / Estate / County) *
                      </label>
                      <input
                        id="reg-locality"
                        type="text"
                        required
                        value={regDraft.locality}
                        onChange={(e) => updateField('locality', e.target.value)}
                        placeholder="e.g., Eldoret, Uasin Gishu"
                        className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      />
                      {fieldErrors.locality && (
                        <p className="text-[11px] text-red-700 mt-1 font-medium">
                          {fieldErrors.locality}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="reg-email"
                        className="block text-xs font-semibold text-[#574134] mb-1"
                      >
                        Email Address *
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        required
                        value={regDraft.email}
                        onChange={(e) => updateField('email', e.target.value)}
                        placeholder="e.g., daniel.rotich@example.com"
                        className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      />
                      {fieldErrors.email && (
                        <p className="text-[11px] text-red-700 mt-1 font-medium">
                          {fieldErrors.email}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="reg-gender"
                        className="block text-xs font-semibold text-[#574134] mb-1"
                      >
                        Gender *
                      </label>
                      <select
                        id="reg-gender"
                        required
                        value={regDraft.gender}
                        onChange={(e) => updateField('gender', e.target.value)}
                        className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      >
                        <option value="">Select gender...</option>
                        {GENDER_OPTIONS.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.gender && (
                        <p className="text-[11px] text-red-700 mt-1 font-medium">
                          {fieldErrors.gender}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="reg-education"
                        className="block text-xs font-semibold text-[#574134] mb-1"
                      >
                        Level of Education *
                      </label>
                      <select
                        id="reg-education"
                        required
                        value={regDraft.educationLevel}
                        onChange={(e) => updateField('educationLevel', e.target.value)}
                        className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      >
                        <option value="">Select highest level...</option>
                        {EDUCATION_LEVEL_OPTIONS.map((edu) => (
                          <option key={edu} value={edu}>
                            {edu}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.educationLevel && (
                        <p className="text-[11px] text-red-700 mt-1 font-medium">
                          {fieldErrors.educationLevel}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="reg-languages"
                        className="block text-xs font-semibold text-[#574134] mb-1"
                      >
                        Languages Spoken *
                      </label>
                      <input
                        id="reg-languages"
                        type="text"
                        required
                        value={regDraft.languages}
                        onChange={(e) => updateField('languages', e.target.value)}
                        placeholder="e.g., English (Fluent), Kiswahili (Native)"
                        className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      />
                      {fieldErrors.languages && (
                        <p className="text-[11px] text-red-700 mt-1 font-medium">
                          {fieldErrors.languages}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Additional Work & Relocation Profile Fields */}
                  <div className="glass-subsurface rounded-2xl p-4 space-y-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#92400E]">
                      Work Track, Citizenship &amp; Next of Kin
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="reg-nationality"
                          className="block text-[11px] font-semibold text-[#574134] mb-1"
                        >
                          Citizenship
                        </label>
                        <select
                          id="reg-nationality"
                          value={regDraft.nationality}
                          onChange={(e) => updateField('nationality', e.target.value)}
                          className="w-full min-h-[38px] px-3 py-1.5 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        >
                          {REGISTRATION_COUNTRIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="reg-sector"
                          className="block text-[11px] font-semibold text-[#574134] mb-1"
                        >
                          Preferred Work Sector
                        </label>
                        <select
                          id="reg-sector"
                          value={regDraft.primarySector}
                          onChange={(e) => updateField('primarySector', e.target.value)}
                          className="w-full min-h-[38px] px-3 py-1.5 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        >
                          {REGISTRATION_SECTORS.map((sec) => (
                            <option key={sec} value={sec}>
                              {sec}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="reg-region"
                          className="block text-[11px] font-semibold text-[#574134] mb-1"
                        >
                          Destination Region
                        </label>
                        <select
                          id="reg-region"
                          value={regDraft.targetRegion}
                          onChange={(e) =>
                            updateField('targetRegion', e.target.value as TargetRegion)
                          }
                          className="w-full min-h-[38px] px-3 py-1.5 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        >
                          <option value="Canada">Canada</option>
                          <option value="Europe">Europe</option>
                          <option value="Gulf">Gulf</option>
                          <option value="All">All Regions</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="reg-experience"
                          className="block text-[11px] font-semibold text-[#574134] mb-1"
                        >
                          Years Experience
                        </label>
                        <input
                          id="reg-experience"
                          type="number"
                          min={0}
                          max={60}
                          value={regDraft.experienceYears}
                          onChange={(e) =>
                            updateField('experienceYears', Number(e.target.value))
                          }
                          className="w-full min-h-[38px] px-3 py-1.5 text-xs font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="reg-emergency-name"
                          className="block text-[11px] font-semibold text-[#574134] mb-1"
                        >
                          Emergency Contact / Next of Kin Name
                        </label>
                        <input
                          id="reg-emergency-name"
                          type="text"
                          value={regDraft.emergencyContactName}
                          onChange={(e) =>
                            updateField('emergencyContactName', e.target.value)
                          }
                          placeholder="Full name of family contact"
                          className="w-full min-h-[38px] px-3 py-1.5 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="reg-emergency-phone"
                          className="block text-[11px] font-semibold text-[#574134] mb-1"
                        >
                          Emergency Contact Mobile
                        </label>
                        <input
                          id="reg-emergency-phone"
                          type="tel"
                          value={regDraft.emergencyContactPhone}
                          onChange={(e) =>
                            updateField('emergencyContactPhone', e.target.value)
                          }
                          placeholder="+254 7XX XXX XXX"
                          className="w-full min-h-[38px] px-3 py-1.5 text-xs font-mono glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="reg-skills"
                        className="block text-[11px] font-semibold text-[#574134] mb-1"
                      >
                        Trade Skills &amp; Experience Summary
                      </label>
                      <input
                        id="reg-skills"
                        type="text"
                        value={regDraft.skillsSummary}
                        onChange={(e) => updateField('skillsSummary', e.target.value)}
                        placeholder="e.g., 4 years commercial electrical installation, hotel housekeeping, or elderly care..."
                        className="w-full min-h-[38px] px-3 py-1.5 text-xs glass-input rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                      />
                    </div>
                  </div>

                  {/* Primary Submit Actions */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                    <motion.button
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.99 }}
                      type="submit"
                      disabled={loading}
                      className="min-h-[46px] flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 rounded-xl shadow-[0_14px_28px_-10px_rgba(234,179,8,0.55)] transition-all whitespace-nowrap cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>
                        {loading
                          ? 'Connecting Google Account...'
                          : 'Register & Sign In with Google'}
                      </span>
                    </motion.button>

                    <motion.button
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.99 }}
                      type="button"
                      onClick={handleRegisterIntoDemo}
                      className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-[0_12px_24px_-10px_rgba(35,22,16,0.42)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4 text-[#FACC15] shrink-0" />
                      <span>Register &amp; Enter Demo</span>
                    </motion.button>
                  </div>

                  <p className="text-[11px] text-[#785E4F] leading-relaxed">
                    Already registered? Use{' '}
                    <button
                      type="button"
                      onClick={handleQuickGoogleLogin}
                      disabled={loading}
                      className="font-semibold text-[#92400E] hover:text-[#1F130D] underline underline-offset-2 cursor-pointer"
                    >
                      Returning Applicant Google Sign-In
                    </button>
                    . After sign-in, upload your National ID photos and check passport status.
                  </p>
                </form>
              </section>
            </GlassReveal>
          </div>
        </section>

        {/* Section 2: Deep Espresso Glass 5-Step Guided Process Ledger */}
        <section id="process" className="glass-espresso text-white py-16">
          <div className="max-w-[1240px] mx-auto px-5 sm:px-8 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#FACC15] mb-2">
                  Transparent Milestone Billing in KSh
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white text-balance">
                  Pay one clear step at a time—never opaque lump sums.
                </h2>
              </div>
              <p className="text-sm text-[#E7D8C5] max-w-md leading-relaxed">
                Every fee is denominated in Kenyan Shillings and paid via M-Pesa or Card only when you reach that stage.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-3.5">
              {FIVE_STEPS_PREVIEW.map((step, idx) => (
                <motion.div
                  key={step.num}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.25, delay: idx * 0.04 }}
                  whileHover={{ y: -3 }}
                  className="rounded-2xl bg-white/[0.06] backdrop-blur-md p-5 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.45)] flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="font-mono text-xs font-bold text-[#FACC15] tabular-nums">
                        {step.num}.
                      </span>
                      <span className="font-mono text-xs font-semibold text-white tabular-nums">
                        {step.fee}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-white leading-snug">
                      {step.title}
                    </h3>
                    <p className="text-xs text-[#E7D8C5] mt-2 leading-relaxed">
                      {step.detail}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Golden Amber Highlight Panel for No-Passport Support */}
            <div
              id="passport-help"
              className="rounded-2xl bg-gradient-to-r from-[#FACC15] to-[#F59E0B] text-[#1F130D] p-6 shadow-[0_20px_44px_-14px_rgba(245,158,11,0.45)] flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <CreditCard className="w-5 h-5 text-[#1F130D] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-[#1F130D]">
                    No International Passport Yet? Add eCitizen Passport Processing for KSh 12,500
                  </p>
                  <p className="text-xs text-[#3B2316] mt-1 leading-relaxed">
                    During sign-in, tell us whether you already hold a valid passport. If not, we handle eCitizen booking, document packaging, and tracking for KSh 12,500.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={focusRegistrationForm}
                className="min-h-[42px] px-5 py-2.5 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-[0_10px_24px_-8px_rgba(35,22,16,0.45)] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Register &amp; Check Passport
              </button>
            </div>
          </div>
        </section>

        {/* Section 3: Asymmetric Bento Kenyan Testimonials + JKIA Asset */}
        <section
          id="stories"
          className="max-w-[1240px] mx-auto px-5 sm:px-8 py-16 space-y-8"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#92400E] mb-1.5">
                Verified Kenyan Applicant Outcomes
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1F130D] text-balance">
                Applicants from Eldoret, Nyeri, Kisumu, and Kericho now working abroad.
              </h2>
            </div>
            <p className="text-xs text-[#574134] max-w-sm">
              Every milestone, employer offer, and KSh payment log is recorded inside the applicant workspace.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-6 gap-4">
              {KENYAN_TESTIMONIALS.map((item, index) => {
                const spanClass =
                  index === 0 || index === 3 ? 'sm:col-span-4' : 'sm:col-span-2';
                return (
                  <motion.article
                    key={item.id}
                    whileHover={{ y: -3 }}
                    transition={{ duration: 0.2 }}
                    className={`${spanClass} rounded-2xl p-6 flex flex-col justify-between gap-5 ${
                      item.featured
                        ? 'glass-espresso text-white'
                        : 'glass-panel text-[#1F130D]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div
                        className={`text-xs font-medium flex flex-wrap items-center gap-1.5 ${
                          item.featured ? 'text-[#FACC15]' : 'text-[#92400E]'
                        }`}
                      >
                        <span>{item.timeline}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {item.highlightMetric}
                        </span>
                      </div>
                      <p
                        className={`text-sm leading-relaxed ${
                          item.featured ? 'text-[#FEF9EC]' : 'text-[#3B2316]'
                        }`}
                      >
                        “{item.quote}”
                      </p>
                    </div>

                    <div
                      className={`pt-3.5 rounded-xl px-3.5 py-2.5 ${
                        item.featured ? 'bg-white/[0.06]' : 'bg-[#231610]/[0.035]'
                      }`}
                    >
                      <p
                        className={`font-display text-sm font-bold ${
                          item.featured ? 'text-white' : 'text-[#1F130D]'
                        }`}
                      >
                        {item.fullName}
                      </p>
                      <p
                        className={`text-xs mt-0.5 ${
                          item.featured ? 'text-[#E7D8C5]' : 'text-[#574134]'
                        }`}
                      >
                        {item.role} · {item.employer}
                      </p>
                      <p
                        className={`text-[11px] mt-0.5 ${
                          item.featured ? 'text-[#FBBF24]' : 'text-[#785E4F]'
                        }`}
                      >
                        {item.hometown} → {item.destination}
                      </p>
                    </div>
                  </motion.article>
                );
              })}
            </div>

            <div className="lg:col-span-4 glass-espresso rounded-2xl overflow-hidden flex flex-col">
              <div className="flex-1 min-h-[240px] bg-[#2D1B13]">
                {corridorImgFailed ? (
                  <div className="w-full h-full min-h-[240px] bg-[#231610] flex flex-col items-center justify-center p-6 text-center text-white">
                    <PlaneTakeoff className="w-10 h-10 text-[#FACC15] mb-3" />
                    <p className="font-display text-base font-semibold">
                      JKIA Departure to Arrival Support
                    </p>
                  </div>
                ) : (
                  <img
                    src="/src/assets/images/portal_departure_gate_1796745102154.jpg"
                    alt="International airport departure gate concourse"
                    referrerPolicy="no-referrer"
                    onError={() => setCorridorImgFailed(true)}
                    className="w-full h-full lg:h-full object-cover"
                  />
                )}
              </div>
              <div className="bg-[#231610] text-white p-6 space-y-3">
                <p className="text-xs font-semibold text-[#FACC15]">
                  Nairobi JKIA Departure Desk
                </p>
                <p className="font-display text-lg font-bold leading-snug text-[#FEF9EC]">
                  Flight PNR issuance &amp; host-city arrival registration included in Step 5.
                </p>
                <button
                  type="button"
                  onClick={focusRegistrationForm}
                  className="w-full min-h-[42px] py-2.5 px-4 text-xs font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] rounded-xl shadow-[0_10px_24px_-8px_rgba(250,204,21,0.45)] transition-all duration-150 cursor-pointer"
                >
                  Open Registration Form
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Borderless Frosted Open Sectors */}
        <section id="sectors" className="py-16">
          <div className="max-w-[1240px] mx-auto px-5 sm:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#1F130D]">
                  Sectors Hiring Now
                </h2>
                <p className="text-sm text-[#574134] mt-1">
                  Register and sign in to inspect all 41+ open roles, check eligibility, and start Step 1.
                </p>
              </div>
              <button
                type="button"
                onClick={focusRegistrationForm}
                className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-[0_12px_26px_-8px_rgba(35,22,16,0.38)] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Briefcase className="w-4 h-4 text-[#FACC15]" />
                <span>Register to Browse 41 Jobs</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {FEATURED_CORRIDORS.map((item) => (
                <motion.div
                  key={item.sector}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.2 }}
                  className="glass-panel rounded-2xl p-6 flex flex-col justify-between gap-5"
                >
                  <div>
                    <p className="font-display text-sm font-bold text-[#1F130D]">
                      {item.sector}
                    </p>
                    <p className="text-xs text-[#574134] mt-2 leading-relaxed">
                      {item.roles}
                    </p>
                  </div>
                  <div className="pt-3.5 rounded-xl bg-[#231610]/[0.035] px-3.5 py-2.5 text-xs">
                    <p className="text-[#785E4F]">{item.regions}</p>
                    <p className="font-mono font-semibold text-[#92400E] tabular-nums mt-1">
                      {item.pay}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Frosted Footer */}
      <footer className="bg-[#FFFCF5]/60 backdrop-blur-md py-8 shadow-[0_-8px_24px_-14px_rgba(35,22,16,0.08)]">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#574134]">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-[#1F130D]">
              DiasporaPath
            </span>
            <span aria-hidden="true">·</span>
            <span>Overseas Employment &amp; Visa Guidance (KSh)</span>
          </div>
          <p className="text-[#785E4F]">
            Verified Kenyan Shilling milestone ledger
          </p>
        </div>
      </footer>
    </div>
  );
};
