/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WarmAmbientBackdrop } from './components/GlassMotion';
import { JobsDirectoryView } from './components/JobsDirectoryView';
import { LanguageFluencyTestView } from './components/LanguageFluencyTestView';
import { PassportOnboardingGate } from './components/PassportOnboardingGate';
import { PaymentModal, type PaymentRequest } from './components/PaymentModal';
import { ProfileVaultView } from './components/ProfileVaultView';
import { SignInGate } from './components/SignInGate';
import { SubmissionsView } from './components/SubmissionsView';
import { ToastProvider, useToast } from './components/ToastProvider';
import { type NavSection, WorkspaceLayout } from './components/WorkspaceLayout';
import { JOBS_CATALOG } from './data/jobsCatalog';
import {
  DEMO_UID,
  createRegisteredDemoState,
  demoCompleteStep,
  demoDeleteApplication,
  demoPayPassportFee,
  demoPayStepFee,
  demoSaveFlight,
  demoSaveProfile,
  demoSimulateDocReview,
  demoSimulateStage,
  demoStartJob,
  demoUploadDocument,
  loadDemoState,
  resetDemoState,
  type DemoWorkspaceState,
} from './lib/demoService';
import type { ApplicantRegistrationDraft } from './lib/registration';
import { auth, signOutUser, testFirestoreConnection } from './lib/firebase';
import {
  ADMIN_EMAIL,
  completeStepAndAdvance,
  deleteApplicationAndLinkedRecords,
  ensureUserWorkspaceInitialized,
  mergeJobsCatalog,
  payPassportProcessingFee,
  payStepFeeAndUnlock,
  saveFlightItinerary,
  saveLanguageFluencyResult,
  saveUserProfile,
  simulateApplicationStageAdvance,
  simulateDocumentOfficerReview,
  submitOneClickApplication,
  subscribeApplications,
  subscribeDocuments,
  subscribeFees,
  subscribeFirestoreJobs,
  subscribeFlights,
  subscribeUserProfile,
  uploadVaultDocument,
} from './lib/firestoreService';
import type {
  ApplicationStage,
  DocumentStatus,
  FeeItem,
  FlightBooking,
  FlightStatus,
  JobApplication,
  JobListing,
  UserProfile,
  VaultDocument,
} from './types/portal';

function getInitialDemoFlag(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1';
}

function getInitialOnboardingFlag(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('onboarding') === '1';
}

function PortalShell() {
  const { notify } = useToast();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [workspaceReady, setWorkspaceReady] = useState(false);

  const [isDemoMode, setIsDemoMode] = useState<boolean>(getInitialDemoFlag);
  const [demoState, setDemoState] = useState<DemoWorkspaceState>(() =>
    getInitialOnboardingFlag() ? resetDemoState(true) : loadDemoState(),
  );

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [paymentRequest, setPaymentRequest] = useState<PaymentRequest | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [fees, setFees] = useState<FeeItem[]>([]);
  const [flights, setFlights] = useState<FlightBooking[]>([]);
  const [firestoreJobs, setFirestoreJobs] = useState<JobListing[]>([]);

  useEffect(() => {
    void testFirestoreConnection();
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        setIsDemoMode(false);
      } else {
        setWorkspaceReady(false);
        setProfile(null);
        setDocuments([]);
        setApplications([]);
        setFees([]);
        setFlights([]);
        setFirestoreJobs([]);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    const uid = user.uid;

    let unsubProfile: (() => void) | undefined;
    let unsubDocs: (() => void) | undefined;
    let unsubApps: (() => void) | undefined;
    let unsubFees: (() => void) | undefined;
    let unsubFlights: (() => void) | undefined;
    let unsubJobs: (() => void) | undefined;

    ensureUserWorkspaceInitialized(user).then(() => {
      if (!active) return;
      unsubProfile = subscribeUserProfile(uid, setProfile);
      unsubDocs = subscribeDocuments(uid, setDocuments);
      unsubApps = subscribeApplications(uid, setApplications);
      unsubFees = subscribeFees(uid, setFees);
      unsubFlights = subscribeFlights(uid, setFlights);
      unsubJobs = subscribeFirestoreJobs(setFirestoreJobs);
      setWorkspaceReady(true);
    });

    return () => {
      active = false;
      unsubProfile?.();
      unsubDocs?.();
      unsubApps?.();
      unsubFees?.();
      unsubFlights?.();
      unsubJobs?.();
    };
  }, [authReady, user]);

  const liveJobs = useMemo(
    () => mergeJobsCatalog(JOBS_CATALOG, firestoreJobs),
    [firestoreJobs],
  );

  const activeUid = user ? user.uid : DEMO_UID;
  const activeProfile = user ? profile : isDemoMode ? demoState.profile : null;
  const activeDocuments = user ? documents : isDemoMode ? demoState.documents : [];
  const activeApplications = user
    ? applications
    : isDemoMode
      ? demoState.applications
      : [];
  const activeFees = user ? fees : isDemoMode ? demoState.fees : [];
  const activeFlights = user ? flights : isDemoMode ? demoState.flights : [];

  const handleEnterDemo = () => {
    setDemoState(loadDemoState());
    setIsDemoMode(true);
    setActiveSection('dashboard');
    notify(
      'info',
      'Interactive Demo Active',
      'Explore job selection, KSh milestone payments, document vault, and stage tracking locally.',
    );
  };

  const handleRegisterDemo = (draft: ApplicantRegistrationDraft) => {
    const fresh = createRegisteredDemoState(draft, { onboardingCompleted: true });
    setDemoState(fresh);
    setSelectedAppId(null);
    setIsDemoMode(true);
    setActiveSection('dashboard');
    notify(
      'success',
      `Welcome, ${fresh.profile.fullName}`,
      'Your applicant registration details are active. Upload your National ID photos in Profile & Documents anytime.',
    );
  };

  const handleResetDemo = () => {
    const fresh = resetDemoState(false);
    setDemoState(fresh);
    setSelectedAppId(null);
    setActiveSection('dashboard');
    notify('info', 'Demo Workspace Reset', 'Restored Grace Wambui starter profile.');
  };

  const handleSignOut = async () => {
    if (user) {
      await signOutUser();
    }
    setIsDemoMode(false);
    setSelectedAppId(null);
    setActiveSection('dashboard');
  };

  if (!authReady && !isDemoMode) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 relative">
        <WarmAmbientBackdrop />
        <div className="glass-panel rounded-2xl px-8 py-7 text-center space-y-2.5 max-w-xs w-full">
          <div className="w-10 h-10 mx-auto rounded-xl bg-[#231610] text-[#FACC15] flex items-center justify-center font-display font-bold text-lg shadow-lg">
            D
          </div>
          <p className="font-display text-lg font-bold text-[#1F130D]">DiasporaPath</p>
          <p className="text-xs text-[#574134]">Verifying secure session...</p>
        </div>
      </div>
    );
  }

  if (!user && !isDemoMode) {
    return (
      <>
        <WarmAmbientBackdrop />
        <SignInGate
          onEnterDemo={handleEnterDemo}
          onRegisterDemo={handleRegisterDemo}
        />
      </>
    );
  }

  if (user && (!workspaceReady || !activeProfile)) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 relative">
        <WarmAmbientBackdrop />
        <div className="glass-panel rounded-2xl px-8 py-7 text-center space-y-2.5 max-w-xs w-full">
          <div className="w-10 h-10 mx-auto rounded-xl bg-[#231610] text-[#FACC15] flex items-center justify-center font-display font-bold text-lg shadow-lg">
            D
          </div>
          <p className="font-display text-lg font-bold text-[#1F130D]">DiasporaPath</p>
          <p className="text-xs text-[#574134]">Loading your relocation workspace...</p>
        </div>
      </div>
    );
  }

  if (!activeProfile) {
    return null;
  }

  if (!activeProfile.onboardingCompleted) {
    return (
      <>
        <WarmAmbientBackdrop />
        <PassportOnboardingGate
          uid={activeUid}
          profile={activeProfile}
          onSignOut={() => void handleSignOut()}
          onRequestPayment={setPaymentRequest}
          onCompleteWithPassport={async (updates, idDoc, passportDoc) => {
            if (isDemoMode && !user) {
              setDemoState((prev) => {
                let next = demoSaveProfile(prev, updates);
                next = demoUploadDocument(next, 'doc_national_id', idDoc);
                if (passportDoc) {
                  next = demoUploadDocument(next, 'doc_passport', passportDoc);
                }
                return next;
              });
              return;
            }
            await saveUserProfile(activeUid, updates);
            await uploadVaultDocument(activeUid, 'doc_national_id', idDoc);
            if (passportDoc) {
              await uploadVaultDocument(activeUid, 'doc_passport', passportDoc);
            }
          }}
          onCompleteWithoutPassportAndPay={async (updates, refCode, idDoc) => {
            if (isDemoMode && !user) {
              setDemoState((prev) => {
                const withId = demoUploadDocument(prev, 'doc_national_id', idDoc);
                return demoPayPassportFee(withId, refCode, updates);
              });
              return;
            }
            await uploadVaultDocument(activeUid, 'doc_national_id', idDoc);
            await payPassportProcessingFee(activeUid, refCode, updates);
          }}
          onCompleteWithoutPassportPayLater={async (updates, idDoc) => {
            if (isDemoMode && !user) {
              setDemoState((prev) => {
                const withId = demoUploadDocument(prev, 'doc_national_id', idDoc);
                return demoSaveProfile(withId, updates);
              });
              return;
            }
            await uploadVaultDocument(activeUid, 'doc_national_id', idDoc);
            await saveUserProfile(activeUid, updates);
          }}
        />
        <PaymentModal
          request={paymentRequest}
          defaultPhone={activeProfile.phone}
          onClose={() => setPaymentRequest(null)}
        />
      </>
    );
  }

  const verifiedOrUploadedCount = activeDocuments.filter(
    (d) =>
      d.status === 'Verified' ||
      d.status === 'Uploaded' ||
      d.status === 'Under Review',
  ).length;

  const handleSelectAndStartJob = async (job: JobListing) => {
    if (isDemoMode && !user) {
      const { nextState, appId } = demoStartJob(demoState, job);
      setDemoState(nextState);
      setSelectedAppId(appId);
      setActiveSection('dashboard');
      return;
    }
    const newAppId = await submitOneClickApplication(
      activeUid,
      job,
      activeProfile.fullName || user?.displayName || 'Applicant',
    );
    setSelectedAppId(newAppId);
    setActiveSection('dashboard');
  };

  const handlePayStepFee = async (
    app: JobApplication,
    fee: FeeItem,
    paymentRef: string,
  ) => {
    if (isDemoMode && !user) {
      setDemoState((prev) => demoPayStepFee(prev, app, fee, paymentRef));
      return;
    }
    await payStepFeeAndUnlock(activeUid, app, fee, paymentRef);
  };

  const handlePayPassportFee = async (paymentRef?: string) => {
    if (isDemoMode && !user) {
      setDemoState((prev) => demoPayPassportFee(prev, paymentRef));
      return;
    }
    await payPassportProcessingFee(activeUid, paymentRef);
  };

  const handleCompleteStep = async (
    app: JobApplication,
    stepNumber: number,
    note: string,
  ) => {
    if (isDemoMode && !user) {
      setDemoState((prev) => demoCompleteStep(prev, app, stepNumber, note));
      return;
    }
    await completeStepAndAdvance(activeUid, app, stepNumber, note);
  };

  const handleSimulateStage = async (
    app: JobApplication,
    stage: ApplicationStage,
    note: string,
  ) => {
    if (isDemoMode && !user) {
      setDemoState((prev) => demoSimulateStage(prev, app, stage, note));
      return;
    }
    await simulateApplicationStageAdvance(activeUid, app, stage, note);
  };

  const handleSimulateDocReview = async (
    docId: string,
    status: DocumentStatus,
    note: string,
  ) => {
    if (isDemoMode && !user) {
      setDemoState((prev) => demoSimulateDocReview(prev, docId, status, note));
      return;
    }
    await simulateDocumentOfficerReview(activeUid, docId, status, note);
  };

  const handleDeleteApplication = async (appId: string) => {
    if (isDemoMode && !user) {
      setDemoState((prev) => demoDeleteApplication(prev, appId));
      if (selectedAppId === appId) {
        setSelectedAppId(null);
      }
      return;
    }
    await deleteApplicationAndLinkedRecords(activeUid, appId, activeFees, activeFlights);
    if (selectedAppId === appId) {
      setSelectedAppId(null);
    }
  };

  const handleSaveFlight = async (
    flightId: string,
    payload: {
      airline: string;
      flightNumber: string;
      originAirport: string;
      destinationAirport: string;
      departureDate: string;
      arrivalDate: string;
      bookingRef: string;
      status: FlightStatus;
      baggageAllowance: string;
      transitCity: string;
      terminalNotes: string;
    },
  ) => {
    if (isDemoMode && !user) {
      setDemoState((prev) => demoSaveFlight(prev, flightId, payload));
      return;
    }
    await saveFlightItinerary(activeUid, flightId, payload);
  };

  const handleSaveProfile = async (updates: Partial<UserProfile>) => {
    const safeUpdates: Partial<UserProfile> = { ...updates };
    if (activeProfile.passportFeeStatus === 'Paid') {
      safeUpdates.passportFeeStatus = 'Paid';
    }
    if (isDemoMode && !user) {
      setDemoState((prev) => demoSaveProfile(prev, safeUpdates));
      return;
    }
    await saveUserProfile(activeUid, safeUpdates);
  };

  const handleUploadDocument = async (
    docId: string,
    payload: {
      title: string;
      referenceNumber: string;
      issueDate: string;
      expiryDate: string;
      fileName: string;
      fileSizeLabel: string;
      backFileName?: string;
      backFileSizeLabel?: string;
      imageDimensions?: string;
      imageFingerprint?: string;
      status?: DocumentStatus;
    },
  ) => {
    if (isDemoMode && !user) {
      setDemoState((prev) => demoUploadDocument(prev, docId, payload));
      return;
    }
    await uploadVaultDocument(activeUid, docId, payload);
  };

  const handleSaveFluencyResult = async (payload: {
    fluencyLanguage: string;
    fluencyScore: number;
    fluencyLevel: string;
    voiceAudioDurationSec: number;
    voiceAudioSizeLabel: string;
    voiceStatementSummary: string;
    voiceRecordedAt: string;
    voiceReviewStatus: 'Submitted' | 'Approved' | 'Retake Requested';
  }) => {
    if (isDemoMode && !user) {
      setDemoState((prev) => demoSaveProfile(prev, payload));
      return;
    }
    await saveLanguageFluencyResult(activeUid, payload);
  };

  const isAdmin =
    Boolean(user) &&
    (user?.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase();

  return (
    <>
      <WarmAmbientBackdrop />
      <WorkspaceLayout
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        profile={activeProfile}
        isAdmin={isAdmin}
        isDemoMode={isDemoMode && !user}
        jobsCount={liveJobs.length}
        voiceCompleted={Boolean(activeProfile?.voiceRecordedAt)}
        activeApplicationsCount={activeApplications.length}
        verifiedDocsCount={verifiedOrUploadedCount}
        totalDocsCount={activeDocuments.length || 8}
        onSignOut={() => void handleSignOut()}
        onResetDemo={handleResetDemo}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeSection === 'dashboard' && (
              <DashboardView
                uid={activeUid}
                liveJobs={liveJobs}
                profile={activeProfile}
                documents={activeDocuments}
                applications={activeApplications}
                fees={activeFees}
                flights={activeFlights}
                selectedAppId={selectedAppId}
                onSelectAppId={setSelectedAppId}
                onRequestPayment={setPaymentRequest}
                onStartJob={handleSelectAndStartJob}
                onPayStepFee={handlePayStepFee}
                onPayPassportFee={handlePayPassportFee}
                onSaveProfileAndCompleteStep1={handleSaveProfile}
                onUploadDoc={handleUploadDocument}
                onCompleteStep={handleCompleteStep}
                onSaveFlightAndCompleteStep5={handleSaveFlight}
                onNavigate={setActiveSection}
              />
            )}

            {activeSection === 'jobs' && (
              <JobsDirectoryView
                liveJobs={liveJobs}
                profile={activeProfile}
                documents={activeDocuments}
                applications={activeApplications}
                onSelectAndStartJob={handleSelectAndStartJob}
                onNavigate={setActiveSection}
              />
            )}

            {activeSection === 'submissions' && (
              <SubmissionsView
                uid={activeUid}
                profile={activeProfile}
                applications={activeApplications}
                documents={activeDocuments}
                fees={activeFees}
                selectedAppId={selectedAppId}
                onSelectAppId={(id) => {
                  setSelectedAppId(id);
                }}
                onSimulateStage={handleSimulateStage}
                onSimulateDocReview={handleSimulateDocReview}
                onDeleteApplication={handleDeleteApplication}
                onNavigate={setActiveSection}
              />
            )}

            {activeSection === 'profile_vault' && (
              <ProfileVaultView
                uid={activeUid}
                profile={activeProfile}
                documents={activeDocuments}
                onRequestPayment={setPaymentRequest}
                onSaveProfile={handleSaveProfile}
                onPayPassportFee={handlePayPassportFee}
                onUploadDocument={handleUploadDocument}
              />
            )}

            {activeSection === 'language_test' && (
              <LanguageFluencyTestView
                uid={activeUid}
                profile={activeProfile}
                onSaveFluencyResult={handleSaveFluencyResult}
              />
            )}

            {activeSection === 'admin' && isAdmin && (
              <AdminDashboardView liveJobs={liveJobs} />
            )}
          </motion.div>
        </AnimatePresence>
      </WorkspaceLayout>

      <PaymentModal
        request={paymentRequest}
        defaultPhone={activeProfile.phone}
        onClose={() => setPaymentRequest(null)}
      />
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <ToastProvider>
          <PortalShell />
        </ToastProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}
