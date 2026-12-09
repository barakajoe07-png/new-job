import React, { useState } from 'react';
import {
  Briefcase,
  CheckSquare,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { UserProfile } from '../types/portal';

export type NavSection =
  | 'dashboard'
  | 'jobs'
  | 'submissions'
  | 'profile_vault'
  | 'language_test'
  | 'admin';

interface WorkspaceLayoutProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  profile: UserProfile | null;
  isAdmin?: boolean;
  isDemoMode?: boolean;
  onResetDemo?: () => void;
  jobsCount?: number;
  voiceCompleted?: boolean;
  activeApplicationsCount: number;
  verifiedDocsCount: number;
  totalDocsCount: number;
  onSignOut: () => void;
  children: React.ReactNode;
}

const SECTION_LABELS: Record<NavSection, string> = {
  dashboard: 'Progress & Step-by-Step Help',
  jobs: 'Browse Overseas Jobs',
  submissions: 'My Applications & Status',
  profile_vault: 'Saved Profile & Documents',
  language_test: 'Language Fluency & Voice Test',
  admin: 'Admin Desk & Quick Actions',
};

export const WorkspaceLayout: React.FC<WorkspaceLayoutProps> = ({
  activeSection,
  onSelectSection,
  profile,
  isAdmin = false,
  isDemoMode = false,
  onResetDemo,
  jobsCount = 41,
  voiceCompleted = false,
  activeApplicationsCount,
  verifiedDocsCount,
  totalDocsCount,
  onSignOut,
  children,
}) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const navItems: {
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: string;
  }[] = [
    { id: 'dashboard', label: 'Progress & Steps', icon: LayoutDashboard },
    {
      id: 'jobs',
      label: 'Browse All Jobs',
      icon: Briefcase,
      count: String(jobsCount),
    },
    {
      id: 'submissions',
      label: 'My Applications',
      icon: CheckSquare,
      count: activeApplicationsCount > 0 ? String(activeApplicationsCount) : undefined,
    },
    {
      id: 'profile_vault',
      label: 'Profile & Documents',
      icon: FileText,
      count: `${verifiedDocsCount}/${totalDocsCount}`,
    },
    {
      id: 'language_test',
      label: 'Language & Voice Test',
      icon: Mic,
      count: voiceCompleted ? 'Done' : undefined,
    },
    ...(isAdmin
      ? [{ id: 'admin' as NavSection, label: 'Admin Desk', icon: ShieldCheck }]
      : []),
  ];

  const handleNav = (id: NavSection) => {
    onSelectSection(id);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen print:bg-white flex flex-col lg:flex-row">
      {/* Desktop Left Borderless Espresso Frosted Sidebar Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 glass-espresso text-[#F5EAD9] z-20 print:hidden">
        <div className="h-16 px-6 flex items-center gap-2.5 bg-white/[0.03]">
          <span className="w-7 h-7 rounded-lg bg-[#FACC15] text-[#1F130D] font-display font-bold text-sm flex items-center justify-center shadow-[0_6px_16px_-4px_rgba(250,204,21,0.45)] shrink-0">
            D
          </span>
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap cursor-pointer"
          >
            DiasporaPath
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 text-sm font-medium rounded-xl transition-all duration-150 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#FACC15] text-[#1F130D] font-semibold shadow-[0_10px_24px_-8px_rgba(250,204,21,0.5)]'
                    : 'text-[#E7D8C5] hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#1F130D]' : 'text-[#FBBF24]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isActive ? 'text-[#3A241A] font-bold' : 'text-[#D4BFA8]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 bg-black/20 space-y-2">
          <div className="mb-2 px-1.5 py-1 rounded-xl bg-white/[0.04]">
            <p className="text-sm font-semibold text-white truncate">
              {profile?.fullName || 'Applicant'}
            </p>
            <p className="text-xs text-[#D4BFA8] truncate">
              {profile?.email || ''}
            </p>
            <p className="text-xs text-[#FACC15] mt-1 font-medium truncate">
              {profile?.nationality || 'Kenya'} · {profile?.targetRegion || 'Canada'}
            </p>
          </div>
          {isDemoMode && onResetDemo && (
            <button
              type="button"
              onClick={onResetDemo}
              className="w-full min-h-[38px] flex items-center justify-between px-3 py-1.5 text-xs font-medium text-[#FACC15] hover:text-white hover:bg-white/[0.08] rounded-xl transition-colors duration-150 whitespace-nowrap cursor-pointer"
            >
              <span>Reset Demo Workspace</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[40px] flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#E7D8C5] hover:text-white hover:bg-white/[0.08] rounded-xl transition-colors duration-150 whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>{isDemoMode ? 'Exit Demo' : 'Sign Out'}</span>
          </button>
        </div>
      </aside>

      {/* Animated Mobile Drawer Overlay */}
      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 lg:hidden flex print:hidden"
          >
            <div
              className="fixed inset-0 bg-[#1F130D]/60 backdrop-blur-sm"
              onClick={() => setMobileNavOpen(false)}
            />
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-64 max-w-[82vw] glass-espresso text-[#F5EAD9] h-full flex flex-col z-50"
            >
              <div className="h-14 px-5 flex items-center justify-between bg-white/[0.03]">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-[#FACC15] text-[#1F130D] font-display font-bold text-xs flex items-center justify-center">
                    D
                  </span>
                  <span className="font-display text-lg font-bold text-white whitespace-nowrap">
                    DiasporaPath
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#D4BFA8] hover:text-white rounded-xl"
                  aria-label="Close navigation menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 p-3 space-y-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 text-sm font-medium rounded-xl whitespace-nowrap transition-colors ${
                        isActive
                          ? 'bg-[#FACC15] text-[#1F130D] font-semibold shadow-md'
                          : 'text-[#E7D8C5] hover:bg-white/[0.08] hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-[#1F130D]' : 'text-[#FBBF24]'
                          }`}
                        />
                        <span>{item.label}</span>
                      </span>
                      {item.count && (
                        <span
                          className={`font-mono text-xs tabular-nums ${
                            isActive ? 'text-[#3A241A] font-bold' : 'text-[#D4BFA8]'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
              <div className="p-4 bg-black/20 space-y-2">
                <div className="px-1.5 pb-1">
                  <p className="text-sm font-semibold text-white truncate">
                    {profile?.fullName || 'Applicant'}
                  </p>
                  <p className="text-xs text-[#FACC15] truncate">
                    {profile?.nationality || 'Kenya'} · {profile?.targetRegion || 'Canada'}
                  </p>
                </div>
                {isDemoMode && onResetDemo && (
                  <button
                    type="button"
                    onClick={() => {
                      onResetDemo();
                      setMobileNavOpen(false);
                    }}
                    className="w-full min-h-[44px] flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#FACC15] hover:text-white hover:bg-white/[0.08] rounded-xl"
                  >
                    <span>Reset Demo Workspace</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSignOut}
                  className="w-full min-h-[44px] flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#E7D8C5] hover:text-white hover:bg-white/[0.08] rounded-xl"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{isDemoMode ? 'Exit Demo' : 'Sign Out'}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 print:pl-0 flex flex-col min-w-0">
        <header className="sticky top-0 z-10 h-14 sm:h-16 bg-[#FFFCF5]/75 backdrop-blur-xl shadow-[0_10px_30px_-14px_rgba(35,22,16,0.12)] px-4 sm:px-8 flex items-center justify-between gap-3 sm:gap-6 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center text-[#574134] hover:text-[#1F130D] rounded-xl shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#8C705C] hidden sm:inline whitespace-nowrap">
                DiasporaPath
              </span>
              <span className="text-[#C7B29C] hidden sm:inline">/</span>
              <h1 className="font-display text-sm sm:text-base font-semibold text-[#1F130D] truncate">
                <span className="sm:hidden">
                  {activeSection === 'dashboard'
                    ? 'Progress & Steps'
                    : SECTION_LABELS[activeSection]}
                </span>
                <span className="hidden sm:inline">{SECTION_LABELS[activeSection]}</span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {isAdmin && activeSection !== 'admin' && (
              <button
                type="button"
                onClick={() => onSelectSection('admin')}
                className="hidden sm:inline-flex items-center min-h-[40px] px-3.5 py-2 text-xs font-semibold text-white bg-[#231610] hover:bg-[#3A241A] rounded-xl shadow-[0_8px_18px_-6px_rgba(35,22,16,0.35)] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Admin Desk
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectSection('jobs')}
              className="min-h-[40px] px-3.5 sm:px-4 py-2 text-xs font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] rounded-xl shadow-[0_10px_22px_-8px_rgba(234,179,8,0.55)] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Browse Jobs
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-[1200px] w-full mx-auto print:p-0 print:max-w-none">
          {children}
        </main>
      </div>
    </div>
  );
};
