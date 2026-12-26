import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Brain,
  Car,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Wind,
  Layers,
} from 'lucide-react';
import { humanizeLabel } from '../lib/roles.ts';
import { useI18n } from '../lib/i18n.tsx';
import { CityMap } from './CityMap.tsx';

interface CommandCenterPayload {
  kpis: {
    totalComplaints: number;
    activeComplaints: number;
    resolvedComplaints: number;
    escalatedComplaints: number;
    slaBreachedCount: number;
    slaAtRiskCount: number;
    avgAqi: number;
    airStatus: string;
    worstWard: string;
    worstAqi: number;
    parkingOccupancyPct: number;
    openParkingSlots: number;
    fieldTasksActive: number;
    checkedInTasks: number;
    openEmergencySims: number;
    pendingServices: number;
    activeContractors: number;
  };
  wardHotspots: { ward: string; total: number; active: number; critical: number }[];
  slaWatchlist: {
    id: number;
    trackingId: string;
    title: string;
    ward: string;
    priority: string;
    status: string;
    escalated: boolean;
    departmentName: string;
  }[];
  departmentPerformance?: {
    id: number;
    code: string;
    name: string;
    slaHours: number;
    total: number;
    resolved: number;
    breached: number;
    efficiencyPct: number;
  }[];
  infrastructureSummary?: {
    totalProjects: number;
    avgProgressPct: number;
    projects: {
      id: number;
      projectCode: string;
      title: string;
      ward: string;
      progressPercent: number;
      status: string;
    }[];
  };
  recentAudit: {
    id: number;
    actorEmail: string;
    actorRole: string;
    action: string;
    module: string;
    entityRef: string;
    details: string;
    createdAt: string;
  }[];
}

interface ForecastData {
  overallRiskLevel: 'low' | 'moderate' | 'elevated' | 'high';
  headline: string;
  predictedHotspots: {
    ward: string;
    category: string;
    riskScore: number;
    expectedVolumeChange: string;
    reasoning: string;
  }[];
  slaRisks: {
    department: string;
    riskSummary: string;
    recommendedAction: string;
  }[];
  resourceRecommendations: string[];
  disclaimer: string;
}

interface CommandCenterViewProps {
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
  isSignedIn: boolean;
  onNavigateModule: (mod: string) => void;
}

export function CommandCenterView({ authFetch, isSignedIn, onNavigateModule }: CommandCenterViewProps) {
  const { t, language, tDept, tWard, tStatus, tModule, formatNumber, formatDate } = useI18n();
  const [data, setData] = useState<CommandCenterPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [slaRunning, setSlaRunning] = useState(false);
  const [slaBanner, setSlaBanner] = useState<string | null>(null);

  const [forecast, setForecast] = useState<ForecastData | null>(null);
  const [horizonDays, setHorizonDays] = useState<number>(30);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [forecastError, setForecastError] = useState<string | null>(null);

  const loadSnapshot = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/command-center');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load command center snapshot.');
      setData(json as CommandCenterPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach command center API.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSnapshot();
  }, [loadSnapshot]);

  const handleRunSla = async () => {
    setSlaRunning(true);
    setSlaBanner(null);
    try {
      const res = await authFetch('/api/complaints/run-sla-escalation', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'SLA sweep failed.');
      setSlaBanner(
        `Checked ${json.checkedCount} complaints. Escalated ${json.escalatedCount} newly overdue record(s).`,
      );
      await loadSnapshot();
    } catch (err) {
      setSlaBanner(err instanceof Error ? err.message : 'Sign in as an authorized user to run SLA automation.');
    } finally {
      setSlaRunning(false);
    }
  };

  const handleRunForecast = async () => {
    setForecastLoading(true);
    setForecastError(null);
    try {
      const res = await fetch('/api/ai/predictive-analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ horizonDays, language }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || t('common.error'));
      setForecast(json.forecast as ForecastData);
    } catch (err) {
      setForecastError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setForecastLoading(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="rounded-2xl bg-[#0A1328] p-6 space-y-5 border border-slate-800">
        <div className="h-24 rounded-xl sc-skeleton" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-xl sc-skeleton" />)}
        </div>
        <div className="h-80 rounded-xl sc-skeleton" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-2xl border border-red-900 bg-[#0A1328] text-sm text-red-300">
        {error || t('commandCenter.error')}
      </div>
    );
  }

  const { kpis } = data;
  const maxWardTotal = Math.max(1, ...data.wardHotspots.map((w) => w.total));

  return (
    <div className="rounded-2xl bg-[#0A1328] text-slate-100 p-5 lg:p-6 space-y-6 border border-slate-800">
      {/* Dark Command Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <p className="text-xs font-medium text-[#06B6D4]">{t('common.live')} · {t('modules.command_center')}</p>
          <h2 className="text-2xl font-bold tracking-tight text-white font-display mt-1">
            {t('commandCenter.title')}
          </h2>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl">
            {t('commandCenter.subtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateModule('digital_twin')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5 text-[#06B6D4]" />
            {tModule('digital_twin')}
          </button>
          <button
            type="button"
            onClick={loadSnapshot}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t('commandCenter.refresh')}
          </button>
          <button
            type="button"
            onClick={handleRunSla}
            disabled={slaRunning || !isSignedIn}
            title={!isSignedIn ? t('validation.signInRequired') : t('commandCenter.runSla')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F59E0B] hover:bg-amber-400 disabled:opacity-50 text-[#0A1328] text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            {slaRunning ? t('common.loading') : t('commandCenter.runSla')}
          </button>
        </div>
      </div>

      {slaBanner && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-amber-500/40 bg-amber-950/40 text-xs font-medium text-amber-200">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {slaBanner}
          </span>
          <button type="button" onClick={() => setSlaBanner(null)} className="underline">{t('common.close')}</button>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateModule('complaints')}
          className="text-left p-5 rounded-2xl border border-slate-700/80 bg-[#101C3A] hover:border-[#2563EB] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{t('commandCenter.kpiActive')}</span>
            <Activity className="w-4 h-4 text-[#06B6D4]" />
          </div>
          <p className="text-3xl font-bold font-mono text-white tabular-nums mt-2">{formatNumber(kpis.activeComplaints)}</p>
          <p className="text-xs text-slate-400 mt-1 tabular-nums">
            {formatNumber(kpis.resolvedComplaints)} {t('common.resolved')} · {formatNumber(kpis.escalatedComplaints)} {t('statuses.escalated')}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateModule('sla_engine')}
          className="text-left p-5 rounded-2xl border border-slate-700/80 bg-[#101C3A] hover:border-[#EF4444] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{t('commandCenter.kpiSlaRisk')}</span>
            <AlertTriangle className="w-4 h-4 text-[#EF4444]" />
          </div>
          <p className="text-3xl font-bold font-mono text-white tabular-nums mt-2">
            {formatNumber(kpis.slaBreachedCount)} <span className="text-sm font-normal text-[#F59E0B]">/ {formatNumber(kpis.slaAtRiskCount)}</span>
          </p>
          <p className="text-xs text-slate-400 mt-1">{tModule('sla_engine')}</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateModule('environment')}
          className="text-left p-5 rounded-2xl border border-slate-700/80 bg-[#101C3A] hover:border-[#10B981] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{t('commandCenter.kpiAvgAqi')}</span>
            <Wind className="w-4 h-4 text-[#10B981]" />
          </div>
          <p className="text-3xl font-bold font-mono text-white tabular-nums mt-2">
            {formatNumber(kpis.avgAqi)} <span className="text-xs font-sans font-medium text-emerald-400">{tStatus(kpis.airStatus)}</span>
          </p>
          <p className="text-xs text-slate-400 mt-1 truncate">{tWard(kpis.worstWard)} ({formatNumber(kpis.worstAqi)})</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateModule('parking')}
          className="text-left p-5 rounded-2xl border border-slate-700/80 bg-[#101C3A] hover:border-[#2563EB] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{t('commandCenter.kpiParking')}</span>
            <Car className="w-4 h-4 text-[#2563EB]" />
          </div>
          <p className="text-3xl font-bold font-mono text-white tabular-nums mt-2">{formatNumber(kpis.parkingOccupancyPct)}%</p>
          <p className="text-xs text-slate-400 mt-1 tabular-nums">{formatNumber(kpis.openParkingSlots)} {t('common.open')}</p>
        </button>
      </div>

      {/* Main Split: Embedded Large Interactive GIS Map + Activity Timeline */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 rounded-2xl border border-slate-700/80 bg-[#101C3A] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">{t('commandCenter.mapTitle')}</h3>
              <p className="text-[11px] text-slate-400">{t('commandCenter.mapSubtitle')}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('city_map')}
              className="text-xs font-medium text-[#06B6D4] hover:underline"
            >
              {tModule('city_map')}
            </button>
          </div>
          <CityMap heightClass="h-[430px]" />
        </div>

        <div className="xl:col-span-4 rounded-2xl border border-slate-700/80 bg-[#101C3A] p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-white">{t('commandCenter.timelineTitle')}</h3>
            <button
              type="button"
              onClick={() => onNavigateModule('admin')}
              className="text-xs font-medium text-[#06B6D4] hover:underline"
            >
              {tModule('admin')}
            </button>
          </div>
          <div className="space-y-3 overflow-y-auto max-h-[385px] sc-scrollbar pr-1 flex-1">
            {data.recentAudit.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">{t('common.empty')}</p>
            ) : (
              data.recentAudit.map((a) => (
                <div key={a.id} className="pb-3 border-b border-white/10 last:border-0 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{humanizeLabel(a.action)}</span>
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                      {formatDate(a.createdAt)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#06B6D4] mt-0.5">{a.module} · {a.entityRef}</p>
                  <p className="text-slate-300 mt-1 line-clamp-2">{a.details}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* City Service Status Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: t('commandCenter.kpiFieldTasks'), value: `${formatNumber(kpis.fieldTasksActive)} ${t('common.active')}`, sub: `${formatNumber(kpis.checkedInTasks)} GPS`, mod: 'field_workers', accent: 'text-[#10B981]' },
          { label: tModule('service_center'), value: `${formatNumber(kpis.pendingServices)} ${t('common.pending')}`, sub: tModule('service_center'), mod: 'service_center', accent: 'text-[#06B6D4]' },
          { label: t('commandCenter.kpiEmergency'), value: `${formatNumber(kpis.openEmergencySims)} ${t('common.open')}`, sub: t('common.simulated'), mod: 'emergency', accent: 'text-[#F59E0B]' },
          { label: t('commandCenter.kpiContractors'), value: `${formatNumber(kpis.activeContractors)}`, sub: tModule('finance'), mod: 'finance', accent: 'text-[#2563EB]' },
        ].map((item) => (
          <button
            key={item.mod}
            type="button"
            onClick={() => onNavigateModule(item.mod)}
            className="text-left p-4 rounded-xl border border-slate-700/80 bg-[#101C3A] hover:border-slate-500 transition-colors"
          >
            <p className="text-xs text-slate-400">{item.label}</p>
            <p className="text-lg font-bold font-mono text-white tabular-nums mt-1">{item.value}</p>
            <p className={`text-[11px] mt-0.5 ${item.accent}`}>{item.sub}</p>
          </button>
        ))}
      </div>

      {/* Department Performance & Ward Hotspots */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-slate-700/80 bg-[#101C3A] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">{t('commandCenter.hotspotsTitle')}</h3>
            <button type="button" onClick={() => onNavigateModule('ward_ranking')} className="text-xs font-medium text-[#06B6D4] hover:underline">
              {tModule('ward_ranking')}
            </button>
          </div>
          <div className="space-y-3">
            {data.wardHotspots.map((w) => (
              <div key={w.ward} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-100">{tWard(w.ward)}</span>
                  <span className="font-mono tabular-nums text-slate-400">
                    {formatNumber(w.active)} {t('common.active')} / {formatNumber(w.total)} ({formatNumber(w.critical)} {t('priorities.high')})
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#2563EB] to-[#06B6D4] rounded-full"
                    style={{ width: `${Math.max(6, Math.round((w.total / maxWardTotal) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {data.departmentPerformance && (
          <div className="rounded-2xl border border-slate-700/80 bg-[#101C3A] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">{t('commandCenter.deptSlaTitle')}</h3>
              <button type="button" onClick={() => onNavigateModule('departments')} className="text-xs font-medium text-[#06B6D4] hover:underline">
                {t('common.departments')}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/5 text-slate-300">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">{t('common.department')}</th>
                    <th className="py-2.5 px-3 font-semibold text-right">{t('common.sla')}</th>
                    <th className="py-2.5 px-3 font-semibold text-right">{t('common.resolved')}</th>
                    <th className="py-2.5 px-4 font-semibold text-right">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {data.departmentPerformance.slice(0, 7).map((d) => (
                    <tr key={d.id} className="hover:bg-white/5">
                      <td className="py-2.5 px-4 font-medium text-white">{tDept(d.name)}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-400">{formatNumber(d.slaHours)}h</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-200">{formatNumber(d.resolved)}/{formatNumber(d.total)}</td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold text-[#10B981] tabular-nums">{formatNumber(d.efficiencyPct)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* AI Predictive Analytics */}
      <div className="rounded-2xl border border-slate-700/80 bg-[#101C3A] p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#2563EB]/20 border border-[#2563EB]/40 text-[#06B6D4] flex items-center justify-center shrink-0">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">{t('commandCenter.forecastTitle')}</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {t('ai.advisoryNotice')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={horizonDays}
              onChange={(e) => setHorizonDays(Number(e.target.value))}
              className="px-3 py-2 rounded-xl border border-slate-700 bg-[#0A1328] text-xs text-slate-100"
            >
              <option value={7}>7d</option>
              <option value={14}>14d</option>
              <option value={30}>30d</option>
              <option value={60}>60d</option>
            </select>
            <button
              type="button"
              onClick={handleRunForecast}
              disabled={forecastLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
            >
              <Brain className="w-3.5 h-3.5" />
              {forecastLoading ? t('ai.analyzing') : t('commandCenter.forecastBtn')}
            </button>
          </div>
        </div>

        {forecastError && (
          <div className="text-xs text-red-300 bg-red-950/50 border border-red-900 rounded-xl px-4 py-3">{forecastError}</div>
        )}

        {forecast && (
          <div className="space-y-4 pt-4 border-t border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-white">{forecast.headline}</p>
              <span className="text-xs font-semibold text-[#F59E0B]">
                Overall Risk: {humanizeLabel(forecast.overallRiskLevel)}
              </span>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              {forecast.predictedHotspots.map((h, i) => (
                <div key={`${h.ward}-${i}`} className="p-4 rounded-xl border border-slate-700 bg-[#0A1328] space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#EF4444]" />
                      {h.ward}
                    </span>
                    <span className="font-mono font-semibold text-[#F59E0B] tabular-nums">Risk {Math.round(h.riskScore)}/100</span>
                  </div>
                  <p className="text-xs text-[#06B6D4]">{h.category} · {h.expectedVolumeChange}</p>
                  <p className="text-xs text-slate-300 leading-relaxed">{h.reasoning}</p>
                </div>
              ))}
            </div>
            <div className="grid lg:grid-cols-2 gap-4">
              <div className="space-y-2">
                {forecast.slaRisks.map((s, i) => (
                  <div key={`${s.department}-${i}`} className="p-3 rounded-xl border border-slate-700 bg-[#0A1328] text-xs">
                    <p className="font-semibold text-white">{s.department}</p>
                    <p className="text-slate-300 mt-0.5">{s.riskSummary}</p>
                    <p className="text-[#10B981] mt-1">Action: {s.recommendedAction}</p>
                  </div>
                ))}
              </div>
              <ul className="space-y-2">
                {forecast.resourceRecommendations.map((rec, i) => (
                  <li key={i} className="flex items-start gap-2 p-3 rounded-xl border border-slate-700 bg-[#0A1328] text-xs text-slate-200">
                    <ClipboardCheck className="w-4 h-4 text-[#06B6D4] shrink-0 mt-0.5" />
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-[11px] text-slate-400 italic">{forecast.disclaimer}</p>
          </div>
        )}
      </div>

      {/* SLA Breach Watchlist */}
      {data.slaWatchlist.length > 0 && (
        <div className="rounded-2xl border border-red-900/80 bg-[#101C3A] overflow-hidden">
          <div className="px-5 py-3.5 bg-red-950/40 border-b border-red-900/60 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-red-200">{t('commandCenter.watchlistTitle')}</h3>
            <span className="text-xs font-mono text-red-300 tabular-nums">{formatNumber(data.slaWatchlist.length)}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/5 text-slate-300">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">{t('complaints.trackingId')}</th>
                  <th className="py-2.5 px-4 font-semibold">{t('common.title')}</th>
                  <th className="py-2.5 px-4 font-semibold">{t('common.department')}</th>
                  <th className="py-2.5 px-4 font-semibold">{t('common.ward')}</th>
                  <th className="py-2.5 px-4 font-semibold">{t('common.status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {data.slaWatchlist.map((c) => (
                  <tr key={c.id} className="hover:bg-white/5">
                    <td className="py-2.5 px-4 font-mono text-slate-300 whitespace-nowrap">{c.trackingId}</td>
                    <td className="py-2.5 px-4 font-medium text-white">{c.title}</td>
                    <td className="py-2.5 px-4 text-slate-300">{tDept(c.departmentName)}</td>
                    <td className="py-2.5 px-4 text-slate-300">{tWard(c.ward)}</td>
                    <td className={`py-2.5 px-4 font-semibold ${c.escalated ? 'text-[#EF4444]' : 'text-[#F59E0B]'}`}>
                      {c.escalated ? t('complaints.escalated') : tStatus(c.status)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
