import React, { useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  CreditCard,
  Globe2,
  PlaneTakeoff,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { KENYAN_TESTIMONIALS } from '../data/testimonials';
import { signInWithGoogle } from '../lib/firebase';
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
}

export const SignInGate: React.FC<SignInGateProps> = ({ onEnterDemo }) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [corridorImgFailed, setCorridorImgFailed] = useState(false);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setErrorMsg(null);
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

  return (
    <div className="min-h-screen text-[#1F130D] relative">
      {/* 3-Zone Frosted Glass Top Navigation Bar */}
      <header className="sticky top-0 z-20 bg-[#FFFCF5]/75 backdrop-blur-xl shadow-[0_12px_32px_-16px_rgba(35,22,16,0.14)]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-[#1F130D] whitespace-nowrap shrink-0"
          >
            <span className="w-7 h-7 rounded-lg bg-[#231610] text-[#FACC15] flex items-center justify-center text-sm shadow-md">
              D
            </span>
            <span>DiasporaPath</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#574134]">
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
            <a
              href="#sectors"
              className="hover:text-[#1F130D] hover:underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Open Sectors
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 rounded-xl shadow-[0_10px_22px_-8px_rgba(234,179,8,0.55)] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{loading ? 'Connecting...' : 'Continue with Google'}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section: Open Sunlit Canvas + Frosted Documentary Visual */}
      <main id="top">
        <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-10 pb-14 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left 7 Columns: Editorial Typography */}
            <GlassReveal className="lg:col-span-7 flex flex-col justify-between py-2">
              <div>
                <p className="text-xs font-semibold text-[#92400E] tracking-wide mb-4">
                  Kenya to Canada, Europe &amp; Gulf · Verified Employment Corridors
                </p>
                <h1
                  className="font-display font-bold text-[#1F130D] tracking-tight leading-[1.08] text-balance mb-6"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)' }}
                >
                  Step-by-step overseas jobs, passport help, and visa tracking in Kenyan Shillings.
                </h1>
                <p className="text-base sm:text-lg text-[#574134] leading-relaxed max-w-2xl mb-8">
                  Browse 41+ vetted hospitality, caregiving, trade, factory, and farm openings. Pay one transparent KSh fee per milestone via M-Pesa or Card to open your application form, document review, work permit filing, and flight itinerary.
                </p>

                {errorMsg && (
                  <div className="mb-5 p-4 rounded-2xl bg-red-50/90 backdrop-blur-md shadow-[0_12px_28px_-12px_rgba(185,28,28,0.22)] text-xs text-red-800 space-y-2">
                    <p>{errorMsg}</p>
                    {onEnterDemo && (
                      <button
                        type="button"
                        onClick={onEnterDemo}
                        className="font-semibold text-[#92400E] underline hover:text-[#1F130D] cursor-pointer"
                      >
                        Open Interactive Demo Workspace instead →
                      </button>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3.5">
                  <motion.button
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.99 }}
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={loading}
                    className="min-h-[48px] inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 rounded-xl shadow-[0_16px_32px_-10px_rgba(234,179,8,0.55)] transition-all duration-150 whitespace-nowrap cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {loading
                        ? 'Connecting Google Account...'
                        : 'Sign In with Google to Start'}
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </motion.button>
                  {onEnterDemo && (
                    <motion.button
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.99 }}
                      type="button"
                      onClick={onEnterDemo}
                      className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-[0_14px_28px_-10px_rgba(35,22,16,0.4)] transition-all duration-150 whitespace-nowrap cursor-pointer"
                    >
                      <span>Explore Interactive Demo</span>
                    </motion.button>
                  )}
                </div>

                <p className="text-xs text-[#574134] mt-5 leading-relaxed">
                  <a
                    href="#process"
                    className="font-semibold text-[#92400E] hover:underline underline-offset-4"
                  >
                    View 5-Step Fee Schedule
                  </a>
                  <span aria-hidden="true"> · </span>
                  No passport yet? We check your passport status after sign-in and support KSh 12,500 eCitizen passport filing.
                </p>
              </div>

              {/* Borderless Frosted Quantitative Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-10">
                <div className="glass-panel rounded-2xl p-4">
                  <p className="font-mono text-2xl font-bold text-[#1F130D] tabular-nums">
                    41+
                  </p>
                  <p className="text-xs text-[#574134] mt-0.5">
                    Verified Overseas Roles
                  </p>
                </div>
                <div className="glass-amber rounded-2xl p-4">
                  <p className="font-mono text-2xl font-bold text-[#78350F] tabular-nums">
                    KSh 4,500
                  </p>
                  <p className="text-xs text-[#574134] mt-0.5">
                    Step 1 Application Fee
                  </p>
                </div>
                <div className="glass-panel rounded-2xl p-4">
                  <p className="font-mono text-2xl font-bold text-[#1F130D] tabular-nums">
                    5 Milestones
                  </p>
                  <p className="text-xs text-[#574134] mt-0.5">
                    Form to City Arrival
                  </p>
                </div>
              </div>
            </GlassReveal>

            {/* Right 5 Columns: Borderless Frosted Espresso Documentary Card */}
            <GlassReveal delay={0.08} className="lg:col-span-5 flex flex-col">
              <div className="flex-1 glass-espresso rounded-2xl overflow-hidden flex flex-col">
                <div className="relative flex-1 min-h-[280px] bg-[#2D1B13]">
                  {heroImgFailed ? (
                    <div className="w-full h-full min-h-[280px] bg-[#231610] flex flex-col items-center justify-center p-6 text-center text-white">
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
                      className="w-full h-full lg:h-full object-cover"
                    />
                  )}
                </div>
                <div className="bg-gradient-to-br from-[#231610] to-[#3B2316] text-white p-6">
                  <p className="text-xs font-semibold text-[#FACC15] mb-1.5">
                    Verified Placement · Toronto &amp; Banff Corridors
                  </p>
                  <p className="font-display text-base font-semibold leading-snug text-[#FEF9EC]">
                    Direct employer contracts across hospitality, caregiving, trades, and cold-chain logistics.
                  </p>
                </div>
              </div>
            </GlassReveal>
          </div>
        </section>

        {/* Section 2: Deep Espresso Glass 5-Step Guided Process Ledger */}
        <section
          id="process"
          className="glass-espresso text-white py-16"
        >
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 space-y-10">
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
                onClick={handleGoogleLogin}
                disabled={loading}
                className="min-h-[42px] px-5 py-2.5 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-[0_10px_24px_-8px_rgba(35,22,16,0.45)] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Check Passport &amp; Start
              </button>
            </div>
          </div>
        </section>

        {/* Section 3: Asymmetric Bento Kenyan Testimonials + JKIA Asset */}
        <section
          id="stories"
          className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 space-y-8"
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
            {/* Asymmetric Bento Stories Grid */}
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

            {/* Second Visual Asset: Departure Concourse */}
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
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="w-full min-h-[42px] py-2.5 px-4 text-xs font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] rounded-xl shadow-[0_10px_24px_-8px_rgba(250,204,21,0.45)] transition-all duration-150 cursor-pointer"
                >
                  Open Relocation Tracker
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Borderless Frosted Open Sectors */}
        <section
          id="sectors"
          className="py-16"
        >
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#1F130D]">
                  Sectors Hiring Now
                </h2>
                <p className="text-sm text-[#574134] mt-1">
                  Sign in with Google to inspect all 41+ open roles, check eligibility, and start Step 1.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-[0_12px_26px_-8px_rgba(35,22,16,0.38)] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Briefcase className="w-4 h-4 text-[#FACC15]" />
                <span>Browse All 41 Jobs</span>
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
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#574134]">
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
