import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import { PreferencesProvider, usePreferences } from './lib/preferences.tsx';
import { useI18n } from './lib/i18n.tsx';
import type { UserRole } from './lib/roles.ts';
import type { QrPrefill } from './components/ComplaintModal.tsx';
import { PublicPortal, type PublicOverviewData } from './components/PublicPortal.tsx';
import { GovernanceWorkspace } from './components/GovernanceWorkspace.tsx';
import { FloatingAiAssistant } from './components/FloatingAiAssistant.tsx';

function SmartCity360Shell() {
  const { syncLanguageForUser } = usePreferences();
  const { t, tRole } = useI18n();
  const [view, setView] = useState<'public' | 'workspace'>('public');
  const [initialModule, setInitialModule] = useState<string>('dashboard');
  const [overview, setOverview] = useState<PublicOverviewData | null>(null);
  const [overviewError, setOverviewError] = useState('');
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [activeRole, setActiveRole] = useState<UserRole>('super_admin');
  const [quotaBanner, setQuotaBanner] = useState(false);
  const [initialQrPrefill, setInitialQrPrefill] = useState<QrPrefill | null>(null);
  const [aiChatSignal, setAiChatSignal] = useState(0);
  const [toast, setToast] = useState<{ message: string; isError?: boolean } | null>(null);

  const notify = (message: string, isError = false) => {
    setToast({ message, isError });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  const loadOverview = () => {
    fetch('/api/public/overview')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load municipal platform data.');
        return res.json();
      })
      .then((data) => {
        setOverview(data);
        setOverviewError('');
      })
      .catch((err) => {
        setOverviewError(err instanceof Error ? err.message : 'Unable to reach SmartCity360 backend.');
      });
  };

  useEffect(() => {
    loadOverview();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qrCode = params.get('qr');
    if (!qrCode) return;
    fetch(`/api/qr-checkpoints/${encodeURIComponent(qrCode)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.checkpoint) {
          setInitialQrPrefill({
            code: data.checkpoint.code,
            label: data.checkpoint.label,
            ward: data.checkpoint.ward,
            address: data.checkpoint.address,
            categoryHint: data.checkpoint.categoryHint,
            lat: data.checkpoint.lat,
            lng: data.checkpoint.lng,
          });
          notify(`${t('toasts.qrLoaded')} ${data.checkpoint.code}.`);
        }
      })
      .catch(() => {
        // Ignore invalid QR param silently
      });
  }, []);

  useEffect(() => {
    const onQuota = () => setQuotaBanner(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFirebaseUser(u);
      syncLanguageForUser(u?.uid ?? null);
      if (u) {
        try {
          const res = await authFetch('/api/auth/me');
          if (res.ok) {
            const data = await res.json();
            if (data.user?.role) {
              setActiveRole(data.user.role as UserRole);
            }
          }
        } catch {
          // Keep current role preview if profile sync fails temporarily
        }
      }
    });
    return () => unsub();
  }, []);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      notify(t('toasts.signedIn'));
    } catch (err) {
      notify(err instanceof Error ? err.message : t('common.error'), true);
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setFirebaseUser(null);
    syncLanguageForUser(null);
    setView('public');
    notify(t('toasts.signedOut'));
  };

  const handleChangeRole = async (role: UserRole) => {
    setActiveRole(role);
    if (firebaseUser) {
      try {
        const res = await authFetch('/api/auth/switch-role', {
          method: 'POST',
          body: JSON.stringify({ role }),
        });
        if (res.ok) {
          notify(`${t('toasts.roleSwitched')} ${tRole(role)}.`);
        }
      } catch {
        notify(`${t('toasts.rolePreview')} ${tRole(role)}.`, true);
      }
    } else {
      notify(`${t('toasts.rolePreview')} ${tRole(role)}.`);
    }
  };

  const openWorkspace = (mod = 'dashboard') => {
    setInitialModule(mod);
    setView('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] dark:bg-[#070E1E] text-[#1E293B] dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#101C3A] focus:text-white focus:text-xs focus:font-semibold focus:shadow-lg"
      >
        {t('nav.skipToContent')}
      </a>

      {quotaBanner && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {toast && (
        <div
          role={toast.isError ? 'alert' : 'status'}
          aria-live={toast.isError ? 'assertive' : 'polite'}
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium shadow-lg border ${
            toast.isError
              ? 'bg-red-50 text-red-900 border-red-200'
              : 'bg-[#0B192C] text-white border-white/10'
          }`}
        >
          {toast.isError ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />}
          <span>{toast.message}</span>
        </div>
      )}

      {overviewError ? (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="bg-white dark:bg-[#101C3A] border border-red-200 dark:border-red-900 rounded-2xl p-8 max-w-md text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-red-700 mx-auto" />
            <h1 className="text-lg font-bold text-[#101C3A] dark:text-white font-display">{t('toasts.unableToLoad')}</h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">{overviewError || t('toasts.overviewError')}</p>
            <button
              type="button"
              onClick={loadOverview}
              className="px-4 py-2 text-xs font-semibold bg-[#2563EB] text-white rounded-xl"
            >
              {t('common.retry')}
            </button>
          </div>
        </div>
      ) : !overview ? (
        <div className="min-h-screen flex items-center justify-center bg-[#101C3A] text-white">
          <div className="text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#06B6D4] flex items-center justify-center font-display font-bold text-base mx-auto shadow-lg">
              S3
            </div>
            <p className="text-xl font-bold font-display tracking-tight">{t('brand.name')}</p>
            <p className="text-xs text-slate-300">{t('toasts.loadingPlatform')}</p>
          </div>
        </div>
      ) : view === 'public' ? (
        <PublicPortal
          overview={overview}
          userEmail={firebaseUser?.email}
          userName={firebaseUser?.displayName}
          initialQrPrefill={initialQrPrefill}
          onClearQrPrefill={() => setInitialQrPrefill(null)}
          onSignIn={handleSignIn}
          onOpenWorkspace={openWorkspace}
          onOpenAiChat={() => setAiChatSignal((n) => n + 1)}
          onRefresh={loadOverview}
        />
      ) : (
        <GovernanceWorkspace
          overview={overview}
          initialModule={initialModule}
          activeRole={activeRole}
          isAuthenticated={Boolean(firebaseUser)}
          userEmail={firebaseUser?.email}
          userName={firebaseUser?.displayName}
          onChangeRole={handleChangeRole}
          onBackHome={() => setView('public')}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onRefreshOverview={loadOverview}
          notify={notify}
        />
      )}

      {overview && (
        <FloatingAiAssistant
          openExternalSignal={aiChatSignal}
          onOpenFullAssistant={() => openWorkspace('ai_assistant')}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <PreferencesProvider>
      <SmartCity360Shell />
    </PreferencesProvider>
  );
}

