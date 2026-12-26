import { useEffect, useState, type FormEvent } from 'react';
import {
  Globe2,
  Trophy,
  Clock,
  RefreshCw,
  Plus,
  Download,
  FileSpreadsheet,
  BellRing,
  ShieldCheck,
  DatabaseBackup,
  Activity,
  AlertTriangle,
  FileJson2,
  CheckCircle2,
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { authFetch } from '../lib/firebase.ts';
import { formatCurrency, humanizeLabel, statusColorClasses } from '../lib/roles.ts';
import { exportRowsToCsv, exportToExcelReport, exportToPdfReport } from '../lib/exportUtils.ts';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

interface EnterpriseCommonProps {
  isAuthenticated: boolean;
  onRequireSignIn: () => void;
  notify: (msg: string, isError?: boolean) => void;
}

// =======================================
// 1. MULTI-CITY MANAGEMENT MODULE
// =======================================
export function MultiCityModule({ isAuthenticated, onRequireSignIn, notify }: EnterpriseCommonProps) {
  const [cities, setCities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCityForm, setShowCityForm] = useState(false);
  const [showZoneForm, setShowZoneForm] = useState(false);
  const [cityForm, setCityForm] = useState({
    code: '',
    name: '',
    stateRegion: '',
    country: 'India',
    adminName: '',
    adminEmail: '',
    population: 450000,
    areaSqKm: 110,
    annualBudget: 32000000,
    slaTargetPercent: 90,
    cleanlinessIndex: 82,
  });
  const [zoneForm, setZoneForm] = useState({
    cityId: 0,
    zoneCode: '',
    name: '',
    wardLabel: '',
    zoneAdminName: '',
    zoneAdminEmail: '',
    population: 80000,
    areaSqKm: 18,
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/cities');
      const data = await res.json();
      setCities(data.cities ?? []);
      if (!zoneForm.cityId && data.cities?.[0]?.id) {
        setZoneForm((z) => ({ ...z, cityId: data.cities[0].id }));
      }
    } catch {
      notify('Could not load multi-city directory.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createCity = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch('/api/cities', {
      method: 'POST',
      body: JSON.stringify({
        ...cityForm,
        population: Number(cityForm.population),
        areaSqKm: Number(cityForm.areaSqKm),
        annualBudget: Number(cityForm.annualBudget),
        slaTargetPercent: Number(cityForm.slaTargetPercent),
        cleanlinessIndex: Number(cityForm.cleanlinessIndex),
      }),
    });
    if (res.ok) {
      notify('Municipality added to multi-city registry.');
      setShowCityForm(false);
      setCityForm({ ...cityForm, code: '', name: '', stateRegion: '', adminName: '', adminEmail: '' });
      load();
    } else {
      const d = await res.json();
      notify(d.error || 'Could not register city.', true);
    }
  };

  const createZone = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch('/api/cities/zones', {
      method: 'POST',
      body: JSON.stringify({
        ...zoneForm,
        cityId: Number(zoneForm.cityId),
        population: Number(zoneForm.population),
        areaSqKm: Number(zoneForm.areaSqKm),
      }),
    });
    if (res.ok) {
      notify('Zone / ward added.');
      setShowZoneForm(false);
      setZoneForm({ ...zoneForm, zoneCode: '', name: '', wardLabel: '', zoneAdminName: '', zoneAdminEmail: '' });
      load();
    } else {
      const d = await res.json();
      notify(d.error || 'Could not add zone.', true);
    }
  };

  const totalPop = cities.reduce((s, c) => s + Number(c.population || 0), 0);
  const totalBudget = cities.reduce((s, c) => s + Number(c.annualBudget || 0), 0);
  const totalZones = cities.reduce((s, c) => s + Number(c.zoneCount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B192C] dark:text-white font-display flex items-center gap-2">
            <Globe2 className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
            Multi-City &amp; Zone Management
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Federated municipal registry, city-level administrators, zone assignments, and cross-city performance benchmarking
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowZoneForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Plus className="w-3.5 h-3.5" /> Add Zone
          </button>
          <button
            type="button"
            onClick={() => setShowCityForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF]"
          >
            <Plus className="w-3.5 h-3.5" /> Register City
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Managed Cities</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0B192C] dark:text-white mt-1">{cities.length}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Zones &amp; Wards</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#1D4ED8] dark:text-blue-400 mt-1">{totalZones}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Combined Population</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0B192C] dark:text-white mt-1">{(totalPop / 1_000_000).toFixed(2)}M</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Annual Budgets</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">{formatCurrency(totalBudget)}</p>
        </div>
      </div>

      {showCityForm && (
        <form onSubmit={createCity} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid sm:grid-cols-3 gap-3">
          <input required placeholder="City Code (e.g. CTY-AHM)" value={cityForm.code} onChange={(e) => setCityForm({ ...cityForm, code: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required placeholder="Municipality Name" value={cityForm.name} onChange={(e) => setCityForm({ ...cityForm, name: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required placeholder="State / Region" value={cityForm.stateRegion} onChange={(e) => setCityForm({ ...cityForm, stateRegion: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required placeholder="City Admin Name" value={cityForm.adminName} onChange={(e) => setCityForm({ ...cityForm, adminName: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required type="email" placeholder="Admin Email" value={cityForm.adminEmail} onChange={(e) => setCityForm({ ...cityForm, adminEmail: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required type="number" placeholder="Population" value={cityForm.population} onChange={(e) => setCityForm({ ...cityForm, population: Number(e.target.value) })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required type="number" placeholder="Area sq km" value={cityForm.areaSqKm} onChange={(e) => setCityForm({ ...cityForm, areaSqKm: Number(e.target.value) })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required type="number" placeholder="Annual Budget ($)" value={cityForm.annualBudget} onChange={(e) => setCityForm({ ...cityForm, annualBudget: Number(e.target.value) })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required type="number" min={0} max={100} placeholder="Cleanliness Index" value={cityForm.cleanlinessIndex} onChange={(e) => setCityForm({ ...cityForm, cleanlinessIndex: Number(e.target.value) })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowCityForm(false)} className="px-3 py-1.5 text-xs text-slate-500">Cancel</button>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-[#0B192C] dark:bg-blue-600 text-white rounded-lg">Save City</button>
          </div>
        </form>
      )}

      {showZoneForm && (
        <form onSubmit={createZone} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid sm:grid-cols-3 gap-3">
          <select value={zoneForm.cityId} onChange={(e) => setZoneForm({ ...zoneForm, cityId: Number(e.target.value) })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
            {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input required placeholder="Zone Code (ZN-01)" value={zoneForm.zoneCode} onChange={(e) => setZoneForm({ ...zoneForm, zoneCode: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required placeholder="Zone Name" value={zoneForm.name} onChange={(e) => setZoneForm({ ...zoneForm, name: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required placeholder="Ward Label" value={zoneForm.wardLabel} onChange={(e) => setZoneForm({ ...zoneForm, wardLabel: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required placeholder="Zone Admin Name" value={zoneForm.zoneAdminName} onChange={(e) => setZoneForm({ ...zoneForm, zoneAdminName: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <input required type="email" placeholder="Zone Admin Email" value={zoneForm.zoneAdminEmail} onChange={(e) => setZoneForm({ ...zoneForm, zoneAdminEmail: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowZoneForm(false)} className="px-3 py-1.5 text-xs text-slate-500">Cancel</button>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-[#0B192C] dark:bg-blue-600 text-white rounded-lg">Save Zone</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">Loading cities...</div>
      ) : (
        <>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">Cross-City Cleanliness vs. SLA Target Benchmarking</h3>
            <div className="h-60">
              <Bar
                data={{
                  labels: cities.map((c) => c.name.split(' ')[0]),
                  datasets: [
                    { label: 'Cleanliness Index', data: cities.map((c) => c.cleanlinessIndex), backgroundColor: '#059669' },
                    { label: 'SLA Target %', data: cities.map((c) => c.slaTargetPercent), backgroundColor: '#1D4ED8' },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  scales: { y: { min: 0, max: 100 } },
                }}
              />
            </div>
          </div>

          <div className="grid lg:grid-cols-3 gap-5">
            {cities.map((c) => (
              <div key={c.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{c.code} · {c.stateRegion}</p>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">{c.name}</h3>
                  </div>
                  {c.isPrimary && <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">Primary</span>}
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs border-y border-slate-100 dark:border-slate-800 py-3">
                  <div><span className="text-slate-500 dark:text-slate-400">Population</span><p className="font-mono font-semibold text-slate-900 dark:text-white">{Number(c.population).toLocaleString()}</p></div>
                  <div><span className="text-slate-500 dark:text-slate-400">Cleanliness</span><p className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">{c.cleanlinessIndex}/100</p></div>
                  <div><span className="text-slate-500 dark:text-slate-400">SLA Target</span><p className="font-mono font-semibold text-slate-900 dark:text-white">{c.slaTargetPercent}%</p></div>
                  <div><span className="text-slate-500 dark:text-slate-400">Satisfaction</span><p className="font-mono font-semibold text-amber-700 dark:text-amber-400">{c.satisfactionScore} / 5</p></div>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                  <p><strong>City Admin:</strong> {c.adminName}</p>
                  <p className="font-mono text-[11px] truncate">{c.adminEmail}</p>
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">Managed Zones ({c.zones?.length ?? 0})</p>
                  {(c.zones ?? []).map((z: any) => (
                    <div key={z.id} className="text-[11px] flex items-center justify-between text-slate-600 dark:text-slate-400">
                      <span className="truncate">{z.wardLabel} · {z.name}</span>
                      <span className="font-mono shrink-0 ml-2">{z.zoneAdminName}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// =======================================
// 2. SMART WARD RANKING MODULE
// =======================================
export function WardRankingModule({ isAuthenticated, onRequireSignIn, notify }: EnterpriseCommonProps) {
  const [rankings, setRankings] = useState<any[]>([]);
  const [period, setPeriod] = useState('');
  const [recalcLoading, setRecalcLoading] = useState(false);

  const load = async () => {
    const res = await fetch('/api/ward-rankings');
    const data = await res.json();
    setRankings(data.rankings ?? []);
    setPeriod(data.monthPeriod ?? '');
  };

  useEffect(() => {
    load();
  }, []);

  const recalculate = async () => {
    if (!isAuthenticated) return onRequireSignIn();
    setRecalcLoading(true);
    try {
      const res = await authFetch('/api/ward-rankings/recalculate', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Recalculation failed.');
      setRankings(data.rankings ?? []);
      setPeriod(data.monthPeriod ?? period);
      notify('Monthly ward rankings recalculated from live city metrics.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to recalculate.', true);
    } finally {
      setRecalcLoading(false);
    }
  };

  const cols = ['Rank', 'Ward', 'Cleanliness', 'Resolution', 'Infrastructure', 'Public Service', 'Satisfaction', 'Overall'];
  const exportData = rankings.map((r) => [
    `#${r.rankPosition}`,
    r.ward,
    r.cleanlinessScore,
    r.resolutionScore,
    r.infrastructureScore,
    r.publicServiceScore,
    r.satisfactionScore,
    r.overallScore,
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B192C] dark:text-white font-display flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            Smart Ward Rankings ({period || 'Current Month'})
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Composite leaderboard weighted across Cleanliness, Complaint Resolution, Infrastructure, Public Service &amp; Citizen Satisfaction
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportRowsToCsv(
                exportData.map((row) => Object.fromEntries(cols.map((col, idx) => [col, row[idx]]))),
                'ward-rankings.csv',
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 rounded-lg"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => exportToPdfReport({ title: 'SmartCity360 Monthly Ward Rankings', subtitle: `Period: ${period}`, columns: cols, rows: exportData, filename: 'ward-rankings' })}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 rounded-lg"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
          <button
            type="button"
            onClick={recalculate}
            disabled={recalcLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${recalcLoading ? 'animate-spin' : ''}`} />
            {recalcLoading ? 'Scoring...' : 'Recalculate Live Scores'}
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 text-left">
              <th className="py-3 px-4 font-medium">Rank</th>
              <th className="py-3 px-4 font-medium">Ward</th>
              <th className="py-3 px-4 font-medium text-right">Cleanliness</th>
              <th className="py-3 px-4 font-medium text-right">Resolution</th>
              <th className="py-3 px-4 font-medium text-right">Infrastructure</th>
              <th className="py-3 px-4 font-medium text-right">Public Service</th>
              <th className="py-3 px-4 font-medium text-right">Satisfaction</th>
              <th className="py-3 px-4 font-medium text-right">Overall</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rankings.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                <td className="py-3 px-4 font-mono font-bold text-[#0B192C] dark:text-white">#{r.rankPosition}</td>
                <td className="py-3 px-4">
                  <p className="font-semibold text-slate-900 dark:text-white">{r.ward}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{r.notes}</p>
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{r.cleanlinessScore}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">{r.resolutionScore}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">{r.infrastructureScore}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">{r.publicServiceScore}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">{r.satisfactionScore}</td>
                <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-[#1D4ED8] dark:text-blue-400">{r.overallScore}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// =======================================
// 3. SMART SLA ENGINE MODULE
// =======================================
export function SlaEngineModule({ isAuthenticated, onRequireSignIn, notify }: EnterpriseCommonProps) {
  const [rules, setRules] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<{ summary: any; overdue: any[]; atRisk: any[]; onTrack: any[] }>({
    summary: { totalOpen: 0, overdueCount: 0, atRiskCount: 0, onTrackCount: 0, totalResolved: 0, complianceRate: 100 },
    overdue: [],
    atRisk: [],
    onTrack: [],
  });
  const [running, setRunning] = useState(false);

  const load = async () => {
    const [rRes, aRes] = await Promise.all([fetch('/api/sla/rules'), fetch('/api/sla/alerts')]);
    const [rData, aData] = await Promise.all([rRes.json(), aRes.json()]);
    setRules(rData.rules ?? []);
    if (aData.summary) setAlerts(aData);
  };

  useEffect(() => {
    load();
  }, []);

  const updateRule = async (r: any, patch: Partial<any>) => {
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch('/api/sla/rules', {
      method: 'POST',
      body: JSON.stringify({
        id: r.id,
        departmentId: r.departmentId,
        priority: patch.priority ?? r.priority,
        targetHours: Number(patch.targetHours ?? r.targetHours),
        warningThresholdHours: Number(patch.warningThresholdHours ?? r.warningThresholdHours),
        escalateToRole: patch.escalateToRole ?? r.escalateToRole,
        reminderIntervalHours: Number(patch.reminderIntervalHours ?? r.reminderIntervalHours),
        autoEscalate: patch.autoEscalate ?? r.autoEscalate,
        isActive: patch.isActive ?? r.isActive,
      }),
    });
    if (res.ok) {
      notify(`Updated SLA rule for ${r.departmentName}.`);
      load();
    } else {
      notify('Could not update SLA rule.', true);
    }
  };

  const sendReminders = async () => {
    if (!isAuthenticated) return onRequireSignIn();
    setRunning(true);
    try {
      const res = await authFetch('/api/sla/send-reminders', { method: 'POST' });
      const data = await res.json();
      if (res.ok) notify(`Dispatched ${data.remindersSent} SLA reminder notification(s).`);
    } finally {
      setRunning(false);
    }
  };

  const runEscalationSweep = async () => {
    if (!isAuthenticated) return onRequireSignIn();
    setRunning(true);
    try {
      const res = await authFetch('/api/complaints/run-sla-escalation', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        notify(`Escalation sweep checked overdue tickets (${data.escalatedCount ?? 0} escalated).`);
        load();
      }
    } finally {
      setRunning(false);
    }
  };

  const exportSlaReport = () => {
    const rows = [...alerts.overdue, ...alerts.atRisk, ...alerts.onTrack].map((c) => [
      c.trackingId,
      c.departmentName,
      c.ward,
      c.priority,
      c.status,
      `${c.hoursLeft}h`,
    ]);
    exportToExcelReport({
      sheetName: 'SLA Performance',
      columns: ['Tracking ID', 'Department', 'Ward', 'Priority', 'Status', 'Hours Remaining'],
      rows,
      filename: 'smartcity360-sla-report',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B192C] dark:text-white font-display flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
            Smart SLA Engine &amp; Escalation Rules
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Department-specific deadlines, automatic reminder notifications, overdue escalation rules, and SLA compliance reports
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={exportSlaReport} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 rounded-lg">
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" /> Export SLA Excel
          </button>
          <button type="button" onClick={sendReminders} disabled={running} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50">
            <BellRing className="w-3.5 h-3.5" /> Send Reminders
          </button>
          <button type="button" onClick={runEscalationSweep} disabled={running} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-50">
            <AlertTriangle className="w-3.5 h-3.5" /> Run Escalation Sweep
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Compliance Rate</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">{alerts.summary.complianceRate}%</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Overdue Alerts</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400 mt-1">{alerts.summary.overdueCount}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">At-Risk (&le; 8h)</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1">{alerts.summary.atRiskCount}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">On-Track Open</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0B192C] dark:text-white mt-1">{alerts.summary.onTrackCount}</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-white">
            Department SLA Rule Matrix
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 text-left">
                <th className="py-2.5 px-4 font-medium">Department</th>
                <th className="py-2.5 px-3 font-medium">Deadline</th>
                <th className="py-2.5 px-3 font-medium">Warn Before</th>
                <th className="py-2.5 px-3 font-medium">Escalate To</th>
                <th className="py-2.5 px-3 font-medium">Auto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rules.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white">{r.departmentName}</td>
                  <td className="py-2.5 px-3">
                    <select
                      value={r.targetHours}
                      onChange={(e) => updateRule(r, { targetHours: Number(e.target.value) })}
                      className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                    >
                      {[4, 8, 12, 18, 24, 36, 48, 72].map((h) => <option key={h} value={h}>{h}h</option>)}
                    </select>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">{r.warningThresholdHours}h</td>
                  <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{humanizeLabel(r.escalateToRole)}</td>
                  <td className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => updateRule(r, { autoEscalate: !r.autoEscalate })}
                      className={`text-[11px] font-semibold ${r.autoEscalate ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'}`}
                    >
                      {r.autoEscalate ? 'ON' : 'OFF'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-white">
            Delayed &amp; At-Risk Complaint Alerts
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto sc-scrollbar">
            {[...alerts.overdue, ...alerts.atRisk].length === 0 ? (
              <div className="p-6 text-center text-xs text-emerald-700 dark:text-emerald-400 flex flex-col items-center gap-1.5">
                <CheckCircle2 className="w-6 h-6" />
                <span>All open complaints are currently within SLA thresholds.</span>
              </div>
            ) : (
              [...alerts.overdue, ...alerts.atRisk].map((c) => (
                <div key={c.id} className="p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">{c.trackingId}</span>
                    <span className={`font-mono font-bold ${c.hoursLeft < 0 ? 'text-red-700 dark:text-red-400' : 'text-amber-700 dark:text-amber-400'}`}>
                      {c.hoursLeft < 0 ? `${Math.abs(c.hoursLeft)}h overdue` : `${c.hoursLeft}h left`}
                    </span>
                  </div>
                  <p className="font-medium text-slate-800 dark:text-slate-200 truncate">{c.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{c.departmentName} · {c.ward} · {humanizeLabel(c.status)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// =======================================
// 4. ENTERPRISE API DOCS, BACKUPS, ERROR LOGS & JOBS
// =======================================
export function EnterpriseSystemModule({ isAuthenticated, onRequireSignIn, notify }: EnterpriseCommonProps) {
  const [tab, setTab] = useState<'openapi' | 'backups' | 'errors' | 'jobs'>('openapi');
  const [spec, setSpec] = useState<any | null>(null);
  const [backups, setBackups] = useState<any[]>([]);
  const [errorLogsList, setErrorLogsList] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [health, setHealth] = useState<any | null>(null);
  const [creatingBackup, setCreatingBackup] = useState(false);

  const loadPublic = async () => {
    const [sRes, hRes] = await Promise.all([fetch('/api/docs/openapi.json'), fetch('/api/health')]);
    setSpec(await sRes.json());
    setHealth(await hRes.json());
  };

  const loadProtected = async () => {
    if (!isAuthenticated) return;
    const [bRes, eRes, jRes] = await Promise.all([
      authFetch('/api/admin/backups'),
      authFetch('/api/admin/error-logs'),
      authFetch('/api/admin/jobs'),
    ]);
    if (bRes.ok) setBackups((await bRes.json()).backups ?? []);
    if (eRes.ok) setErrorLogsList((await eRes.json()).logs ?? []);
    if (jRes.ok) setJobs((await jRes.json()).jobs ?? []);
  };

  useEffect(() => {
    loadPublic();
    loadProtected();
  }, [isAuthenticated]);

  const createBackup = async () => {
    if (!isAuthenticated) return onRequireSignIn();
    setCreatingBackup(true);
    try {
      const res = await authFetch('/api/admin/backups', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Backup failed.');
      notify(`Snapshot ${data.backup.backupCode} created (${data.backup.rowCount} rows).`);
      loadProtected();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to create backup.', true);
    } finally {
      setCreatingBackup(false);
    }
  };

  const downloadBackup = async (b: any) => {
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch(`/api/admin/backups/${b.id}/download`);
    if (!res.ok) return notify('Download failed.', true);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${b.backupCode}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const endpoints = spec?.paths
    ? Object.entries(spec.paths).flatMap(([path, methods]: [string, any]) =>
        Object.entries(methods).map(([method, meta]: [string, any]) => ({
          path,
          method: method.toUpperCase(),
          summary: meta.summary ?? '',
          tag: meta.tags?.[0] ?? 'General',
          secured: Boolean(meta.security),
        })),
      )
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B192C] dark:text-white font-display flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
            Enterprise Ops, API Docs &amp; Resilience
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            OpenAPI 3.0 Swagger explorer, logical JSON database backups, server error logs, background jobs &amp; health probe
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
          {[
            { id: 'openapi', label: `OpenAPI (${endpoints.length})` },
            { id: 'backups', label: 'DB Backups' },
            { id: 'errors', label: 'Error Logs' },
            { id: 'jobs', label: 'Background Jobs' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'openapi' | 'backups' | 'errors' | 'jobs')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {health && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">API Status</p>
            <p className="text-lg font-bold text-emerald-700 dark:text-emerald-400 mt-1">{humanizeLabel(health.status)} · v{health.version}</p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Database</p>
            <p className="text-lg font-bold text-emerald-700 dark:text-emerald-400 mt-1">{humanizeLabel(health.database)}</p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Process Uptime</p>
            <p className="text-lg font-bold font-mono tabular-nums text-[#0B192C] dark:text-white mt-1">{health.uptimeSeconds}s</p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Security Headers</p>
            <p className="text-lg font-bold text-[#1D4ED8] dark:text-blue-400 mt-1">Enabled</p>
          </div>
        </div>
      )}

      {tab === 'openapi' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <FileJson2 className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
              Swagger / OpenAPI 3.0 Endpoint Catalog
            </span>
            <a
              href="/api/docs/openapi.json"
              target="_blank"
              rel="noreferrer"
              className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline"
            >
              Download openapi.json
            </a>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[480px] overflow-y-auto sc-scrollbar">
            {endpoints.map((ep, idx) => (
              <div key={`${ep.method}-${ep.path}-${idx}`} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`font-mono font-bold w-14 shrink-0 ${ep.method === 'GET' ? 'text-emerald-700 dark:text-emerald-400' : ep.method === 'POST' ? 'text-blue-700 dark:text-blue-400' : 'text-amber-700 dark:text-amber-400'}`}>
                    {ep.method}
                  </span>
                  <span className="font-mono text-slate-900 dark:text-white truncate">/api{ep.path}</span>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{ep.summary}</span>
                  {ep.secured && <span className="text-amber-700 dark:text-amber-400 font-semibold">Bearer Auth</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'backups' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Generates logical JSON snapshots of core governance tables stored inside PostgreSQL (excludes secrets &amp; raw binary blobs). For full production recovery, pair with Cloud SQL automated point-in-time backups.
            </p>
            <button
              type="button"
              onClick={createBackup}
              disabled={creatingBackup}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-50 whitespace-nowrap"
            >
              <DatabaseBackup className="w-3.5 h-3.5" />
              {creatingBackup ? 'Snapshotting...' : 'Create Backup Snapshot'}
            </button>
          </div>
          {!isAuthenticated ? (
            <div className="p-6 text-center text-xs text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
              Sign in as an authorized administrator to view or download backup snapshots.
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-slate-500 text-left">
                    <th className="py-2.5 px-4 font-medium">Backup Code</th>
                    <th className="py-2.5 px-4 font-medium">Tables / Rows</th>
                    <th className="py-2.5 px-4 font-medium">Size</th>
                    <th className="py-2.5 px-4 font-medium">Created By</th>
                    <th className="py-2.5 px-4 font-medium text-right">Download</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {backups.length === 0 ? (
                    <tr><td colSpan={5} className="p-6 text-center text-slate-500">No backup snapshots yet.</td></tr>
                  ) : backups.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 dark:text-white">{b.backupCode}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-700 dark:text-slate-300">{b.tableCount} tables · {b.rowCount} rows</td>
                      <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-400">{(b.sizeBytes / 1024).toFixed(1)} KB</td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{b.createdBy}</td>
                      <td className="py-2.5 px-4 text-right">
                        <button type="button" onClick={() => downloadBackup(b)} className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline">
                          Download JSON
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'errors' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          {!isAuthenticated ? (
            <p className="p-6 text-center text-xs text-slate-500">Sign in required to inspect server error logs.</p>
          ) : errorLogsList.length === 0 ? (
            <p className="p-6 text-center text-xs text-emerald-700 dark:text-emerald-400">No recorded server 5xx errors.</p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-slate-500 text-left">
                  <th className="py-2.5 px-4 font-medium">Method / Route</th>
                  <th className="py-2.5 px-4 font-medium">Code</th>
                  <th className="py-2.5 px-4 font-medium">Message</th>
                  <th className="py-2.5 px-4 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {errorLogsList.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 px-4 font-mono text-slate-900 dark:text-white">{l.method} {l.route}</td>
                    <td className="py-2.5 px-4 font-mono text-red-700 dark:text-red-400">{l.statusCode}</td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{l.message}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-400">{new Date(l.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'jobs' && (
        <div className="grid md:grid-cols-2 gap-4">
          {!isAuthenticated ? (
            <div className="md:col-span-2 p-6 text-center text-xs text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
              Sign in required to inspect background job telemetry.
            </div>
          ) : jobs.map((j) => (
            <div key={j.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
                  {j.name}
                </p>
                <span className={`font-semibold ${statusColorClasses(j.status === 'healthy' ? 'active' : 'delayed')}`}>
                  {humanizeLabel(j.status)}
                </span>
              </div>
              <p className="text-slate-500 dark:text-slate-400">Schedule: {j.interval}</p>
              <p className="font-mono text-slate-700 dark:text-slate-300">Runs completed: {j.runsCompleted} · Last overdue count: {j.lastOverdueCount}</p>
              <p className="text-[11px] text-slate-400">Last run: {j.lastRunAt ? new Date(j.lastRunAt).toLocaleString() : 'Pending'}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
