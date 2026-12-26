import { useEffect, useState, type FormEvent } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  Building2,
  Users,
  Trash2,
  Droplets,
  Hammer,
  Zap,
  HeartPulse,
  Car,
  ShieldAlert,
  Wrench,
  ScrollText,
  Megaphone,
  Sparkles,
  Map as MapIcon,
  Landmark,
  BarChart3,
  MessageSquare,
  ShieldCheck,
  Menu,
  X,
  Bell,
  LogOut,
  ArrowLeft,
  Download,
  FileSpreadsheet,
  Search,
  Plus,
  Activity,
  ParkingSquare,
  Wind,
  FileBadge2,
  MapPin,
  QrCode,
  FolderLock,
  Database,
  BarChart2,
  Upload,
  Vote,
  Globe2,
  Trophy,
  Clock,
  Layers,
  Bus,
  Flame,
  ServerCog,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Table2,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Star,
  Calendar,
  UserCircle2,
  LogIn,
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
import {
  COMPLAINT_STATUSES,
  ROLE_ALLOWED_MODULES,
  USER_ROLES,
  type ModuleId,
  type UserRole,
} from '../lib/roles.ts';
import { usePreferences } from '../lib/preferences.tsx';
import { useI18n } from '../lib/i18n.tsx';
import { authFetch } from '../lib/firebase.ts';
import { exportToExcelReport, exportToPdfReport } from '../lib/exportUtils.ts';
import { CityMap } from './CityMap.tsx';
import { AiAssistantPanel } from './AiAssistantPanel.tsx';
import { AnalyticsView } from './AnalyticsView.tsx';
import { CommandCenterView } from './CommandCenterView.tsx';
import { PreferencesBar } from './PreferencesBar.tsx';
import { ComplaintModal, type CategoryOption, type QrPrefill } from './ComplaintModal.tsx';
import { CitizenEngagementModule } from './CitizenEngagementModule.tsx';
import {
  DocumentVaultModule,
  EnvironmentModule,
  FacilitiesModule,
  ParkingModule,
  QrCodesModule,
  ServiceCenterModule,
  TransparencyModule,
  WardAnalyticsModule,
} from './SmartCityModulesV2.tsx';
import {
  AdminModule,
  AnnouncementsModule,
  CitizenProfileModule,
  ElectricityModule,
  EmergencyModule,
  FeedbackModule,
  FieldWorkersModule,
  FinanceModule,
  HealthModule,
  InfrastructureModule,
  SchemesModule,
  TrafficModule,
  WasteModule,
  WaterModule,
} from './OperationsModules.tsx';
import {
  EnterpriseSystemModule,
  MultiCityModule,
  SlaEngineModule,
  WardRankingModule,
} from './EnterpriseGovernanceModules.tsx';
import {
  DigitalTwinModule,
  DisasterManagementModule,
  PublicTransportModule,
} from './EnterpriseSpatialModules.tsx';
import type { PublicOverviewData } from './PublicPortal.tsx';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

interface WorkspaceProps {
  overview: PublicOverviewData;
  initialModule?: string;
  activeRole: UserRole;
  isAuthenticated: boolean;
  userEmail?: string | null;
  userName?: string | null;
  onChangeRole: (role: UserRole) => void;
  onBackHome: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onRefreshOverview: () => void;
  notify: (msg: string, isError?: boolean) => void;
}

const NAV_ITEMS: { id: ModuleId; label: string; group: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', group: 'Core', icon: LayoutDashboard },
  { id: 'command_center', label: 'Command Center', group: 'Core', icon: Activity },
  { id: 'complaints', label: 'Complaints', group: 'Core', icon: ClipboardList },
  { id: 'departments', label: 'Departments', group: 'Core', icon: Building2 },
  { id: 'citizens', label: 'Citizen Profile', group: 'Core', icon: Users },
  { id: 'waste', label: 'Waste Mgmt', group: 'Services', icon: Trash2 },
  { id: 'water', label: 'Water Supply', group: 'Services', icon: Droplets },
  { id: 'infrastructure', label: 'Infrastructure', group: 'Services', icon: Hammer },
  { id: 'electricity', label: 'Streetlights', group: 'Services', icon: Zap },
  { id: 'health', label: 'Public Health', group: 'Services', icon: HeartPulse },
  { id: 'traffic', label: 'Traffic & Signals', group: 'Services', icon: Car },
  { id: 'transit', label: 'Public Transport', group: 'Services', icon: Bus },
  { id: 'parking', label: 'Smart Parking', group: 'Services', icon: ParkingSquare },
  { id: 'environment', label: 'Environment & AQI', group: 'Services', icon: Wind },
  { id: 'emergency', label: 'Emergency Desk', group: 'Operations', icon: ShieldAlert },
  { id: 'disaster', label: 'Disaster Mgmt', group: 'Operations', icon: Flame },
  { id: 'field_workers', label: 'Field Workers', group: 'Operations', icon: Wrench },
  { id: 'sla_engine', label: 'Smart SLA Engine', group: 'Operations', icon: Clock },
  { id: 'service_center', label: 'Service Center', group: 'Civic', icon: FileBadge2 },
  { id: 'schemes', label: 'Gov Schemes', group: 'Civic', icon: ScrollText },
  { id: 'facilities', label: 'Facility Finder', group: 'Civic', icon: MapPin },
  { id: 'qr_codes', label: 'QR Checkpoints', group: 'Civic', icon: QrCode },
  { id: 'document_vault', label: 'Document Vault', group: 'Civic', icon: FolderLock },
  { id: 'announcements', label: 'Announcements', group: 'Civic', icon: Megaphone },
  { id: 'engagement', label: 'Citizen Engagement', group: 'Civic', icon: Vote },
  { id: 'ai_assistant', label: 'AI Assistant', group: 'Intelligence', icon: Sparkles },
  { id: 'city_map', label: 'City GIS Map', group: 'Intelligence', icon: MapIcon },
  { id: 'digital_twin', label: 'Digital Twin', group: 'Intelligence', icon: Layers },
  { id: 'ward_analytics', label: 'Ward Analytics', group: 'Intelligence', icon: BarChart2 },
  { id: 'ward_ranking', label: 'Ward Rankings', group: 'Intelligence', icon: Trophy },
  { id: 'multi_city', label: 'Multi-City Mgmt', group: 'Governance', icon: Globe2 },
  { id: 'finance', label: 'Budget & Finance', group: 'Governance', icon: Landmark },
  { id: 'analytics', label: 'Reports & Charts', group: 'Governance', icon: BarChart3 },
  { id: 'transparency', label: 'Open Data Portal', group: 'Governance', icon: Database },
  { id: 'feedback', label: 'Feedback & Rewards', group: 'Governance', icon: MessageSquare },
  { id: 'enterprise_ops', label: 'Security & DevOps', group: 'Governance', icon: ServerCog },
  { id: 'admin', label: 'Super Admin', group: 'Governance', icon: ShieldCheck },
];

export function GovernanceWorkspace({
  overview,
  initialModule,
  activeRole,
  isAuthenticated,
  userEmail,
  userName,
  onChangeRole,
  onBackHome,
  onSignIn,
  onSignOut,
  onRefreshOverview,
  notify,
}: WorkspaceProps) {
  const allowedModules = ROLE_ALLOWED_MODULES[activeRole];
  const resolvedInitial =
    initialModule && allowedModules.includes(initialModule as ModuleId)
      ? (initialModule as ModuleId)
      : 'dashboard';

  const { darkMode: isDark } = usePreferences();
  const {
    t,
    tModule,
    tRole,
    tRoleShort,
    tStatus,
    tPriority,
    tDept,
    tDeptCategory,
    tCategory,
    tWard,
    formatNumber,
  } = useI18n();

  const [activeModule, setActiveModule] = useState<ModuleId>(resolvedInitial);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);

  const [complaints, setComplaints] = useState<any[]>([]);
  const [cmpSearch, setCmpSearch] = useState('');
  const [cmpStatus, setCmpStatus] = useState('all');
  const [cmpPriority, setCmpPriority] = useState('all');
  const [cmpDept, setCmpDept] = useState(0);
  const [cmpDateFrom, setCmpDateFrom] = useState('');
  const [cmpDateTo, setCmpDateTo] = useState('');
  const [cmpViewMode, setCmpViewMode] = useState<'table' | 'cards'>('table');
  const [cmpPage, setCmpPage] = useState(1);
  const [cmpLoading, setCmpLoading] = useState(false);
  const [selectedCmp, setSelectedCmp] = useState<any | null>(null);
  const [selectedHistory, setSelectedHistory] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [complaintModalOpen, setComplaintModalOpen] = useState(false);
  const [qrPrefill, setQrPrefill] = useState<QrPrefill | null>(null);

  const [dashAnalytics, setDashAnalytics] = useState<{
    byStatus: Record<string, number>;
    byDepartment: Record<string, { total: number; resolved: number; critical: number }>;
    avgRating: number;
    totalFeedbacks: number;
  } | null>(null);
  const [dashRankings, setDashRankings] = useState<any[]>([]);
  const [dashAudit, setDashAudit] = useState<any[]>([]);
  const [dashActiveWorkers, setDashActiveWorkers] = useState<number | null>(null);

  const [deptFormOpen, setDeptFormOpen] = useState(false);
  const [deptForm, setDeptForm] = useState({
    code: '',
    name: '',
    category: 'Utilities',
    headOfficer: '',
    contactEmail: '',
    contactPhone: '',
    officeAddress: '',
    slaHours: 48,
    description: '',
  });
  const [deptList, setDeptList] = useState<any[]>(overview.departments);

  useEffect(() => {
    if (!allowedModules.includes(activeModule)) {
      setActiveModule('dashboard');
    }
  }, [activeRole, allowedModules, activeModule]);

  const loadComplaints = (overrideSearch?: string) => {
    setCmpLoading(true);
    const params = new URLSearchParams();
    if (cmpStatus !== 'all') params.set('status', cmpStatus);
    if (cmpDept > 0) params.set('departmentId', String(cmpDept));
    const searchVal = (overrideSearch !== undefined ? overrideSearch : cmpSearch).trim();
    if (searchVal) params.set('search', searchVal);
    fetch(`/api/complaints?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setComplaints(d.complaints ?? []);
        setCmpPage(1);
      })
      .finally(() => setCmpLoading(false));
  };

  const loadDepartmentsAndStaff = () => {
    fetch('/api/departments')
      .then((r) => r.json())
      .then((d) => {
        setDeptList(d.departments ?? overview.departments);
        setEmployees(d.employees ?? []);
      });
  };

  const loadNotifications = () => {
    fetch('/api/notifications')
      .then((r) => r.json())
      .then((d) => setNotifications(d.notifications ?? []));
  };

  const loadDashboardTelemetry = () => {
    fetch('/api/analytics')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setDashAnalytics(d))
      .catch(() => {});
    fetch('/api/ward-rankings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.rankings && setDashRankings(d.rankings))
      .catch(() => {});
    fetch('/api/command-center')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.recentAudit) setDashAudit(d.recentAudit);
        if (typeof d?.kpis?.fieldTasksActive === 'number') {
          setDashActiveWorkers(d.kpis.fieldTasksActive);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadComplaints();
  }, [cmpStatus, cmpDept]);

  useEffect(() => {
    loadDepartmentsAndStaff();
    loadNotifications();
    loadDashboardTelemetry();
  }, []);

  const openComplaintDetail = async (c: any) => {
    setSelectedCmp(c);
    const res = await fetch(`/api/complaints/${c.id}/history`);
    const data = await res.json();
    setSelectedHistory(data.history ?? []);
  };

  const updateComplaintStatus = async (c: any, newStatus: string, assignedWorkerId?: number | null) => {
    if (!isAuthenticated) {
      onSignIn();
      return;
    }
    const res = await authFetch(`/api/complaints/${c.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: newStatus,
        assignedWorkerId: assignedWorkerId !== undefined ? assignedWorkerId : c.assignedWorkerId,
        note: `${t('workspaceExtra.updatedVia')} ${tRole(activeRole)} ${t('workspaceExtra.console')}.`,
      }),
    });
    if (res.ok) {
      notify(t('workspaceExtra.updatedTo', { id: c.trackingId, status: tStatus(newStatus) }));
      loadComplaints();
      onRefreshOverview();
      openComplaintDetail({ ...c, status: newStatus, assignedWorkerId: assignedWorkerId ?? c.assignedWorkerId });
    } else {
      const d = await res.json();
      notify(d.error || t('workspaceExtra.updateFailed'), true);
    }
  };

  const escalateComplaint = async (c: any) => {
    if (!isAuthenticated) return onSignIn();
    const res = await authFetch(`/api/complaints/${c.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: c.status,
        escalated: !c.escalated,
        escalationReason: !c.escalated ? `${t('workspaceExtra.escalatedBy')} ${tRole(activeRole)}` : '',
      }),
    });
    if (res.ok) {
      notify(!c.escalated ? `${c.trackingId} — ${t('toasts.escalated')}` : t('toasts.escalationCleared'));
      loadComplaints();
      setSelectedCmp({ ...c, escalated: !c.escalated });
    }
  };

  const uploadComplaintPhoto = async (c: any, kind: 'before' | 'after', file: File | null) => {
    if (!file) return;
    if (!isAuthenticated) return onSignIn();
    if (file.size > 1_800_000) {
      notify(t('toasts.photoTooLarge'), true);
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result);
      const payload =
        kind === 'before'
          ? { status: c.status, beforePhotoDataUrl: dataUrl, note: t('workspaceExtra.beforePhotoSaved') }
          : { status: c.status, afterPhotoDataUrl: dataUrl, note: t('workspaceExtra.afterPhotoSaved') };
      const res = await authFetch(`/api/complaints/${c.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        notify(kind === 'before' ? t('workspaceExtra.beforePhotoSaved') : t('workspaceExtra.afterPhotoSaved'));
        loadComplaints();
        setSelectedCmp((prev: any) =>
          prev && prev.id === c.id
            ? {
                ...prev,
                beforePhotoDataUrl: kind === 'before' ? dataUrl : prev.beforePhotoDataUrl,
                afterPhotoDataUrl: kind === 'after' ? dataUrl : prev.afterPhotoDataUrl,
              }
            : prev,
        );
      } else {
        notify(t('toasts.photoError'), true);
      }
    };
    reader.readAsDataURL(file);
  };

  const createDepartment = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return onSignIn();
    const res = await authFetch('/api/departments', {
      method: 'POST',
      body: JSON.stringify({ ...deptForm, slaHours: Number(deptForm.slaHours) }),
    });
    if (res.ok) {
      notify(t('toasts.deptRegistered'));
      setDeptFormOpen(false);
      loadDepartmentsAndStaff();
      onRefreshOverview();
    } else {
      const d = await res.json();
      notify(d.error || t('workspaceExtra.deptRegisterFailed'), true);
    }
  };

  const markNotifRead = async (id: number) => {
    if (!isAuthenticated) return;
    await authFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const visibleNav = NAV_ITEMS.filter((item) => allowedModules.includes(item.id));
  const groups = Array.from(new Set(visibleNav.map((i) => i.group)));

  const commonOpsProps = {
    isAuthenticated,
    onRequireSignIn: onSignIn,
    departments: deptList,
    notify,
  };

  const statusTone = (status: string) => {
    const s = status?.toLowerCase() ?? '';
    if (s === 'resolved' || s === 'closed') return 'text-[#10B981] dark:text-emerald-400';
    if (s === 'in_progress' || s === 'assigned') return 'text-[#2563EB] dark:text-blue-400';
    if (s === 'rejected' || s === 'critical' || s === 'escalated') return 'text-[#EF4444] dark:text-red-400';
    if (s === 'high') return 'text-[#EF4444] dark:text-red-400';
    if (s === 'medium' || s === 'pending' || s === 'submitted' || s === 'verified' || s === 'feedback') {
      return 'text-[#F59E0B] dark:text-amber-400';
    }
    return 'text-slate-600 dark:text-slate-400';
  };

  const statusDotColor = (status: string) => {
    const s = status?.toLowerCase() ?? '';
    if (s === 'resolved' || s === 'closed') return 'bg-[#10B981]';
    if (s === 'in_progress' || s === 'assigned') return 'bg-[#2563EB]';
    if (s === 'rejected' || s === 'critical' || s === 'escalated') return 'bg-[#EF4444]';
    return 'bg-[#F59E0B]';
  };

  const filteredComplaints = complaints.filter((c) => {
    if (cmpPriority !== 'all' && c.priority !== cmpPriority) return false;
    if (cmpDateFrom || cmpDateTo) {
      const created = c.createdAt ? new Date(c.createdAt).getTime() : 0;
      if (!created) return true;
      if (cmpDateFrom && created < new Date(`${cmpDateFrom}T00:00:00`).getTime()) return false;
      if (cmpDateTo && created > new Date(`${cmpDateTo}T23:59:59`).getTime()) return false;
    }
    return true;
  });

  const PAGE_SIZE = 8;
  const totalPages = Math.max(1, Math.ceil(filteredComplaints.length / PAGE_SIZE));
  const currentPage = Math.min(cmpPage, totalPages);
  const paginatedComplaints = filteredComplaints.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const renderDashboardHome = () => {
    const escalatedCount = complaints.filter((c) => c.escalated).length;
    const criticalAlerts = complaints.filter((c) => c.priority === 'critical' || c.escalated);
    const pendingCount = complaints.filter(
      (c) => c.status === 'submitted' || c.status === 'verified' || c.status === 'pending' || c.status === 'assigned',
    ).length;
    const resolvedCount = complaints.filter((c) => c.status === 'closed' || c.status === 'resolved').length;
    const avgSlaHours =
      deptList.length > 0
        ? Math.round(deptList.reduce((acc, d) => acc + Number(d.slaHours || 48), 0) / deptList.length)
        : 36;
    const satisfaction = dashAnalytics?.avgRating ?? overview.stats.avgRating ?? 0;

    const deptNames = Object.keys(dashAnalytics?.byDepartment ?? {});
    const statusKeys = Object.keys(dashAnalytics?.byStatus ?? {});
    const chartTick = isDark ? '#94A3B8' : '#475569';
    const chartGrid = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.06)';

    const emergencyNotices = overview.announcements.filter(
      (a) => a.severity === 'critical' || a.severity === 'warning' || a.isPinned,
    );

    const kpiCards = [
      {
        label: t('dashboard.kpiTotal'),
        value: formatNumber(overview.stats.totalComplaints),
        hint: `${formatNumber(complaints.length - resolvedCount)} ${t('dashboard.hintOpenCases')}`,
        icon: ClipboardList,
        accent: 'text-[#2563EB] dark:text-blue-400',
        tint: 'bg-blue-50 dark:bg-blue-950/60',
      },
      {
        label: t('dashboard.kpiPending'),
        value: formatNumber(overview.stats.pendingComplaints ?? pendingCount),
        hint: `${formatNumber(escalatedCount)} ${t('dashboard.hintEscalated')}`,
        icon: Clock3,
        accent: 'text-[#F59E0B] dark:text-amber-400',
        tint: 'bg-amber-50 dark:bg-amber-950/50',
      },
      {
        label: t('dashboard.kpiResolved'),
        value: formatNumber(overview.stats.resolvedComplaints ?? resolvedCount),
        hint: `${formatNumber(overview.stats.resolutionRate)}% ${t('dashboard.hintCityRate')}`,
        icon: CheckCircle2,
        accent: 'text-[#10B981] dark:text-emerald-400',
        tint: 'bg-emerald-50 dark:bg-emerald-950/50',
      },
      {
        label: t('dashboard.kpiAvgSla'),
        value: `${formatNumber(avgSlaHours)}h`,
        hint: `${formatNumber(deptList.length)} ${t('dashboard.hintDepartments')}`,
        icon: Clock,
        accent: 'text-[#06B6D4] dark:text-cyan-400',
        tint: 'bg-cyan-50 dark:bg-cyan-950/50',
      },
      {
        label: t('dashboard.kpiFieldTasks'),
        value: formatNumber(dashActiveWorkers ?? employees.length),
        hint: `${formatNumber(employees.length)} ${t('dashboard.hintRoster')}`,
        icon: Wrench,
        accent: 'text-indigo-600 dark:text-indigo-400',
        tint: 'bg-indigo-50 dark:bg-indigo-950/50',
      },
      {
        label: t('dashboard.kpiSatisfaction'),
        value: satisfaction ? `${satisfaction.toFixed(1)}/5` : '—',
        hint: `${formatNumber(dashAnalytics?.totalFeedbacks ?? 0)} ${t('dashboard.hintRatings')}`,
        icon: Star,
        accent: 'text-[#10B981] dark:text-emerald-400',
        tint: 'bg-emerald-50 dark:bg-emerald-950/50',
      },
    ];

    return (
      <div className="space-y-6 sc-fade-in">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {tRole(activeRole)} · {t('dashboard.authorizedPrefix')} {formatNumber(allowedModules.length)} {t('common.of')} {formatNumber(NAV_ITEMS.length)} {t('dashboard.modulesWord')}
            </p>
            <h1 className="text-2xl font-bold text-[#101C3A] dark:text-white font-display mt-0.5 tracking-tight">
              {tRole(activeRole)} {t('dashboard.dashboardSuffix')}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setComplaintModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-blue-700 transition-colors shadow-sm whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              {t('dashboard.newComplaint')}
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('command_center')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#101C3A] dark:bg-slate-800 text-white rounded-xl hover:bg-[#192A52] dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <Activity className="w-3.5 h-3.5 text-[#06B6D4]" />
              {t('dashboard.commandCenter')}
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('ai_assistant')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-white dark:bg-[#101C3A] border border-slate-200 dark:border-white/10 text-[#1E293B] dark:text-slate-200 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#06B6D4]" />
              {t('dashboard.aiAssistant')}
            </button>
          </div>
        </div>

        {/* 6 KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          {kpiCards.map((k) => {
            const Icon = k.icon;
            return (
              <div
                key={k.label}
                className="bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-white/10 rounded-2xl p-4 sc-card-hover flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">{k.label}</p>
                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${k.tint}`}>
                    <Icon className={`w-3.5 h-3.5 ${k.accent}`} />
                  </span>
                </div>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#101C3A] dark:text-white mt-3">
                  {k.value}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">{k.hint}</p>
              </div>
            );
          })}
        </div>

        {/* Live Chart.js Analytics Row */}
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-white/10 rounded-2xl p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-[#101C3A] dark:text-white font-display">
                  {t('dashboard.deptPerformance')}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{t('dashboard.deptPerformanceSub')}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('analytics')}
                className="text-xs font-medium text-[#2563EB] dark:text-[#06B6D4] hover:underline whitespace-nowrap"
              >
                {t('dashboard.fullReports')}
              </button>
            </div>
            <div className="h-[240px]">
              {deptNames.length > 0 ? (
                <Bar
                  data={{
                    labels: deptNames.map((n) => tDept(n)),
                    datasets: [
                      {
                        label: t('common.total'),
                        data: deptNames.map((n) => dashAnalytics!.byDepartment[n].total),
                        backgroundColor: '#2563EB',
                        borderRadius: 6,
                      },
                      {
                        label: t('common.resolved'),
                        data: deptNames.map((n) => dashAnalytics!.byDepartment[n].resolved),
                        backgroundColor: '#10B981',
                        borderRadius: 6,
                      },
                    ],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: { position: 'top', labels: { color: chartTick, boxWidth: 10, font: { size: 11 } } },
                    },
                    scales: {
                      x: { ticks: { color: chartTick, font: { size: 10 } }, grid: { display: false } },
                      y: { beginAtZero: true, ticks: { color: chartTick, precision: 0, font: { size: 10 } }, grid: { color: chartGrid } },
                    },
                  }}
                />
              ) : (
                <div className="h-full sc-skeleton rounded-xl" />
              )}
            </div>
          </div>

          <div className="lg:col-span-4 bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-white/10 rounded-2xl p-5 flex flex-col">
            <h2 className="text-sm font-semibold text-[#101C3A] dark:text-white font-display">{t('dashboard.statusBreakdown')}</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">{t('dashboard.workflowDistribution')}</p>
            <div className="flex-1 min-h-[210px] flex items-center justify-center">
              {statusKeys.length > 0 ? (
                <Doughnut
                  data={{
                    labels: statusKeys.map((s) => tStatus(s)),
                    datasets: [
                      {
                        data: statusKeys.map((s) => dashAnalytics!.byStatus[s]),
                        backgroundColor: ['#F59E0B', '#06B6D4', '#2563EB', '#6366F1', '#10B981', '#EF4444', '#64748B'],
                        borderWidth: 0,
                      },
                    ],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '64%',
                    plugins: {
                      legend: {
                        position: 'bottom',
                        labels: { color: chartTick, boxWidth: 9, padding: 10, font: { size: 10 } },
                      },
                    },
                  }}
                />
              ) : (
                <div className="w-full h-44 sc-skeleton rounded-xl" />
              )}
            </div>
          </div>
        </div>

        {/* Recent Complaints + Emergency Alerts + Ward Rankings */}
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-white/10 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#101C3A] dark:text-white font-display">{t('dashboard.recentComplaints')}</h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{t('dashboard.clickRowHint')}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('complaints')}
                className="text-xs font-medium text-[#2563EB] dark:text-[#06B6D4] hover:underline"
              >
                {t('common.viewAll')}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-white/10 text-left text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-white/[0.03]">
                    <th className="py-2.5 px-5 font-medium">{t('workspaceExtra.id')}</th>
                    <th className="py-2.5 px-3 font-medium">{t('workspaceExtra.issue')}</th>
                    <th className="py-2.5 px-3 font-medium hidden sm:table-cell">{t('common.department')}</th>
                    <th className="py-2.5 px-5 font-medium text-right">{t('common.status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {complaints.slice(0, 6).map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => {
                        setActiveModule('complaints');
                        openComplaintDetail(c);
                      }}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors"
                    >
                      <td className="py-3 px-5 font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {c.trackingId}
                      </td>
                      <td className="py-3 px-3 max-w-[240px]">
                        <p className="font-medium text-[#1E293B] dark:text-white truncate">{c.title}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{tWard(c.ward)}</p>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300 hidden sm:table-cell truncate max-w-[140px]">
                        {tDept(c.departmentName)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <span className={`font-semibold ${statusTone(c.status)}`}>{tStatus(c.status)}</span>
                        <span className={`block text-[10px] ${statusTone(c.priority)}`}>{tPriority(c.priority)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            {/* Emergency Alerts */}
            <div className="bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-white/10 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#EF4444]" />
                  <h2 className="text-sm font-semibold text-[#101C3A] dark:text-white font-display">{t('dashboard.emergencyAlerts')}</h2>
                </div>
                <span className="text-[11px] font-mono font-semibold text-[#EF4444]">
                  {formatNumber(criticalAlerts.length)} {t('common.active')}
                </span>
              </div>
              <div className="space-y-2.5">
                {criticalAlerts.slice(0, 3).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setActiveModule('complaints');
                      openComplaintDetail(c);
                    }}
                    className="w-full text-left p-3 rounded-xl bg-red-50/70 dark:bg-red-950/30 border border-red-200/70 dark:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
                  >
                    <p className="text-[11px] font-mono text-[#EF4444] dark:text-red-400">
                      {c.trackingId} · {tWard(c.ward)}
                    </p>
                    <p className="text-xs font-semibold text-[#1E293B] dark:text-white truncate mt-0.5">{c.title}</p>
                  </button>
                ))}
                {criticalAlerts.length === 0 && emergencyNotices.slice(0, 2).map((a) => (
                  <div key={a.id} className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/40">
                    <p className="text-[11px] font-mono text-[#F59E0B]">{tCategory(a.category)}</p>
                    <p className="text-xs font-semibold text-[#1E293B] dark:text-white mt-0.5">{a.title}</p>
                  </div>
                ))}
                {criticalAlerts.length === 0 && emergencyNotices.length === 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-2">{t('dashboard.noEscalations')}</p>
                )}
              </div>
            </div>

            {/* Ward Performance Ranking */}
            <div className="bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-white/10 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#F59E0B]" />
                  <h2 className="text-sm font-semibold text-[#101C3A] dark:text-white font-display">{t('dashboard.wardRanking')}</h2>
                </div>
                {allowedModules.includes('ward_ranking') && (
                  <button
                    type="button"
                    onClick={() => setActiveModule('ward_ranking')}
                    className="text-[11px] font-medium text-[#2563EB] dark:text-[#06B6D4] hover:underline"
                  >
                    {t('dashboard.fullBoard')}
                  </button>
                )}
              </div>
              <div className="space-y-2.5">
                {dashRankings.slice(0, 4).map((r) => (
                  <div key={r.ward} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#1E293B] dark:text-slate-200">
                        <span className="font-mono text-slate-400 mr-1.5">#{formatNumber(r.rankPosition)}</span>
                        {tWard(r.ward)}
                      </span>
                      <span className="font-mono font-semibold text-[#101C3A] dark:text-white">
                        {Number(r.overallScore).toFixed(1)}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#06B6D4]"
                        style={{ width: `${Math.min(100, Number(r.overallScore))}%` }}
                      />
                    </div>
                  </div>
                ))}
                {dashRankings.length === 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t('dashboard.loadingRankings')}</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* City Activity Timeline + Quick Module Access */}
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#101C3A] dark:text-white font-display">{t('dashboard.activityTimeline')}</h2>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">{t('dashboard.latestAudit')}</span>
            </div>
            {dashAudit.length > 0 ? (
              <ol className="relative border-l border-slate-200 dark:border-white/10 ml-2 space-y-4">
                {dashAudit.slice(0, 5).map((ev) => (
                  <li key={ev.id} className="pl-5 relative">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-4 ring-white dark:ring-[#101C3A] absolute -left-[5.5px] top-1" />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#1E293B] dark:text-white">
                        {tStatus(ev.action)} · <span className="font-normal text-slate-500 dark:text-slate-400">{tModule(ev.module)}</span>
                      </p>
                      <span className="text-[10px] font-mono text-slate-400">
                        {ev.createdAt ? new Date(ev.createdAt).toLocaleString() : ''}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-1">
                      {ev.details || ev.entityRef} — {ev.actorEmail}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('dashboard.noAudit')}</p>
            )}
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-white/10 rounded-2xl p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-[#101C3A] dark:text-white font-display">{t('dashboard.quickAccess')}</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {t(`roles.${activeRole}.summary`)}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {visibleNav
                .filter((i) => i.id !== 'dashboard')
                .slice(0, 8)
                .map((i) => {
                  const Icon = i.icon;
                  return (
                    <button
                      key={i.id}
                      type="button"
                      onClick={() => setActiveModule(i.id)}
                      className="flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium text-[#1E293B] dark:text-slate-200 bg-[#F5F7FB] dark:bg-white/[0.04] hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-[#2563EB] dark:hover:text-[#06B6D4] rounded-xl border border-slate-200/70 dark:border-white/10 transition-colors text-left"
                    >
                      <Icon className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#06B6D4] shrink-0" />
                      <span className="truncate">{tModule(i.id)}</span>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderComplaintsModule = () => (
    <div className="space-y-5 sc-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#101C3A] dark:text-white font-display tracking-tight">
            {t('complaints.title')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t('complaints.workflowSteps')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#101C3A] p-0.5">
            <button
              type="button"
              onClick={() => setCmpViewMode('table')}
              aria-label={t('workspaceExtra.tableViewAria')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                cmpViewMode === 'table'
                  ? 'bg-[#101C3A] dark:bg-[#2563EB] text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              {t('complaints.tableView')}
            </button>
            <button
              type="button"
              onClick={() => setCmpViewMode('cards')}
              aria-label={t('workspaceExtra.cardsViewAria')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                cmpViewMode === 'cards'
                  ? 'bg-[#101C3A] dark:bg-[#2563EB] text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              {t('complaints.cardsView')}
            </button>
          </div>
          <button
            type="button"
            onClick={() =>
              exportToPdfReport({
                title: t('complaints.title'),
                subtitle: `${formatNumber(filteredComplaints.length)} ${t('complaints.complaintsWord')}`,
                columns: [
                  t('complaints.trackingId'),
                  t('common.title'),
                  t('common.department'),
                  t('common.ward'),
                  t('common.priority'),
                  t('common.status'),
                ],
                rows: filteredComplaints.map((c) => [c.trackingId, c.title, tDept(c.departmentName), tWard(c.ward), tPriority(c.priority), tStatus(c.status)]),
                filename: 'smartcity360-complaints',
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white dark:bg-[#101C3A] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5"
          >
            <Download className="w-3.5 h-3.5" /> {t('common.pdf')}
          </button>
          <button
            type="button"
            onClick={() =>
              exportToExcelReport({
                sheetName: t('common.complaints'),
                columns: [
                  t('complaints.trackingId'),
                  t('common.title'),
                  t('common.department'),
                  t('common.ward'),
                  t('common.priority'),
                  t('common.status'),
                ],
                rows: filteredComplaints.map((c) => [c.trackingId, c.title, tDept(c.departmentName), tWard(c.ward), tPriority(c.priority), tStatus(c.status)]),
                filename: 'smartcity360-complaints',
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white dark:bg-[#101C3A] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#10B981]" /> {t('common.excel')}
          </button>
          <button
            type="button"
            onClick={() => setComplaintModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-blue-700 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" /> {t('complaints.submitComplaint')}
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-white/10 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div className="relative md:col-span-4">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={cmpSearch}
            onChange={(e) => setCmpSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadComplaints()}
            placeholder={t('complaints.searchPlaceholder')}
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 dark:border-white/10 bg-[#F5F7FB] dark:bg-white/[0.04] text-[#1E293B] dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>
        <select
          value={cmpStatus}
          onChange={(e) => setCmpStatus(e.target.value)}
          aria-label={t('workspaceExtra.filterStatusAria')}
          className="md:col-span-2 px-3 py-2 text-xs border border-slate-200 dark:border-white/10 rounded-xl bg-[#F5F7FB] dark:bg-white/[0.04] text-[#1E293B] dark:text-white"
        >
          <option value="all">{t('complaints.allStatuses')}</option>
          {COMPLAINT_STATUSES.map((s) => (
            <option key={s.id} value={s.id}>{tStatus(s.id)}</option>
          ))}
        </select>
        <select
          value={cmpPriority}
          onChange={(e) => {
            setCmpPriority(e.target.value);
            setCmpPage(1);
          }}
          aria-label={t('workspaceExtra.filterPriorityAria')}
          className="md:col-span-2 px-3 py-2 text-xs border border-slate-200 dark:border-white/10 rounded-xl bg-[#F5F7FB] dark:bg-white/[0.04] text-[#1E293B] dark:text-white"
        >
          <option value="all">{t('complaints.allPriorities')}</option>
          <option value="critical">{tPriority('critical')}</option>
          <option value="high">{tPriority('high')}</option>
          <option value="medium">{tPriority('medium')}</option>
          <option value="low">{tPriority('low')}</option>
        </select>
        <select
          value={cmpDept}
          onChange={(e) => setCmpDept(Number(e.target.value))}
          aria-label={t('workspaceExtra.filterDeptAria')}
          className="md:col-span-2 px-3 py-2 text-xs border border-slate-200 dark:border-white/10 rounded-xl bg-[#F5F7FB] dark:bg-white/[0.04] text-[#1E293B] dark:text-white"
        >
          <option value={0}>{t('complaints.allDepartments')}</option>
          {deptList.map((d) => (
            <option key={d.id} value={d.id}>{tDept(d.name)}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => loadComplaints()}
          className="md:col-span-2 px-4 py-2 text-xs font-semibold bg-[#101C3A] dark:bg-[#2563EB] text-white rounded-xl hover:bg-[#1a2c57] dark:hover:bg-blue-700"
        >
          {t('common.apply')}
        </button>

        {/* Date range row */}
        <div className="md:col-span-12 flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-white/[0.06] text-xs">
          <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-medium">
            <Calendar className="w-3.5 h-3.5" /> {t('complaints.dateRange')}
          </span>
          <input
            type="date"
            value={cmpDateFrom}
            onChange={(e) => {
              setCmpDateFrom(e.target.value);
              setCmpPage(1);
            }}
            aria-label={t('complaints.fromDate')}
            className="px-2.5 py-1.5 text-xs border border-slate-200 dark:border-white/10 rounded-lg bg-[#F5F7FB] dark:bg-white/[0.04] text-[#1E293B] dark:text-white"
          />
          <span className="text-slate-400">{t('common.to')}</span>
          <input
            type="date"
            value={cmpDateTo}
            onChange={(e) => {
              setCmpDateTo(e.target.value);
              setCmpPage(1);
            }}
            aria-label={t('complaints.toDate')}
            className="px-2.5 py-1.5 text-xs border border-slate-200 dark:border-white/10 rounded-lg bg-[#F5F7FB] dark:bg-white/[0.04] text-[#1E293B] dark:text-white"
          />
          {(cmpSearch || cmpStatus !== 'all' || cmpPriority !== 'all' || cmpDept > 0 || cmpDateFrom || cmpDateTo) && (
            <button
              type="button"
              onClick={() => {
                setCmpSearch('');
                setCmpStatus('all');
                setCmpPriority('all');
                setCmpDept(0);
                setCmpDateFrom('');
                setCmpDateTo('');
                loadComplaints('');
              }}
              className="ml-auto text-xs font-medium text-[#2563EB] dark:text-[#06B6D4] hover:underline"
            >
              {t('common.clearFilters')}
            </button>
          )}
        </div>
      </div>

      {/* Table View vs Card Grid View */}
      {cmpViewMode === 'table' ? (
        <div className="bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-white/10 rounded-2xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 text-left bg-slate-50/80 dark:bg-white/[0.03]">
                <th className="py-3 px-4 font-medium">{t('complaints.trackingId')}</th>
                <th className="py-3 px-4 font-medium">{t('complaints.complaint')}</th>
                <th className="py-3 px-4 font-medium">{t('common.department')}</th>
                <th className="py-3 px-4 font-medium">{t('common.priority')}</th>
                <th className="py-3 px-4 font-medium">{t('common.status')}</th>
                <th className="py-3 px-4 font-medium text-right">{t('common.action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {cmpLoading ? (
                <tr><td colSpan={6} className="p-8 text-center text-slate-500 dark:text-slate-400">{t('complaints.loading')}</td></tr>
              ) : paginatedComplaints.length === 0 ? (
                <tr><td colSpan={6} className="p-8 text-center text-slate-500 dark:text-slate-400">{t('complaints.empty')}</td></tr>
              ) : (
                paginatedComplaints.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03] transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-[#101C3A] dark:text-white whitespace-nowrap">
                      {c.trackingId}
                      {c.escalated && <span className="block text-[10px] text-[#EF4444] font-sans">{t('complaints.escalated')}</span>}
                      {c.qrSourceCode && <span className="block text-[10px] text-[#06B6D4] font-mono">QR: {c.qrSourceCode}</span>}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#1E293B] dark:text-white">{c.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{tWard(c.ward)} · {c.reporterName}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{tDept(c.departmentName)}</td>
                    <td className={`py-3 px-4 font-semibold ${statusTone(c.priority)}`}>{tPriority(c.priority)}</td>
                    <td className={`py-3 px-4 font-semibold ${statusTone(c.status)}`}>{tStatus(c.status)}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openComplaintDetail(c)}
                        className="px-3 py-1.5 text-xs font-semibold text-[#2563EB] dark:text-cyan-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-lg transition-colors"
                      >
                        {t('common.manage')}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
          {cmpLoading ? (
            Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-48 sc-skeleton rounded-2xl" />)
          ) : paginatedComplaints.length === 0 ? (
            <div className="col-span-full bg-white dark:bg-[#101C3A] border border-slate-200 dark:border-white/10 rounded-2xl p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {t('complaints.empty')}
            </div>
          ) : (
            paginatedComplaints.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => openComplaintDetail(c)}
                className="text-left bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-white/10 rounded-2xl p-4 sc-card-hover flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{c.trackingId}</span>
                    <span className={`text-[11px] font-semibold ${statusTone(c.priority)}`}>{tPriority(c.priority)}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-[#101C3A] dark:text-white line-clamp-2">{c.title}</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{tDept(c.departmentName)} · {tWard(c.ward)}</p>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-white/[0.08] flex items-center justify-between text-xs">
                  <span className={`font-semibold ${statusTone(c.status)}`}>{tStatus(c.status)}</span>
                  <span className="text-[11px] text-[#2563EB] dark:text-[#06B6D4] font-medium">{t('common.manage')} →</span>
                </div>
              </button>
            ))
          )}
        </div>
      )}

      {/* Pagination Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <p>
          {t('common.showing')}{' '}
          <span className="font-mono font-semibold text-[#101C3A] dark:text-white">
            {filteredComplaints.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filteredComplaints.length)}
          </span>{' '}
          {t('common.of')} <span className="font-mono font-semibold text-[#101C3A] dark:text-white">{formatNumber(filteredComplaints.length)}</span> {t('complaints.complaintsWord')}
        </p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setCmpPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#101C3A] text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-white/5"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> {t('common.prev')}
          </button>
          <span className="px-2.5 font-mono text-[#101C3A] dark:text-white">
            {currentPage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setCmpPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#101C3A] text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-white/5"
          >
            {t('common.next')} <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Slide-over Complaint Detail Drawer */}
      {selectedCmp && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-end" onClick={() => setSelectedCmp(null)}>
          <div
            className="bg-white dark:bg-[#0E1830] w-full max-w-xl h-full overflow-y-auto p-6 space-y-5 shadow-2xl border-l border-slate-200 dark:border-white/10 sc-scrollbar"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-white/10 pb-4 gap-3">
              <div>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {selectedCmp.trackingId} ·{' '}
                  <span className={`font-sans font-semibold ${statusTone(selectedCmp.status)}`}>{tStatus(selectedCmp.status)}</span> ·{' '}
                  <span className={`font-sans font-semibold ${statusTone(selectedCmp.priority)}`}>{tPriority(selectedCmp.priority)}</span>
                </p>
                <h3 className="text-lg font-bold text-[#101C3A] dark:text-white font-display mt-1">{selectedCmp.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {tDept(selectedCmp.departmentName)} · {tWard(selectedCmp.ward)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCmp(null)}
                aria-label={t('complaints.closeDrawer')}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-[#1E293B] dark:text-slate-300 leading-relaxed">{selectedCmp.description}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('complaints.location')}: {selectedCmp.address} · GPS ({selectedCmp.lat}, {selectedCmp.lng})
            </p>

            {selectedCmp.aiSummary && (
              <div className="p-3.5 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/50 rounded-xl text-xs text-blue-950 dark:text-blue-200">
                <span className="font-semibold inline-flex items-center gap-1 text-[#2563EB] dark:text-[#06B6D4] mb-1">
                  <Sparkles className="w-3.5 h-3.5" /> {t('complaints.aiTriage')}
                </span>
                <p>{selectedCmp.aiSummary}</p>
              </div>
            )}

            {/* Side-by-Side Before & After Photo Comparison */}
            <div className="space-y-2.5 border-t border-slate-200 dark:border-white/10 pt-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#101C3A] dark:text-white">{t('complaints.beforeAfter')}</p>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{t('complaints.sideBySide')}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <div className="relative aspect-[4/3] rounded-xl border border-slate-200 dark:border-white/10 bg-[#F5F7FB] dark:bg-white/[0.04] overflow-hidden flex items-center justify-center">
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/75 text-white text-[10px] font-semibold">
                      {t('complaints.before')}
                    </span>
                    {selectedCmp.beforePhotoDataUrl ? (
                      <img src={selectedCmp.beforePhotoDataUrl} alt={t('complaints.before')} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[11px] text-slate-400">{t('complaints.awaitingPhoto')}</span>
                    )}
                  </div>
                  <label className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5">
                    <Upload className="w-3 h-3" />
                    {t('complaints.uploadBefore')}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => uploadComplaintPhoto(selectedCmp, 'before', e.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>
                <div className="space-y-2">
                  <div className="relative aspect-[4/3] rounded-xl border border-slate-200 dark:border-white/10 bg-[#F5F7FB] dark:bg-white/[0.04] overflow-hidden flex items-center justify-center">
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#10B981]/90 text-white text-[10px] font-semibold">
                      {t('complaints.after')}
                    </span>
                    {selectedCmp.afterPhotoDataUrl ? (
                      <img src={selectedCmp.afterPhotoDataUrl} alt={t('complaints.after')} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[11px] text-slate-400">{t('complaints.awaitingPhoto')}</span>
                    )}
                  </div>
                  <label className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5">
                    <Upload className="w-3 h-3" />
                    {t('complaints.uploadAfter')}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => uploadComplaintPhoto(selectedCmp, 'after', e.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Workflow Actions */}
            <div className="space-y-3 border-y border-slate-200 dark:border-white/10 py-4">
              <div>
                <label className="block text-xs font-semibold text-[#101C3A] dark:text-slate-200 mb-1.5">{t('complaints.transitionStage')}</label>
                <select
                  value={selectedCmp.status}
                  onChange={(e) => updateComplaintStatus(selectedCmp, e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-white/10 rounded-xl bg-[#F5F7FB] dark:bg-white/[0.04] text-[#1E293B] dark:text-white"
                >
                  {COMPLAINT_STATUSES.map((s) => (
                    <option key={s.id} value={s.id}>{tStatus(s.id)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#101C3A] dark:text-slate-200 mb-1.5">{t('complaints.assignWorker')}</label>
                <select
                  value={selectedCmp.assignedWorkerId ?? ''}
                  onChange={(e) => updateComplaintStatus(selectedCmp, 'assigned', e.target.value ? Number(e.target.value) : null)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-white/10 rounded-xl bg-[#F5F7FB] dark:bg-white/[0.04] text-[#1E293B] dark:text-white"
                >
                  <option value="">{t('complaints.unassigned')}</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.fullName} ({emp.designation})</option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => escalateComplaint(selectedCmp)}
                className={`w-full py-2.5 text-xs font-semibold rounded-xl border transition-colors ${
                  selectedCmp.escalated
                    ? 'border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-white/5'
                    : 'border-red-300 dark:border-red-800 text-[#EF4444] dark:text-red-300 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/60'
                }`}
              >
                {selectedCmp.escalated ? t('complaints.clearEscalation') : t('complaints.escalateBtn')}
              </button>
            </div>

            {selectedCmp.resolutionNotes && (
              <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 rounded-xl text-xs text-emerald-900 dark:text-emerald-200">
                <p className="font-semibold mb-0.5">{t('complaints.resolutionNotes')}</p>
                <p>{selectedCmp.resolutionNotes}</p>
              </div>
            )}

            {/* Status Timeline */}
            <div className="space-y-3">
              <p className="text-xs font-semibold text-[#101C3A] dark:text-white">{t('complaints.statusTimeline')}</p>
              <ol className="relative border-l border-slate-200 dark:border-white/10 ml-2 space-y-3.5">
                {selectedHistory.map((h) => (
                  <li key={h.id} className="pl-5 relative text-xs">
                    <span className={`w-2.5 h-2.5 rounded-full ring-4 ring-white dark:ring-[#0E1830] absolute -left-[5.5px] top-1 ${statusDotColor(h.toStatus)}`} />
                    <p className="font-semibold text-[#1E293B] dark:text-white">
                      {tStatus(h.toStatus)}{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">· {h.changedByName}</span>
                    </p>
                    {h.note && <p className="text-slate-600 dark:text-slate-400 mt-0.5">{h.note}</p>}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderDepartmentsModule = () => (
    <div className="space-y-5 sc-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#101C3A] dark:text-white font-display tracking-tight">
            {t('departmentsPage.title')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {formatNumber(deptList.length)} {t('departmentsPage.subtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDeptFormOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#2563EB] text-white rounded-xl hover:bg-blue-700"
        >
          <Plus className="w-3.5 h-3.5" /> {t('departmentsPage.registerBtn')}
        </button>
      </div>

      {deptFormOpen && (
        <form onSubmit={createDepartment} className="bg-white dark:bg-[#101C3A] border border-slate-200 dark:border-white/10 rounded-2xl p-5 grid sm:grid-cols-3 gap-3">
          <input required placeholder={t('departmentsPage.codePlaceholder')} value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 dark:border-white/10 bg-[#F5F7FB] dark:bg-white/[0.04] text-[#1E293B] dark:text-white rounded-xl" />
          <input required placeholder={t('departmentsPage.namePlaceholder')} value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 dark:border-white/10 bg-[#F5F7FB] dark:bg-white/[0.04] text-[#1E293B] dark:text-white rounded-xl" />
          <input required placeholder={t('departmentsPage.categoryPlaceholder')} value={deptForm.category} onChange={(e) => setDeptForm({ ...deptForm, category: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 dark:border-white/10 bg-[#F5F7FB] dark:bg-white/[0.04] text-[#1E293B] dark:text-white rounded-xl" />
          <input required placeholder={t('departmentsPage.headPlaceholder')} value={deptForm.headOfficer} onChange={(e) => setDeptForm({ ...deptForm, headOfficer: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 dark:border-white/10 bg-[#F5F7FB] dark:bg-white/[0.04] text-[#1E293B] dark:text-white rounded-xl" />
          <input required type="email" placeholder={t('departmentsPage.emailPlaceholder')} value={deptForm.contactEmail} onChange={(e) => setDeptForm({ ...deptForm, contactEmail: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 dark:border-white/10 bg-[#F5F7FB] dark:bg-white/[0.04] text-[#1E293B] dark:text-white rounded-xl" />
          <input required placeholder={t('departmentsPage.phonePlaceholder')} value={deptForm.contactPhone} onChange={(e) => setDeptForm({ ...deptForm, contactPhone: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 dark:border-white/10 bg-[#F5F7FB] dark:bg-white/[0.04] text-[#1E293B] dark:text-white rounded-xl" />
          <input required placeholder={t('departmentsPage.addressPlaceholder')} value={deptForm.officeAddress} onChange={(e) => setDeptForm({ ...deptForm, officeAddress: e.target.value })} className="sm:col-span-2 px-3 py-2 text-sm border border-slate-200 dark:border-white/10 bg-[#F5F7FB] dark:bg-white/[0.04] text-[#1E293B] dark:text-white rounded-xl" />
          <input required type="number" placeholder={t('departmentsPage.slaPlaceholder')} value={deptForm.slaHours} onChange={(e) => setDeptForm({ ...deptForm, slaHours: Number(e.target.value) })} className="px-3 py-2 text-sm border border-slate-200 dark:border-white/10 bg-[#F5F7FB] dark:bg-white/[0.04] text-[#1E293B] dark:text-white rounded-xl" />
          <textarea required placeholder={t('departmentsPage.descPlaceholder')} value={deptForm.description} onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })} className="sm:col-span-3 px-3 py-2 text-sm border border-slate-200 dark:border-white/10 bg-[#F5F7FB] dark:bg-white/[0.04] text-[#1E293B] dark:text-white rounded-xl" rows={2} />
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setDeptFormOpen(false)} className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300">{t('common.cancel')}</button>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-[#101C3A] dark:bg-[#2563EB] text-white rounded-xl">{t('departmentsPage.saveBtn')}</button>
          </div>
        </form>
      )}

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {deptList.map((d) => (
          <div key={d.id} className="bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-white/10 rounded-2xl p-5 sc-card-hover space-y-2.5">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">{d.code} · {tDeptCategory(d.category)} · {t('common.sla')} {formatNumber(d.slaHours)}h</p>
            <h3 className="text-base font-semibold text-[#101C3A] dark:text-white font-display">{tDept(d.name)}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{d.description}</p>
            <div className="pt-2.5 border-t border-slate-100 dark:border-white/[0.08] text-xs text-slate-600 dark:text-slate-400 space-y-0.5">
              <p><strong className="text-[#1E293B] dark:text-slate-200">{t('common.head')}:</strong> {d.headOfficer}</p>
              <p className="font-mono text-[11px]">{formatNumber(d.totalComplaints ?? 0)} {t('complaints.complaintsWord')} · {formatNumber(d.resolvedComplaints ?? 0)} {t('common.resolved')} · {formatNumber(d.employeeCount ?? 0)} {t('common.staff')}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderModule = () => {
    const isStaff = activeRole !== 'citizen';
    switch (activeModule) {
      case 'dashboard': return renderDashboardHome();
      case 'command_center':
        return (
          <CommandCenterView
            authFetch={authFetch}
            isSignedIn={isAuthenticated}
            onNavigateModule={(mod) => {
              if (allowedModules.includes(mod as ModuleId)) {
                setActiveModule(mod as ModuleId);
              }
            }}
          />
        );
      case 'complaints': return renderComplaintsModule();
      case 'departments': return renderDepartmentsModule();
      case 'citizens': return <CitizenProfileModule {...commonOpsProps} />;
      case 'waste': return <WasteModule {...commonOpsProps} />;
      case 'water': return <WaterModule {...commonOpsProps} />;
      case 'infrastructure': return <InfrastructureModule {...commonOpsProps} />;
      case 'electricity': return <ElectricityModule {...commonOpsProps} />;
      case 'health': return <HealthModule {...commonOpsProps} />;
      case 'traffic': return <TrafficModule {...commonOpsProps} />;
      case 'parking': return <ParkingModule authFetch={authFetch} isStaff={isAuthenticated && isStaff} />;
      case 'environment':
        return (
          <EnvironmentModule
            authFetch={authFetch}
            isStaff={isAuthenticated && isStaff}
            onQuickReport={() => setComplaintModalOpen(true)}
          />
        );
      case 'emergency': return <EmergencyModule {...commonOpsProps} />;
      case 'field_workers': return <FieldWorkersModule {...commonOpsProps} />;
      case 'service_center':
        return (
          <ServiceCenterModule
            authFetch={authFetch}
            isStaff={isAuthenticated && isStaff}
            userEmail={userEmail ?? ''}
            userName={userName ?? ''}
          />
        );
      case 'schemes': return <SchemesModule {...commonOpsProps} />;
      case 'facilities': return <FacilitiesModule showMap />;
      case 'qr_codes':
        return (
          <QrCodesModule
            authFetch={authFetch}
            isStaff={isAuthenticated && isStaff}
            onOpenComplaintWithQr={(cp) => {
              setQrPrefill({
                code: cp.code,
                label: cp.label,
                ward: cp.ward,
                address: cp.address,
                categoryHint: cp.categoryHint,
              });
              setComplaintModalOpen(true);
            }}
          />
        );
      case 'document_vault':
        return (
          <DocumentVaultModule
            authFetch={authFetch}
            isSignedIn={isAuthenticated}
            isStaff={isAuthenticated && isStaff}
          />
        );
      case 'announcements': return <AnnouncementsModule {...commonOpsProps} />;
      case 'engagement':
        return (
          <CitizenEngagementModule
            isAuthenticated={isAuthenticated}
            onRequireSignIn={onSignIn}
            userEmail={userEmail}
            userName={userName}
            isStaff={isAuthenticated && isStaff}
            notify={notify}
          />
        );
      case 'ai_assistant':
        return (
          <AiAssistantPanel
            isAuthenticated={isAuthenticated}
            onRequireSignIn={onSignIn}
            onNavigateModule={(mod) => {
              if (allowedModules.includes(mod as ModuleId)) {
                setActiveModule(mod as ModuleId);
              } else {
                notify(t('workspace.roleNotAllowed'), true);
              }
            }}
          />
        );
      case 'city_map': return (
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-bold text-[#0B192C] dark:text-white font-display">{t('modules.city_map')}</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{t('workspaceExtra.mapSubtitle')}</p>
          </div>
          <CityMap heightClass="h-[580px]" />
        </div>
      );
      case 'ward_analytics': return <WardAnalyticsModule />;
      case 'multi_city':
        return (
          <MultiCityModule
            isAuthenticated={isAuthenticated}
            onRequireSignIn={onSignIn}
            notify={notify}
          />
        );
      case 'ward_ranking':
        return (
          <WardRankingModule
            isAuthenticated={isAuthenticated}
            onRequireSignIn={onSignIn}
            notify={notify}
          />
        );
      case 'sla_engine':
        return (
          <SlaEngineModule
            isAuthenticated={isAuthenticated}
            onRequireSignIn={onSignIn}
            notify={notify}
          />
        );
      case 'digital_twin':
        return (
          <DigitalTwinModule
            notify={notify}
            onNavigateModule={(mod) => {
              if (allowedModules.includes(mod as ModuleId)) {
                setActiveModule(mod as ModuleId);
              }
            }}
          />
        );
      case 'transit':
        return (
          <PublicTransportModule
            isAuthenticated={isAuthenticated}
            onRequireSignIn={onSignIn}
            notify={notify}
            onNavigateModule={(mod) => {
              if (allowedModules.includes(mod as ModuleId)) {
                setActiveModule(mod as ModuleId);
              }
            }}
          />
        );
      case 'disaster':
        return (
          <DisasterManagementModule
            isAuthenticated={isAuthenticated}
            onRequireSignIn={onSignIn}
            notify={notify}
            onNavigateModule={(mod) => {
              if (allowedModules.includes(mod as ModuleId)) {
                setActiveModule(mod as ModuleId);
              }
            }}
          />
        );
      case 'enterprise_ops':
        return (
          <EnterpriseSystemModule
            isAuthenticated={isAuthenticated}
            onRequireSignIn={onSignIn}
            notify={notify}
          />
        );
      case 'finance': return <FinanceModule {...commonOpsProps} />;
      case 'analytics': return <AnalyticsView />;
      case 'transparency': return <TransparencyModule />;
      case 'feedback': return <FeedbackModule {...commonOpsProps} />;
      case 'admin': return <AdminModule {...commonOpsProps} />;
      default: return renderDashboardHome();
    }
  };

  const activeNavItem = NAV_ITEMS.find((i) => i.id === activeModule);
  const matchingModules = globalSearch.trim()
    ? visibleNav.filter((item) => {
        const q = globalSearch.trim().toLowerCase();
        const modLabel = tModule(item.id).toLowerCase();
        const grpLabel = t(`groups.${item.group}`).toLowerCase();
        return (
          modLabel.includes(q) ||
          grpLabel.includes(q) ||
          item.label.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
        );
      })
    : [];
  const userInitials = (userName || userEmail || tRole(activeRole))
    .split(/[\s.@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="min-h-screen bg-[#F5F7FB] dark:bg-[#070E1E] flex transition-colors">
      {/* Collapsible Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 bg-[#101C3A] text-slate-200 flex flex-col border-r border-white/[0.08] transition-all duration-200 lg:translate-x-0 ${
          sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-64'
        } w-64 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className={`h-16 flex items-center border-b border-white/[0.08] ${sidebarCollapsed ? 'lg:justify-center lg:px-2 px-5 justify-between' : 'px-5 justify-between'}`}>
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-2.5 text-white min-w-0"
            title={`${t('brand.name')} ${t('nav.publicPortal')}`}
          >
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#06B6D4] flex items-center justify-center font-display font-bold text-xs shrink-0 shadow-sm">
              S3
            </span>
            <span className={`text-base font-bold tracking-tight font-display truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
              {t('brand.name')}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-white/10"
            aria-label={t('nav.closeMenu')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className={`flex-1 overflow-y-auto py-4 space-y-5 sc-scrollbar ${sidebarCollapsed ? 'lg:px-2 px-3' : 'px-3'}`}>
          {groups.map((grp) => (
            <div key={grp} className="space-y-1">
              <p className={`px-3 text-[10px] uppercase tracking-wider font-semibold text-slate-400/80 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                {t(`groups.${grp}`)}
              </p>
              {visibleNav
                .filter((i) => i.group === grp)
                .map((item) => {
                  const Icon = item.icon;
                  const active = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={tModule(item.id)}
                      onClick={() => {
                        setActiveModule(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 py-2 text-xs font-medium rounded-xl transition-colors whitespace-nowrap ${
                        sidebarCollapsed ? 'lg:justify-center lg:px-0 px-3' : 'px-3'
                      } ${
                        active
                          ? 'bg-[#2563EB] text-white shadow-sm'
                          : 'text-slate-300 hover:bg-white/[0.08] hover:text-white'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                      <span className={`truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>{tModule(item.id)}</span>
                    </button>
                  );
                })}
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-white/[0.08] space-y-1">
          <button
            type="button"
            title={t('nav.publicPortal')}
            onClick={onBackHome}
            className={`w-full flex items-center gap-2.5 py-2 text-xs font-medium text-slate-300 hover:bg-white/[0.08] hover:text-white rounded-xl transition-colors ${
              sidebarCollapsed ? 'lg:justify-center lg:px-0 px-3' : 'px-3'
            }`}
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className={sidebarCollapsed ? 'lg:hidden' : ''}>{t('nav.publicPortal')}</span>
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-64'}`}>
        <header className="sticky top-0 z-20 h-16 bg-white/95 dark:bg-[#0D172E]/95 backdrop-blur-sm border-b border-slate-200/80 dark:border-white/10 px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 rounded-lg"
              aria-label={t('nav.openMenu')}
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="hidden lg:inline-flex p-2 -ml-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white rounded-lg transition-colors"
              aria-label={sidebarCollapsed ? t('workspace.expandSidebar') : t('workspace.collapseSidebar')}
              title={sidebarCollapsed ? t('workspace.expandSidebar') : t('workspace.collapseSidebar')}
            >
              {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
            <nav aria-label={t('workspaceExtra.breadcrumbAria')} className="text-xs sm:text-sm flex items-center gap-1.5 text-slate-500 dark:text-slate-400 truncate">
              <span className="hidden sm:inline">{t('brand.name')}</span>
              <span className="hidden sm:inline">/</span>
              <span className="hidden md:inline">{activeNavItem ? t(`groups.${activeNavItem.group}`) : ''}</span>
              <span className="hidden md:inline">/</span>
              <span className="text-[#101C3A] dark:text-white font-semibold truncate">{activeNavItem ? tModule(activeNavItem.id) : ''}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Global Search */}
            <div className="relative hidden md:block">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={globalSearch}
                onFocus={() => setGlobalSearchOpen(true)}
                onBlur={() => window.setTimeout(() => setGlobalSearchOpen(false), 180)}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  setGlobalSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && globalSearch.trim()) {
                    if (matchingModules.length > 0) {
                      setActiveModule(matchingModules[0].id);
                      setGlobalSearch('');
                      setGlobalSearchOpen(false);
                    } else if (allowedModules.includes('complaints')) {
                      setCmpSearch(globalSearch.trim());
                      setActiveModule('complaints');
                      loadComplaints(globalSearch.trim());
                      setGlobalSearchOpen(false);
                    }
                  }
                }}
                placeholder={t('workspace.searchPlaceholder')}
                className="w-56 xl:w-64 pl-8 pr-3 py-1.5 text-xs bg-[#F5F7FB] dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 rounded-xl text-[#1E293B] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
              {globalSearchOpen && globalSearch.trim() && (
                <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-[#101C3A] border border-slate-200 dark:border-white/10 rounded-xl shadow-xl z-50 overflow-hidden py-1">
                  {matchingModules.slice(0, 6).map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onMouseDown={() => {
                          setActiveModule(m.id);
                          setGlobalSearch('');
                          setGlobalSearchOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-left text-[#1E293B] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06]"
                      >
                        <Icon className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#06B6D4]" />
                        <span className="font-medium flex-1 truncate">{tModule(m.id)}</span>
                        <span className="text-[10px] text-slate-400">{t(`groups.${m.group}`)}</span>
                      </button>
                    );
                  })}
                  {allowedModules.includes('complaints') && (
                    <button
                      type="button"
                      onMouseDown={() => {
                        setCmpSearch(globalSearch.trim());
                        setActiveModule('complaints');
                        loadComplaints(globalSearch.trim());
                        setGlobalSearchOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-left text-[#2563EB] dark:text-[#06B6D4] border-t border-slate-100 dark:border-white/10 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                    >
                      <ClipboardList className="w-3.5 h-3.5" />
                      <span className="truncate">{t('workspace.searchComplaintsFor')} &ldquo;{globalSearch.trim()}&rdquo;</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <PreferencesBar compact />

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label={t('workspace.notifications')}
                className="relative p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 rounded-xl transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 text-[10px] font-mono font-bold bg-[#EF4444] text-white rounded-full px-1 leading-tight">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#101C3A] border border-slate-200 dark:border-white/10 rounded-2xl shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-white/10 flex items-center justify-between text-xs font-semibold text-[#101C3A] dark:text-white">
                    <span>{t('workspace.notifications')} ({formatNumber(notifications.length)})</span>
                    <button type="button" onClick={() => setNotifOpen(false)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white">
                      {t('common.close')}
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-white/[0.06] sc-scrollbar">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">{t('workspace.allCaughtUp')}</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => markNotifRead(n.id)}
                          className={`w-full text-left px-4 py-3 text-xs hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors ${n.isRead ? 'opacity-60' : ''}`}
                        >
                          <p className="font-semibold text-[#101C3A] dark:text-white">{n.title}</p>
                          <p className="text-slate-600 dark:text-slate-400 mt-0.5">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile & Role Switcher Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl border border-slate-200 dark:border-white/10 bg-[#F5F7FB] dark:bg-white/[0.05] hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                aria-label={t('workspace.accountMenu')}
              >
                <span className="w-7 h-7 rounded-lg bg-[#101C3A] dark:bg-[#2563EB] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {userInitials || <UserCircle2 className="w-4 h-4" />}
                </span>
                <span className="hidden sm:block text-left leading-tight max-w-[130px]">
                  <span className="block text-[11px] font-semibold text-[#101C3A] dark:text-white truncate">
                    {userName || (isAuthenticated ? userEmail : t('workspace.demoPreview'))}
                  </span>
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {tRoleShort(activeRole)}
                  </span>
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-[#101C3A] border border-slate-200 dark:border-white/10 rounded-2xl shadow-xl z-50 overflow-hidden p-3 space-y-3">
                  <div className="px-1 pb-2.5 border-b border-slate-100 dark:border-white/10">
                    <p className="text-xs font-semibold text-[#101C3A] dark:text-white truncate">
                      {userName || t('workspace.operator')}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {userEmail || t('workspace.notSignedIn')}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block px-1 text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                      {t('workspace.activeRoleLabel')}
                    </label>
                    <select
                      aria-label={t('workspaceExtra.switchRoleAria')}
                      value={activeRole}
                      onChange={(e) => {
                        onChangeRole(e.target.value as UserRole);
                        setProfileOpen(false);
                      }}
                      className="w-full px-3 py-2 text-xs font-medium bg-[#F5F7FB] dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 rounded-xl text-[#1E293B] dark:text-white"
                    >
                      {USER_ROLES.map((r) => (
                        <option key={r.id} value={r.id}>
                          {tRoleShort(r.id)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-white/10 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onBackHome();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 rounded-lg"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> {t('nav.returnPortal')}
                    </button>
                    {isAuthenticated ? (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          onSignOut();
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-semibold text-[#EF4444] hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                      >
                        <LogOut className="w-3.5 h-3.5" /> {t('nav.signOut')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          onSignIn();
                        }}
                        className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold bg-[#2563EB] text-white hover:bg-blue-700 rounded-xl"
                      >
                        <LogIn className="w-3.5 h-3.5" /> {t('nav.signInGoogle')}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {!isAuthenticated && (
            <div className="mb-5 px-4 py-2.5 bg-blue-50 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/50 rounded-xl text-xs text-blue-900 dark:text-blue-200 flex flex-wrap items-center justify-between gap-2">
              <span>{t('workspace.demoBanner')}</span>
              <button type="button" onClick={onSignIn} className="font-semibold text-[#2563EB] dark:text-[#06B6D4] underline whitespace-nowrap">
                {t('workspace.signInNow')}
              </button>
            </div>
          )}
          {renderModule()}
        </main>
      </div>

      <ComplaintModal
        open={complaintModalOpen}
        onClose={() => {
          setComplaintModalOpen(false);
          setQrPrefill(null);
        }}
        categories={overview.categories as CategoryOption[]}
        defaultName={userName ?? ''}
        defaultEmail={userEmail ?? ''}
        qrPrefill={qrPrefill}
        onCreated={() => {
          loadComplaints();
          onRefreshOverview();
        }}
      />
    </div>
  );
}
