import { useEffect, useState, type FormEvent } from 'react';
import {
  Search,
  ArrowRight,
  Phone,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  MapPin,
  Clock,
  Sparkles,
  LogIn,
  QrCode,
  Wind,
  Droplets,
  Hammer,
  Zap,
  Trash2,
  HeartPulse,
  Bus,
  ParkingSquare,
  ScrollText,
  Landmark,
  Layers,
  MessageSquare,
  BarChart3,
  Mail,
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { CityMap } from './CityMap.tsx';
import { ComplaintModal, type CategoryOption, type QrPrefill } from './ComplaintModal.tsx';
import { PreferencesBar } from './PreferencesBar.tsx';
import { useI18n } from '../lib/i18n.tsx';
import { WARDS, statusColorClasses } from '../lib/roles.ts';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

export interface PublicOverviewData {
  stats: {
    totalDepartments: number;
    totalEmployees: number;
    registeredUsers: number;
    totalComplaints: number;
    pendingComplaints: number;
    resolvedComplaints: number;
    resolutionRate: number;
    activeSchemes: number;
    avgRating: number;
    activeProjects: number;
    operationalLights: number;
    totalLights: number;
  };
  departments: {
    id: number;
    code: string;
    name: string;
    category: string;
    headOfficer: string;
    contactEmail: string;
    contactPhone: string;
    officeAddress: string;
    slaHours: number;
    description: string;
    imageUrl: string | null;
  }[];
  categories: CategoryOption[];
  announcements: {
    id: number;
    title: string;
    category: string;
    severity: string;
    targetWard: string | null;
    body: string;
    publishedBy: string;
    isPinned: boolean;
    createdAt: string;
  }[];
  schemes: {
    id: number;
    schemeCode: string;
    title: string;
    category: string;
    eligibility: string;
    benefitSummary: string;
    requiredDocs: string;
    deadlineDate: string;
    status: string;
  }[];
  feedbacks: {
    id: number;
    citizenName: string;
    rating: number;
    category: string;
    comment: string;
    createdAt: string;
  }[];
}

interface TrackedResult {
  complaint: {
    trackingId: string;
    title: string;
    description: string;
    departmentName: string;
    categoryName: string;
    status: string;
    priority: string;
    ward: string;
    address: string;
    assignedOfficer: string | null;
    resolutionNotes: string | null;
    createdAt: string;
  };
  history: {
    id: number;
    fromStatus: string | null;
    toStatus: string;
    changedByName: string;
    changedByRole: string;
    note: string | null;
    createdAt: string;
  }[];
}

interface AnalyticsSnapshot {
  byStatus: Record<string, number>;
  byDepartment: Record<string, { total: number; resolved: number; critical: number }>;
  avgRating: number;
  totalFeedbacks: number;
}

interface PublicPortalProps {
  overview: PublicOverviewData;
  userEmail?: string | null;
  userName?: string | null;
  initialQrPrefill?: QrPrefill | null;
  onClearQrPrefill?: () => void;
  onSignIn: () => void;
  onOpenWorkspace: (initialModule?: string) => void;
  onOpenAiChat?: () => void;
  onRefresh: () => void;
}

const FAQ_KEYS = [
  { q: 'portalExtra.faqs.q1', a: 'portalExtra.faqs.a1' },
  { q: 'portalExtra.faqs.q2', a: 'portalExtra.faqs.a2' },
  { q: 'portalExtra.faqs.q3', a: 'portalExtra.faqs.a3' },
  { q: 'portalExtra.faqs.q4', a: 'portalExtra.faqs.a4' },
];

function AnimatedCount({ target }: { target: number }) {
  const { formatNumber } = useI18n();
  const [val, setVal] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const duration = 650;
    let raf = 0;
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(target * eased));
      if (progress < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return <>{formatNumber(val)}</>;
}

const SMART_SERVICES = [
  { id: 'water', icon: Droplets, color: 'text-[#06B6D4] bg-cyan-50 dark:bg-cyan-950/50' },
  { id: 'infrastructure', icon: Hammer, color: 'text-[#2563EB] bg-blue-50 dark:bg-blue-950/50' },
  { id: 'electricity', icon: Zap, color: 'text-[#F59E0B] bg-amber-50 dark:bg-amber-950/50' },
  { id: 'waste', icon: Trash2, color: 'text-[#10B981] bg-emerald-50 dark:bg-emerald-950/50' },
  { id: 'health', icon: HeartPulse, color: 'text-[#EF4444] bg-red-50 dark:bg-red-950/50' },
  { id: 'transit', icon: Bus, color: 'text-[#2563EB] bg-blue-50 dark:bg-blue-950/50' },
  { id: 'parking', icon: ParkingSquare, color: 'text-[#101C3A] dark:text-slate-200 bg-slate-100 dark:bg-slate-800' },
  { id: 'environment', icon: Wind, color: 'text-[#10B981] bg-emerald-50 dark:bg-emerald-950/50' },
  { id: 'schemes', icon: ScrollText, color: 'text-[#2563EB] bg-blue-50 dark:bg-blue-950/50' },
  { id: 'facilities', icon: Landmark, color: 'text-[#06B6D4] bg-cyan-50 dark:bg-cyan-950/50' },
  { id: 'qr_codes', icon: QrCode, color: 'text-[#101C3A] dark:text-slate-200 bg-slate-100 dark:bg-slate-800' },
  { id: 'digital_twin', icon: Layers, color: 'text-[#2563EB] bg-blue-50 dark:bg-blue-950/50' },
];

const HOW_IT_WORKS = [
  { step: '01', titleKey: 'portal.howStep1Title', descKey: 'portal.howStep1Desc' },
  { step: '02', titleKey: 'portal.howStep2Title', descKey: 'portal.howStep2Desc' },
  { step: '03', titleKey: 'portal.howStep3Title', descKey: 'portal.howStep3Desc' },
  { step: '04', titleKey: 'portal.howStep4Title', descKey: 'portal.howStep4Desc' },
];

export function PublicPortal({
  overview,
  userEmail,
  userName,
  initialQrPrefill = null,
  onClearQrPrefill,
  onSignIn,
  onOpenWorkspace,
  onOpenAiChat,
  onRefresh,
}: PublicPortalProps) {
  const {
    t,
    tModule,
    tDept,
    tDeptCategory,
    tCategory,
    tWard,
    tStatus,
    tPriority,
    tRole,
    formatNumber,
    formatDate,
  } = useI18n();
  const [serviceQuery, setServiceQuery] = useState('');
  const [complaintOpen, setComplaintOpen] = useState(false);

  const [analytics, setAnalytics] = useState<AnalyticsSnapshot | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);

  useEffect(() => {
    if (initialQrPrefill) setComplaintOpen(true);
  }, [initialQrPrefill]);

  useEffect(() => {
    let active = true;
    fetch('/api/analytics')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setAnalytics(data as AnalyticsSnapshot);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAnalyticsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const [trackInput, setTrackInput] = useState('SC360-2026-1001');
  const [trackResult, setTrackResult] = useState<TrackedResult | null>(null);
  const [trackError, setTrackError] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);

  const [selectedScheme, setSelectedScheme] = useState<PublicOverviewData['schemes'][number] | null>(null);
  const [appName, setAppName] = useState(userName ?? '');
  const [appEmail, setAppEmail] = useState(userEmail ?? '');
  const [appWard, setAppWard] = useState(WARDS[0]);
  const [appDocs, setAppDocs] = useState('');
  const [appSubmitting, setAppSubmitting] = useState(false);
  const [appMessage, setAppMessage] = useState('');

  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactWard, setContactWard] = useState(WARDS[0]);
  const [contactMessage, setContactMessage] = useState('');
  const [contactStatus, setContactStatus] = useState('');
  const [contactLoading, setContactLoading] = useState(false);

  const filteredDepartments = overview.departments.filter((d) => {
    if (!serviceQuery.trim()) return true;
    const q = serviceQuery.toLowerCase();
    return (
      d.name.toLowerCase().includes(q) ||
      d.category.toLowerCase().includes(q) ||
      d.description.toLowerCase().includes(q)
    );
  });

  const handleTrack = async (e: FormEvent) => {
    e.preventDefault();
    if (!trackInput.trim()) return;
    setTrackLoading(true);
    setTrackError('');
    setTrackResult(null);
    try {
      const res = await fetch(`/api/public/track/${encodeURIComponent(trackInput.trim())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('validation.trackingNotFound'));
      setTrackResult(data);
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setTrackLoading(false);
    }
  };

  const handleApplyScheme = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedScheme) return;
    setAppSubmitting(true);
    setAppMessage('');
    try {
      const res = await fetch(`/api/schemes/${selectedScheme.id}/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicantName: appName,
          applicantEmail: appEmail,
          ward: appWard,
          documentSummary: appDocs,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('common.error'));
      setAppMessage(`${t('portalExtra.schemeReceivedPrefix')} ${data.application.applicationCode}`);
      setAppDocs('');
      onRefresh();
    } catch (err) {
      setAppMessage(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setAppSubmitting(false);
    }
  };

  const handleContactSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setContactLoading(true);
    setContactStatus('');
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: contactName,
          email: contactEmail,
          subject: contactSubject,
          ward: contactWard,
          message: contactMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('common.error'));
      setContactStatus(t('portal.contactSuccess'));
      setContactName('');
      setContactEmail('');
      setContactSubject('');
      setContactMessage('');
    } catch (err) {
      setContactStatus(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setContactLoading(false);
    }
  };

  const deptEntries = analytics
    ? Object.entries(analytics.byDepartment)
        .filter(([, v]) => v.total > 0)
        .slice(0, 7)
    : [];
  const statusEntries = analytics ? Object.entries(analytics.byStatus) : [];

  return (
    <div className="min-h-screen bg-[#F5F7FB] dark:bg-[#070E1E] text-[#1E293B] dark:text-slate-100 transition-colors">
      {/* Clean 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0A1328]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-[#101C3A] dark:text-white font-display whitespace-nowrap shrink-0"
          >
            {t('brand.name')}
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#smart-services" className="hover:text-[#2563EB] dark:hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0">
              {t('nav.services')}
            </a>
            <a href="#performance" className="hover:text-[#2563EB] dark:hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0">
              {t('portalExtra.navPerformance')}
            </a>
            <a href="#track" className="hover:text-[#2563EB] dark:hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0">
              {t('nav.track')}
            </a>
            <a href="#city-map" className="hover:text-[#2563EB] dark:hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0">
              {t('nav.map')}
            </a>
            <button
              type="button"
              onClick={() => onOpenWorkspace('transparency')}
              className="hover:text-[#2563EB] dark:hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0"
            >
              {t('nav.openData')}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PreferencesBar compact />
            {userEmail ? (
              <button
                type="button"
                onClick={() => onOpenWorkspace('dashboard')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#101C3A] dark:bg-[#2563EB] rounded-xl hover:bg-[#16264B] dark:hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
              >
                {t('nav.workspace')}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-xl hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                {t('portalExtra.citizenLogin')}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="relative bg-[#101C3A] text-white overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0A1328] via-[#101C3A] to-[#16264B]">
          <img
            src="/src/assets/images/hero_smart_city_1798276746360.jpg"
            alt="Modern smart city skyline and civic corridor at twilight"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0A1328]/95 via-[#101C3A]/82 to-[#101C3A]/40" />
        </div>

        <div className="relative max-w-7xl mx-auto px-6 py-20 lg:py-28">
          <div className="max-w-2xl space-y-6">
            <p className="text-xs font-medium tracking-wide text-[#06B6D4]">
              {t('hero.kicker')}
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-bold leading-[1.08] tracking-tight font-display [text-wrap:balance]">
              {t('hero.title')}
            </h1>
            <p className="text-base text-slate-200 leading-relaxed max-w-xl">
              {t('hero.subtitle')}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => document.getElementById('smart-services')?.scrollIntoView({ behavior: 'smooth' })}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl transition-colors whitespace-nowrap shadow-lg shadow-blue-950/40"
              >
                {t('hero.ctaPrimary')}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={userEmail ? () => onOpenWorkspace('dashboard') : onSignIn}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl transition-colors whitespace-nowrap"
              >
                <LogIn className="w-4 h-4" />
                {userEmail ? t('portalExtra.openDashboard') : t('hero.ctaSecondary')}
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="flex flex-col sm:flex-row gap-2.5 max-w-xl pt-3"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={serviceQuery}
                  onChange={(e) => setServiceQuery(e.target.value)}
                  placeholder={t('portalExtra.searchPlaceholder')}
                  className="w-full pl-10 pr-4 py-2.5 text-sm text-[#1E293B] bg-white/95 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#06B6D4]"
                />
              </div>
              <button
                type="button"
                onClick={() => setComplaintOpen(true)}
                className="px-4 py-2.5 text-xs font-semibold bg-[#06B6D4] hover:bg-cyan-500 text-[#0A1328] rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                {t('nav.report')}
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-slate-300">
              <button
                type="button"
                onClick={() => onOpenWorkspace('command_center')}
                className="hover:text-cyan-300 transition-colors underline underline-offset-4 whitespace-nowrap"
              >
                {t('modules.command_center')}
              </button>
              <button
                type="button"
                onClick={() => onOpenWorkspace('qr_codes')}
                className="hover:text-cyan-300 transition-colors underline underline-offset-4 whitespace-nowrap"
              >
                {t('hero.ctaQr')}
              </button>
              <button
                type="button"
                onClick={() => onOpenWorkspace('digital_twin')}
                className="hover:text-cyan-300 transition-colors underline underline-offset-4 whitespace-nowrap"
              >
                {t('modules.digital_twin')}
              </button>
              <button
                type="button"
                onClick={() => onOpenWorkspace('engagement')}
                className="hover:text-cyan-300 transition-colors underline underline-offset-4 whitespace-nowrap"
              >
                {t('modules.engagement')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Animated Statistics Strip */}
      <section className="bg-white dark:bg-[#101C3A] border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 py-9 grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <p className="text-3xl lg:text-4xl font-bold font-mono tabular-nums text-[#101C3A] dark:text-white">
              <AnimatedCount target={overview.stats.totalComplaints} />
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              {t('portal.statsTotalComplaints')} · {formatNumber(overview.stats.pendingComplaints)} {t('portalExtra.statsActive')}
            </p>
          </div>
          <div>
            <p className="text-3xl lg:text-4xl font-bold font-mono tabular-nums text-[#10B981]">
              <AnimatedCount target={overview.stats.resolvedComplaints} />
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              {t('portal.statsResolved')} · {formatNumber(overview.stats.resolutionRate)}% {t('portalExtra.statsRate')}
            </p>
          </div>
          <div>
            <p className="text-3xl lg:text-4xl font-bold font-mono tabular-nums text-[#2563EB] dark:text-[#06B6D4]">
              <AnimatedCount target={overview.stats.totalDepartments} />
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              {t('portal.statsDepartments')} · {formatNumber(overview.stats.totalEmployees)} {t('portalExtra.statsStaff')}
            </p>
          </div>
          <div>
            <p className="text-3xl lg:text-4xl font-bold font-mono tabular-nums text-[#101C3A] dark:text-white">
              <AnimatedCount target={overview.stats.registeredUsers} />
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              {t('portalExtra.statsCitizenUsers')} · {formatNumber(overview.stats.avgRating)}/5 {t('portalExtra.statsSatisfaction')}
            </p>
          </div>
        </div>
      </section>

      {/* Smart City Services Icon Grid */}
      <section id="smart-services" className="max-w-7xl mx-auto px-6 py-16 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#2563EB] dark:text-[#06B6D4]">{t('portal.servicesKicker')}</p>
            <h2 className="text-2xl lg:text-3xl font-bold text-[#101C3A] dark:text-white font-display mt-1">
              {t('portal.servicesTitle')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
              {t('portal.servicesSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenWorkspace('service_center')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] dark:text-[#06B6D4] hover:underline whitespace-nowrap"
          >
            {t('portalExtra.openServiceCenter')}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SMART_SERVICES.map((svc) => {
            const Icon = svc.icon;
            return (
              <button
                key={svc.id}
                type="button"
                onClick={() => onOpenWorkspace(svc.id)}
                className="text-left bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sc-surface sc-card-hover flex flex-col gap-3"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${svc.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#101C3A] dark:text-white">{tModule(svc.id)}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{t(`portalExtra.services.${svc.id}`)}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* How It Works — 4 Steps */}
      <section className="bg-white dark:bg-[#0A1328] border-y border-slate-200/80 dark:border-slate-800 py-16">
        <div className="max-w-7xl mx-auto px-6 space-y-10">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#2563EB] dark:text-[#06B6D4]">{t('portal.howKicker')}</p>
            <h2 className="text-2xl lg:text-3xl font-bold text-[#101C3A] dark:text-white font-display mt-1">
              {t('portal.howTitle')}
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="bg-[#F5F7FB] dark:bg-[#101C3A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 space-y-3"
              >
                <p className="text-2xl font-bold font-mono tabular-nums text-[#2563EB] dark:text-[#06B6D4]">
                  {item.step}
                </p>
                <h3 className="text-base font-semibold text-[#101C3A] dark:text-white">{t(item.titleKey)}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{t(item.descKey)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* City Performance Charts */}
      <section id="performance" className="max-w-7xl mx-auto px-6 py-16 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#2563EB] dark:text-[#06B6D4]">{t('portal.perfKicker')}</p>
            <h2 className="text-2xl lg:text-3xl font-bold text-[#101C3A] dark:text-white font-display mt-1">
              {t('portal.perfTitle')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {t('portal.perfSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenWorkspace('analytics')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] dark:text-[#06B6D4] hover:underline whitespace-nowrap"
          >
            <BarChart3 className="w-4 h-4" />
            {t('portalExtra.fullReportsExports')}
          </button>
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 sc-surface">
            <h3 className="text-sm font-semibold text-[#101C3A] dark:text-white mb-4">
              {t('portal.perfDeptChart')}
            </h3>
            {analyticsLoading ? (
              <div className="h-64 rounded-xl sc-skeleton" />
            ) : deptEntries.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-12 text-center">{t('portalExtra.noDeptMetrics')}</p>
            ) : (
              <div className="h-64">
                <Bar
                  data={{
                    labels: deptEntries.map(([name]) => {
                      const localized = tDept(name);
                      return localized.length > 16 ? `${localized.slice(0, 15)}…` : localized;
                    }),
                    datasets: [
                      {
                        label: t('common.total'),
                        data: deptEntries.map(([, v]) => v.total),
                        backgroundColor: '#2563EB',
                        borderRadius: 6,
                      },
                      {
                        label: t('common.resolved'),
                        data: deptEntries.map(([, v]) => v.resolved),
                        backgroundColor: '#10B981',
                        borderRadius: 6,
                      },
                    ],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'top' } },
                    scales: { y: { beginAtZero: true } },
                  }}
                />
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 sc-surface">
            <h3 className="text-sm font-semibold text-[#101C3A] dark:text-white mb-4">
              {t('portal.perfStatusChart')}
            </h3>
            {analyticsLoading ? (
              <div className="h-64 rounded-xl sc-skeleton" />
            ) : statusEntries.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-12 text-center">{t('portalExtra.noWorkflowData')}</p>
            ) : (
              <div className="h-64 flex items-center justify-center">
                <Doughnut
                  data={{
                    labels: statusEntries.map(([s]) => tStatus(s)),
                    datasets: [
                      {
                        data: statusEntries.map(([, c]) => c),
                        backgroundColor: ['#F59E0B', '#2563EB', '#06B6D4', '#6366F1', '#10B981', '#8B5CF6', '#101C3A'],
                        borderWidth: 0,
                      },
                    ],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'right' } },
                  }}
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Quick Complaint Tracker */}
      <section id="track" className="bg-white dark:bg-[#0A1328] border-y border-slate-200/80 dark:border-slate-800 py-16">
        <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold text-[#2563EB] dark:text-[#06B6D4]">{t('portal.trackKicker')}</p>
            <h2 className="text-2xl lg:text-3xl font-bold text-[#101C3A] dark:text-white font-display">
              {t('portal.trackTitle')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {t('portal.trackSubtitle')}
            </p>
            <form onSubmit={handleTrack} className="flex gap-2">
              <input
                value={trackInput}
                onChange={(e) => setTrackInput(e.target.value)}
                placeholder={t('portal.trackPlaceholder')}
                className="flex-1 px-3.5 py-2.5 text-sm font-mono bg-[#F5F7FB] dark:bg-[#101C3A] text-[#1E293B] dark:text-white border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
              <button
                type="submit"
                disabled={trackLoading}
                className="px-4 py-2.5 text-sm font-semibold bg-[#101C3A] dark:bg-[#2563EB] text-white rounded-xl hover:bg-[#16264B] dark:hover:bg-[#1D4ED8] disabled:opacity-50 whitespace-nowrap"
              >
                {trackLoading ? t('portal.trackChecking') : t('portal.trackBtn')}
              </button>
            </form>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('portalExtra.sampleIds')}{' '}
              <button type="button" onClick={() => setTrackInput('SC360-2026-1001')} className="font-mono underline hover:text-[#2563EB] dark:hover:text-cyan-300">
                SC360-2026-1001
              </button>{' '}
              ·{' '}
              <button type="button" onClick={() => setTrackInput('SC360-2026-1004')} className="font-mono underline hover:text-[#2563EB] dark:hover:text-cyan-300">
                SC360-2026-1004
              </button>
            </p>
            {trackError && (
              <div className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl p-3">
                {trackError}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 bg-[#F5F7FB] dark:bg-[#101C3A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 sc-surface">
            {trackResult ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {trackResult.complaint.trackingId} · {tDept(trackResult.complaint.departmentName)} · {tWard(trackResult.complaint.ward)}
                    </p>
                    <h3 className="text-lg font-semibold text-[#101C3A] dark:text-white mt-1">{trackResult.complaint.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{trackResult.complaint.address}</p>
                  </div>
                  <div className="text-right">
                    <span className={`text-sm font-semibold ${statusColorClasses(trackResult.complaint.status)}`}>
                      {tStatus(trackResult.complaint.status)}
                    </span>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {t('common.priority')}: {tPriority(trackResult.complaint.priority)}
                    </p>
                  </div>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">{trackResult.complaint.description}</p>
                {trackResult.complaint.resolutionNotes && (
                  <div className="text-xs bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200 rounded-xl p-3">
                    <strong>{t('portalExtra.resolutionNote')}</strong> {trackResult.complaint.resolutionNotes}
                  </div>
                )}
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{t('portal.trackHistory')}</p>
                  {trackResult.history.map((h) => (
                    <div key={h.id} className="flex items-start justify-between gap-4 text-xs border-t border-slate-200/80 dark:border-slate-800 pt-2">
                      <div>
                        <span className="font-semibold text-[#101C3A] dark:text-white">{tStatus(h.toStatus)}</span>
                        <span className="text-slate-500 dark:text-slate-400"> · {h.changedByName} ({tRole(h.changedByRole)})</span>
                        {h.note && <p className="text-slate-600 dark:text-slate-400 mt-0.5">{h.note}</p>}
                      </div>
                      <span className="font-mono text-slate-400 shrink-0 tabular-nums">
                        {formatDate(h.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-10 text-center space-y-2">
                <Clock className="w-8 h-8 text-slate-400 dark:text-slate-600 mx-auto" />
                <p className="text-sm font-medium text-[#101C3A] dark:text-white">{t('portalExtra.liveLookupTitle')}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  {t('portalExtra.liveLookupDesc')}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Interactive City GIS Map Preview */}
      <section id="city-map" className="max-w-7xl mx-auto px-6 py-16 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#2563EB] dark:text-[#06B6D4]">{t('portal.mapKicker')}</p>
            <h2 className="text-2xl lg:text-3xl font-bold text-[#101C3A] dark:text-white font-display mt-1">
              {t('portal.mapTitle')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {t('portal.mapSubtitle')}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenWorkspace('city_map')}
              className="px-4 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101C3A] text-[#101C3A] dark:text-white rounded-xl hover:bg-slate-50 dark:hover:bg-[#16264B] whitespace-nowrap"
            >
              {t('portalExtra.fullMapConsole')}
            </button>
            <button
              type="button"
              onClick={() => setComplaintOpen(true)}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-xl hover:bg-[#1D4ED8] whitespace-nowrap"
            >
              {t('portalExtra.pinReportIssue')}
            </button>
          </div>
        </div>
        <div className="rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 sc-surface">
          <CityMap heightClass="h-[460px]" />
        </div>
      </section>

      {/* AI Smart City Assistant Promotional Section */}
      <section className="max-w-7xl mx-auto px-6 pb-16">
        <div className="rounded-2xl bg-gradient-to-br from-[#101C3A] via-[#132247] to-[#0E294B] text-white p-8 lg:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8 border border-white/10">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold text-[#06B6D4] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {t('portal.aiPromoKicker')}
            </p>
            <h2 className="text-2xl lg:text-3xl font-bold font-display">
              {t('portal.aiPromoTitle')}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {t('portal.aiPromoSubtitle')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => (onOpenAiChat ? onOpenAiChat() : onOpenWorkspace('ai_assistant'))}
              className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold bg-[#06B6D4] hover:bg-cyan-400 text-[#0A1328] rounded-xl transition-colors whitespace-nowrap"
            >
              <MessageSquare className="w-4 h-4" />
              {t('portal.aiPromoCta')}
            </button>
            <button
              type="button"
              onClick={() => onOpenWorkspace('ai_assistant')}
              className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl transition-colors whitespace-nowrap"
            >
              {t('portal.aiPromoWorkbench')}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Core City Operations Photographic Showcase */}
      <section className="bg-white dark:bg-[#0A1328] border-y border-slate-200/80 dark:border-slate-800 py-16">
        <div className="max-w-7xl mx-auto px-6 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl lg:text-3xl font-bold text-[#101C3A] dark:text-white font-display">{t('portal.opsKicker')}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{t('portal.opsTitle')}</p>
            </div>
            <button
              type="button"
              onClick={() => onOpenWorkspace('departments')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] dark:text-[#06B6D4] hover:underline whitespace-nowrap"
            >
              {t('portalExtra.viewDeptConsole')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                title: t('portalExtra.ops1Title'),
                meta: t('portalExtra.ops1Meta'),
                img: '/src/assets/images/civic_water_facility_1798276745782.jpg',
                desc: t('portalExtra.ops1Desc'),
                mod: 'water',
              },
              {
                title: t('portalExtra.ops2Title'),
                meta: t('portalExtra.ops2Meta'),
                img: '/src/assets/images/civic_transit_corridor_1798276747240.jpg',
                desc: t('portalExtra.ops2Desc'),
                mod: 'infrastructure',
              },
              {
                title: t('portalExtra.ops3Title'),
                meta: t('portalExtra.ops3Meta'),
                img: '/src/assets/images/civic_waste_recycling_1798276746192.jpg',
                desc: t('portalExtra.ops3Desc'),
                mod: 'waste',
              },
              {
                title: t('portalExtra.ops4Title'),
                meta: t('portalExtra.ops4Meta'),
                img: '/src/assets/images/civic_emergency_hub_1798276748393.jpg',
                desc: t('portalExtra.ops4Desc'),
                mod: 'emergency',
              },
            ].map((item) => (
              <button
                key={item.mod}
                type="button"
                onClick={() => onOpenWorkspace(item.mod)}
                className="text-left group border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden bg-[#F5F7FB] dark:bg-[#101C3A] sc-card-hover flex flex-col"
              >
                <div className="aspect-[4/3] w-full bg-gradient-to-br from-[#101C3A] to-[#1F3464] overflow-hidden">
                  <img
                    src={item.img}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{item.meta}</p>
                  <h3 className="text-base font-semibold text-[#101C3A] dark:text-white mt-1">{item.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">{item.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Department Directory */}
      <section id="services" className="max-w-7xl mx-auto px-6 py-16 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl lg:text-3xl font-bold text-[#101C3A] dark:text-white font-display">{t('portal.dirTitle')}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {t('portalExtra.dirCount', {
                shown: formatNumber(filteredDepartments.length),
                total: formatNumber(overview.departments.length),
              })}
            </p>
          </div>
          {serviceQuery && (
            <button
              type="button"
              onClick={() => setServiceQuery('')}
              className="text-xs font-medium text-[#2563EB] dark:text-[#06B6D4] hover:underline"
            >
              {t('common.clearFilters')}
            </button>
          )}
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredDepartments.map((d) => (
            <div
              key={d.id}
              className="bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4 sc-surface"
            >
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {d.code} · {tDeptCategory(d.category)} · {t('common.sla')} {formatNumber(d.slaHours)}h
                </p>
                <h3 className="text-lg font-semibold text-[#101C3A] dark:text-white mt-1">{tDept(d.name)}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">{d.description}</p>
              </div>
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <p className="font-medium text-[#101C3A] dark:text-white">{d.headOfficer}</p>
                <p className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{d.officeAddress}</span>
                </p>
                <p className="flex items-center gap-1.5 font-mono">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{d.contactPhone}</span>
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Announcements & Government Schemes */}
      <section id="announcements" className="bg-white dark:bg-[#0A1328] border-y border-slate-200/80 dark:border-slate-800 py-16">
        <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-5">
            <div>
              <h2 className="text-2xl font-bold text-[#101C3A] dark:text-white font-display">{t('portal.annSubAnnouncements')}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{t('portal.annTitle')}</p>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 bg-[#F5F7FB] dark:bg-[#101C3A] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
              {overview.announcements.map((a) => (
                <div key={a.id} className="p-4 space-y-1.5">
                  <p className={`text-xs font-semibold ${statusColorClasses(a.severity)}`}>
                    {tCategory(a.category)} · {a.targetWard ? tWard(a.targetWard) : t('portalExtra.allWards')} ·{' '}
                    {formatDate(a.createdAt)}
                  </p>
                  <h3 className="text-sm font-semibold text-[#101C3A] dark:text-white">{a.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{a.body}</p>
                </div>
              ))}
            </div>
          </div>

          <div id="schemes" className="lg:col-span-7 space-y-5">
            <div>
              <h2 className="text-2xl font-bold text-[#101C3A] dark:text-white font-display">{t('modules.schemes')}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{t('portal.annSubSchemes')}</p>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              {overview.schemes.map((s) => (
                <div
                  key={s.id}
                  className="bg-[#F5F7FB] dark:bg-[#101C3A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {s.schemeCode} · {tCategory(s.category)} · {t('portalExtra.due')} {s.deadlineDate}
                    </p>
                    <h3 className="text-base font-semibold text-[#101C3A] dark:text-white">{s.title}</h3>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{s.benefitSummary}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{t('portalExtra.eligibility')}: {s.eligibility}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedScheme(s);
                      setAppMessage('');
                    }}
                    className="w-full py-2 text-xs font-semibold text-[#2563EB] dark:text-cyan-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-xl border border-blue-200 dark:border-blue-800 transition-colors"
                  >
                    {t('portal.annApply')}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Emergency Contact Directory (Honest Non-Operational Notice) */}
      <section className="bg-[#101C3A] text-white py-12">
        <div className="max-w-7xl mx-auto px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300">
              <ShieldAlert className="w-4 h-4" />
              {t('portalExtra.emergencyBadge')}
            </p>
            <h2 className="text-2xl font-bold font-display">{t('portalExtra.emergencyTitle')}</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('portal.emergencyDisclaimerBody')}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 shrink-0">
            {[
              { label: t('portalExtra.fireRescue'), num: '101 / 911' },
              { label: t('portalExtra.ambulance'), num: '108 / 911' },
              { label: t('portalExtra.civicControl'), num: '1800-360' },
            ].map((item) => (
              <div key={item.num} className="bg-white/10 border border-white/15 rounded-xl px-4 py-3 text-center">
                <p className="text-[11px] text-slate-300">{item.label}</p>
                <p className="text-sm sm:text-base font-bold font-mono tabular-nums mt-0.5">{item.num}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Citizen Testimonials, FAQ & Contact Desk */}
      <section className="max-w-7xl mx-auto px-6 py-16 grid lg:grid-cols-12 gap-10">
        <div className="lg:col-span-6 space-y-8">
          <div className="space-y-4">
            <h2 className="text-2xl font-bold text-[#101C3A] dark:text-white font-display">{t('portalExtra.citizenFeedbackTitle')}</h2>
            <div className="space-y-3">
              {overview.feedbacks.slice(0, 3).map((f) => (
                <div
                  key={f.id}
                  className="bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-1.5 sc-surface"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[#101C3A] dark:text-white">{f.citizenName} · {tCategory(f.category)}</span>
                    <span className="font-mono text-[#F59E0B] font-semibold tabular-nums">{formatNumber(f.rating)}.0 / 5</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{f.comment}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-2xl font-bold text-[#101C3A] dark:text-white font-display">{t('portal.faqTitle')}</h2>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
              {FAQ_KEYS.map((faq, idx) => (
                <div key={faq.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-4 text-sm font-medium text-[#101C3A] dark:text-white"
                  >
                    <span>{t(faq.q)}</span>
                    {openFaq === idx ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>
                  {openFaq === idx && <p className="px-4 pb-4 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{t(faq.a)}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 space-y-4 sc-surface">
            <div>
              <h2 className="text-2xl font-bold text-[#101C3A] dark:text-white font-display">{t('portal.contactTitle')}</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{t('portalExtra.contactSubtitle')}</p>
            </div>
            <form onSubmit={handleContactSubmit} className="space-y-3.5">
              <div className="grid sm:grid-cols-2 gap-3.5">
                <input
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder={t('portal.contactName')}
                  className="px-3 py-2.5 text-sm border border-slate-300 dark:border-slate-700 bg-[#F5F7FB] dark:bg-[#0A1328] text-[#1E293B] dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
                <input
                  required
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder={t('portal.contactEmail')}
                  className="px-3 py-2.5 text-sm border border-slate-300 dark:border-slate-700 bg-[#F5F7FB] dark:bg-[#0A1328] text-[#1E293B] dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-3.5">
                <input
                  required
                  value={contactSubject}
                  onChange={(e) => setContactSubject(e.target.value)}
                  placeholder={t('portal.contactSubject')}
                  className="px-3 py-2.5 text-sm border border-slate-300 dark:border-slate-700 bg-[#F5F7FB] dark:bg-[#0A1328] text-[#1E293B] dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
                <select
                  value={contactWard}
                  onChange={(e) => setContactWard(e.target.value)}
                  className="px-3 py-2.5 text-sm border border-slate-300 dark:border-slate-700 bg-[#F5F7FB] dark:bg-[#0A1328] text-[#1E293B] dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  {WARDS.map((w) => (
                    <option key={w} value={w}>
                      {tWard(w)}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                required
                rows={4}
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder={t('portalExtra.contactMessagePlaceholder')}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 dark:border-slate-700 bg-[#F5F7FB] dark:bg-[#0A1328] text-[#1E293B] dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
              {contactStatus && (
                <div className="text-xs text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-xl p-2.5 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{contactStatus}</span>
                </div>
              )}
              <button
                type="submit"
                disabled={contactLoading}
                className="px-5 py-2.5 text-sm font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                {contactLoading ? t('portal.contactSending') : t('portal.contactSend')}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Professional 4-Column Footer */}
      <footer className="bg-[#0A1328] text-slate-300 border-t border-white/10 pt-14 pb-10">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-white/10">
            <div className="space-y-3">
              <p className="text-lg font-bold text-white font-display">{t('brand.name')}</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                {t('brand.tagline')}
              </p>
            </div>
            <div className="space-y-2.5 text-xs">
              <p className="font-semibold text-white">{t('portal.footerServices')}</p>
              <ul className="space-y-1.5 text-slate-400">
                <li><button type="button" onClick={() => setComplaintOpen(true)} className="hover:text-white">{t('complaints.submitComplaint')}</button></li>
                <li><a href="#track" className="hover:text-white">{t('portal.trackTitle')}</a></li>
                <li><a href="#schemes" className="hover:text-white">{t('modules.schemes')}</a></li>
                <li><button type="button" onClick={() => onOpenWorkspace('facilities')} className="hover:text-white">{t('modules.facilities')}</button></li>
              </ul>
            </div>
            <div className="space-y-2.5 text-xs">
              <p className="font-semibold text-white">{t('portalExtra.footerGovernance')}</p>
              <ul className="space-y-1.5 text-slate-400">
                <li><button type="button" onClick={() => onOpenWorkspace('command_center')} className="hover:text-white">{t('modules.command_center')}</button></li>
                <li><button type="button" onClick={() => onOpenWorkspace('transparency')} className="hover:text-white">{t('modules.transparency')}</button></li>
                <li><button type="button" onClick={() => onOpenWorkspace('ward_ranking')} className="hover:text-white">{t('modules.ward_ranking')}</button></li>
                <li><button type="button" onClick={() => onOpenWorkspace('digital_twin')} className="hover:text-white">{t('modules.digital_twin')}</button></li>
              </ul>
            </div>
            <div className="space-y-2.5 text-xs">
              <p className="font-semibold text-white">{t('portal.footerContact')}</p>
              <ul className="space-y-1.5 text-slate-400">
                <li className="inline-flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-[#06B6D4]" /> 1800-360-CIVIC</li>
                <li className="inline-flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-[#06B6D4]" /> support@smartcity360.gov</li>
                <li className="inline-flex items-center gap-2"><MapPin className="w-3.5 h-3.5 text-[#06B6D4]" /> {tWard('Ward 3 - Civic Plaza')}</li>
              </ul>
            </div>
          </div>
          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[11px] text-slate-500">
            <p>{t('brand.rights')}</p>
            <p>{t('portalExtra.footerTechNote')}</p>
          </div>
        </div>
      </footer>

      <ComplaintModal
        open={complaintOpen}
        onClose={() => {
          setComplaintOpen(false);
          onClearQrPrefill?.();
        }}
        categories={overview.categories}
        defaultName={userName ?? ''}
        defaultEmail={userEmail ?? ''}
        qrPrefill={initialQrPrefill}
        onCreated={(id) => {
          setTrackInput(id);
          onRefresh();
        }}
      />

      {selectedScheme && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#101C3A] border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="px-5 py-4 bg-[#101C3A] text-white flex items-center justify-between border-b border-white/10">
              <div>
                <p className="text-xs text-[#06B6D4] font-mono">{selectedScheme.schemeCode}</p>
                <h3 className="text-base font-semibold font-display">{selectedScheme.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedScheme(null)}
                className="text-xs text-slate-300 hover:text-white px-2 py-1"
              >
                {t('common.close')}
              </button>
            </div>
            <form onSubmit={handleApplyScheme} className="p-5 space-y-3.5">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {t('portalExtra.schemeRequiredDocs')} <strong>{selectedScheme.requiredDocs}</strong>
              </p>
              <input
                required
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                placeholder={t('portal.annFullName')}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-[#F5F7FB] dark:bg-[#0A1328] text-[#1E293B] dark:text-white rounded-xl"
              />
              <input
                required
                type="email"
                value={appEmail}
                onChange={(e) => setAppEmail(e.target.value)}
                placeholder={t('portal.contactEmail')}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-[#F5F7FB] dark:bg-[#0A1328] text-[#1E293B] dark:text-white rounded-xl"
              />
              <select
                value={appWard}
                onChange={(e) => setAppWard(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-[#F5F7FB] dark:bg-[#0A1328] text-[#1E293B] dark:text-white rounded-xl"
              >
                {WARDS.map((w) => (
                  <option key={w} value={w}>{tWard(w)}</option>
                ))}
              </select>
              <textarea
                required
                rows={3}
                value={appDocs}
                onChange={(e) => setAppDocs(e.target.value)}
                placeholder={t('portalExtra.schemeDocsPlaceholder')}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-[#F5F7FB] dark:bg-[#0A1328] text-[#1E293B] dark:text-white rounded-xl"
              />
              {appMessage && (
                <div className="text-xs p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200">
                  {appMessage}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedScheme(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={appSubmitting}
                  className="px-4 py-2 text-xs font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-[#1D4ED8] disabled:opacity-50"
                >
                  {appSubmitting ? t('portal.annSubmitting') : t('portal.annSubmitApp')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
