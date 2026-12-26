import { useEffect, useState, type FormEvent } from 'react';
import { ShieldAlert, Plus, Check, X, Trash2, MapPin, Upload } from 'lucide-react';
import { authFetch, optionalAuthFetch } from '../lib/firebase.ts';
import { CITY_CENTER, WARDS, formatCurrency, humanizeLabel, statusColorClasses } from '../lib/roles.ts';
import { ContractorsPanel, RewardsLeaderboard } from './SmartCityModulesV2.tsx';

interface CommonProps {
  isAuthenticated: boolean;
  onRequireSignIn: () => void;
  departments: { id: number; name: string; code: string }[];
  notify: (msg: string, isError?: boolean) => void;
}

export function WasteModule({ isAuthenticated, onRequireSignIn, notify }: CommonProps) {
  const [routes, setRoutes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    routeCode: '',
    ward: WARDS[0],
    zoneName: '',
    scheduleDays: 'Mon, Wed, Fri',
    pickupWindow: '06:30 – 09:00',
    vehicleNumber: '',
    driverName: '',
    segregationCompliance: 85,
    recycledTonsMonthly: 20,
  });

  const load = () => {
    setLoading(true);
    fetch('/api/operations/waste')
      .then((r) => r.json())
      .then((d) => setRoutes(d.routes ?? []))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const updateStatus = async (id: number, status: string) => {
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch(`/api/operations/waste/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      notify(`Waste route marked ${humanizeLabel(status)}.`);
      load();
    } else {
      notify('Failed to update route.', true);
    }
  };

  const addRoute = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch('/api/operations/waste', {
      method: 'POST',
      body: JSON.stringify({
        ...form,
        segregationCompliance: Number(form.segregationCompliance),
        recycledTonsMonthly: Number(form.recycledTonsMonthly),
      }),
    });
    if (res.ok) {
      notify('Collection route added.');
      setShowAdd(false);
      load();
    } else {
      const d = await res.json();
      notify(d.error || 'Could not add route.', true);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B192C] font-display">Waste Management &amp; Recycling</h2>
          <p className="text-xs text-slate-600 mt-0.5">EV fleet collection routes, pickup schedules, segregation compliance, and tonnage</p>
        </div>
        <button type="button" onClick={() => setShowAdd((v) => !v)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF]">
          <Plus className="w-3.5 h-3.5" /> Add Route
        </button>
      </div>

      {showAdd && (
        <form onSubmit={addRoute} className="bg-white border border-slate-200 rounded-xl p-5 grid sm:grid-cols-3 gap-3">
          <input required placeholder="Route Code (e.g. WR-701)" value={form.routeCode} onChange={(e) => setForm({ ...form, routeCode: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <select value={form.ward} onChange={(e) => setForm({ ...form, ward: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">{WARDS.map((w) => <option key={w}>{w}</option>)}</select>
          <input required placeholder="Zone Name" value={form.zoneName} onChange={(e) => setForm({ ...form, zoneName: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required placeholder="Vehicle (e.g. EV-WM-15)" value={form.vehicleNumber} onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required placeholder="Driver Name" value={form.driverName} onChange={(e) => setForm({ ...form, driverName: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required placeholder="Schedule Days" value={form.scheduleDays} onChange={(e) => setForm({ ...form, scheduleDays: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs text-slate-600">Cancel</button>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-[#0B192C] text-white rounded-lg">Save Route</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 text-left bg-slate-50">
              <th className="py-3 px-4 font-medium">Route</th>
              <th className="py-3 px-4 font-medium">Ward &amp; Zone</th>
              <th className="py-3 px-4 font-medium">Schedule</th>
              <th className="py-3 px-4 font-medium">Vehicle / Driver</th>
              <th className="py-3 px-4 font-medium text-right">Segregation</th>
              <th className="py-3 px-4 font-medium text-right">Recycled/Mo</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={8} className="p-6 text-center text-slate-500">Loading routes...</td></tr>
            ) : routes.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50/70">
                <td className="py-3 px-4 font-mono font-semibold text-slate-900">{r.routeCode}</td>
                <td className="py-3 px-4"><p className="font-medium text-slate-900">{r.zoneName}</p><p className="text-slate-500">{r.ward}</p></td>
                <td className="py-3 px-4 text-slate-700"><p>{r.scheduleDays}</p><p className="text-slate-500 font-mono">{r.pickupWindow}</p></td>
                <td className="py-3 px-4"><p className="font-mono text-slate-800">{r.vehicleNumber}</p><p className="text-slate-500">{r.driverName}</p></td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">{r.segregationCompliance}%</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">{r.recycledTonsMonthly} t</td>
                <td className={`py-3 px-4 font-semibold ${statusColorClasses(r.status)}`}>{humanizeLabel(r.status)}</td>
                <td className="py-3 px-4 text-right">
                  <select value={r.status} onChange={(e) => updateStatus(r.id, e.target.value)} className="px-2 py-1 text-xs border border-slate-300 rounded bg-white">
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                    <option value="delayed">Delayed</option>
                    <option value="maintenance">Maintenance</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function WaterModule({ isAuthenticated, onRequireSignIn, notify }: CommonProps) {
  const [schedules, setSchedules] = useState<any[]>([]);
  const load = () => fetch('/api/operations/water').then((r) => r.json()).then((d) => setSchedules(d.schedules ?? []));
  useEffect(() => { load(); }, []);

  const updatePressure = async (id: number, pressureStatus: string) => {
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch(`/api/operations/water/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ pressureStatus }),
    });
    if (res.ok) {
      notify('Water pressure status updated.');
      load();
    } else notify('Failed to update water schedule.', true);
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#0B192C] font-display">Water Supply &amp; Quality Monitoring</h2>
        <p className="text-xs text-slate-600 mt-0.5">Ward distribution slots, pressure health, pH, turbidity, TDS, and residual chlorine logs</p>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        {schedules.map((s) => (
          <div key={s.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">{s.ward} · {s.lastTestedAt}</p>
                <h3 className="text-base font-semibold text-slate-900 mt-0.5">{s.zoneName}</h3>
              </div>
              <select
                value={s.pressureStatus}
                onChange={(e) => updatePressure(s.id, e.target.value)}
                className={`text-xs font-semibold border border-slate-200 rounded-md px-2 py-1 bg-slate-50 ${statusColorClasses(s.pressureStatus)}`}
              >
                <option value="nominal">Nominal</option>
                <option value="low_pressure">Low Pressure</option>
                <option value="outage">Outage</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs border-y border-slate-100 py-3">
              <div><span className="text-slate-500">Morning Slot</span><p className="font-mono font-medium text-slate-900 mt-0.5">{s.morningSlot}</p></div>
              <div><span className="text-slate-500">Evening Slot</span><p className="font-mono font-medium text-slate-900 mt-0.5">{s.eveningSlot}</p></div>
            </div>
            <div className="grid grid-cols-4 gap-2 text-xs font-mono tabular-nums">
              <div><span className="text-slate-400 font-sans">pH</span><p className="font-semibold text-slate-900">{s.qualityPh}</p></div>
              <div><span className="text-slate-400 font-sans">Turbidity</span><p className="font-semibold text-slate-900">{s.turbidityNtu} NTU</p></div>
              <div><span className="text-slate-400 font-sans">TDS</span><p className="font-semibold text-slate-900">{s.tdsPpm} ppm</p></div>
              <div><span className="text-slate-400 font-sans">Chlorine</span><p className="font-semibold text-slate-900">{s.chlorineMgL} mg/L</p></div>
            </div>
            {s.outageNotice && <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-2.5">{s.outageNotice}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function InfrastructureModule({ isAuthenticated, onRequireSignIn, departments, notify }: CommonProps) {
  const [projects, setProjects] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    projectCode: '',
    title: '',
    category: 'road',
    departmentId: departments[0]?.id ?? 1,
    ward: WARDS[0],
    contractor: '',
    budgetAllocated: 500000,
    startDate: '2027-01-10',
    targetDate: '2027-08-30',
  });

  const load = () => fetch('/api/operations/infrastructure').then((r) => r.json()).then((d) => setProjects(d.projects ?? []));
  useEffect(() => { load(); }, []);

  const createProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch('/api/operations/infrastructure', {
      method: 'POST',
      body: JSON.stringify({ ...form, departmentId: Number(form.departmentId), budgetAllocated: Number(form.budgetAllocated) }),
    });
    if (res.ok) {
      notify('Infrastructure project created.');
      setShowAdd(false);
      load();
    } else notify('Could not create project.', true);
  };

  const advance = async (p: any, progressPercent: number) => {
    if (!isAuthenticated) return onRequireSignIn();
    const status = progressPercent >= 100 ? 'completed' : progressPercent > 0 ? 'in_progress' : 'planned';
    const res = await authFetch(`/api/operations/infrastructure/${p.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ progressPercent, status }),
    });
    if (res.ok) {
      notify(`Updated ${p.projectCode} to ${progressPercent}%.`);
      load();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B192C] font-display">Roads &amp; Capital Infrastructure</h2>
          <p className="text-xs text-slate-600 mt-0.5">Ongoing public works, contractors, budgets, and completion tracking</p>
        </div>
        <button type="button" onClick={() => setShowAdd((v) => !v)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF]">
          <Plus className="w-3.5 h-3.5" /> New Project
        </button>
      </div>

      {showAdd && (
        <form onSubmit={createProject} className="bg-white border border-slate-200 rounded-xl p-5 grid sm:grid-cols-3 gap-3">
          <input required placeholder="Code (INF-2027-01)" value={form.projectCode} onChange={(e) => setForm({ ...form, projectCode: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required placeholder="Project Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
            <option value="road">Road</option><option value="drainage">Drainage</option><option value="bridge">Bridge</option><option value="streetlight">Streetlight</option><option value="public_building">Public Building</option>
          </select>
          <select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: Number(e.target.value) })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
          <input required placeholder="Contractor" value={form.contractor} onChange={(e) => setForm({ ...form, contractor: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required type="number" placeholder="Budget ($)" value={form.budgetAllocated} onChange={(e) => setForm({ ...form, budgetAllocated: Number(e.target.value) })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs text-slate-600">Cancel</button>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-[#0B192C] text-white rounded-lg">Create Project</button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {projects.map((p) => (
          <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500 font-mono">{p.projectCode} · {humanizeLabel(p.category)} · {p.ward}</p>
                <h3 className="text-base font-semibold text-slate-900 mt-0.5">{p.title}</h3>
                <p className="text-xs text-slate-600 mt-1">Contractor: {p.contractor} · {p.departmentName} · Target {p.targetDate}</p>
              </div>
              <div className="text-right">
                <p className={`text-xs font-semibold ${statusColorClasses(p.status)}`}>{humanizeLabel(p.status)}</p>
                <p className="text-xs font-mono tabular-nums text-slate-700 mt-1">{formatCurrency(p.budgetSpent)} / {formatCurrency(p.budgetAllocated)}</p>
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Physical Completion</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">{p.progressPercent}%</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-[#1D4ED8] transition-all" style={{ width: `${p.progressPercent}%` }} />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => advance(p, Math.min(100, p.progressPercent + 10))} className="text-xs font-medium text-[#1D4ED8] hover:underline">+10% progress</button>
                {p.progressPercent < 100 && <button type="button" onClick={() => advance(p, 100)} className="text-xs font-medium text-emerald-700 hover:underline">Mark complete</button>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ElectricityModule({ isAuthenticated, onRequireSignIn, notify }: CommonProps) {
  const [lights, setLights] = useState<any[]>([]);
  const load = () => fetch('/api/operations/electricity').then((r) => r.json()).then((d) => setLights(d.streetlights ?? []));
  useEffect(() => { load(); }, []);

  const setStatus = async (id: number, status: string) => {
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch(`/api/operations/electricity/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    if (res.ok) { notify(`Pole status updated to ${humanizeLabel(status)}.`); load(); }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#0B192C] font-display">Electricity &amp; Smart Streetlight Grid</h2>
        <p className="text-xs text-slate-600 mt-0.5">Pole inventory, LED wattage, maintenance schedules, and outage tracking</p>
      </div>
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 text-left bg-slate-50">
              <th className="py-3 px-4 font-medium">Pole Code</th>
              <th className="py-3 px-4 font-medium">Road &amp; Ward</th>
              <th className="py-3 px-4 font-medium">Fixture</th>
              <th className="py-3 px-4 font-medium">Last Inspected</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Update</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {lights.map((l) => (
              <tr key={l.id}>
                <td className="py-3 px-4 font-mono font-semibold text-slate-900">{l.poleCode}</td>
                <td className="py-3 px-4"><p className="font-medium text-slate-900">{l.roadName}</p><p className="text-slate-500">{l.ward}</p></td>
                <td className="py-3 px-4 text-slate-700 font-mono">{l.type} · {l.wattage}W</td>
                <td className="py-3 px-4 font-mono text-slate-500">{l.lastInspectedAt}</td>
                <td className={`py-3 px-4 font-semibold ${statusColorClasses(l.status)}`}>{humanizeLabel(l.status)}</td>
                <td className="py-3 px-4 text-right">
                  <select value={l.status} onChange={(e) => setStatus(l.id, e.target.value)} className="px-2 py-1 text-xs border border-slate-300 rounded bg-white">
                    <option value="operational">Operational</option>
                    <option value="faulty">Faulty</option>
                    <option value="maintenance">Maintenance</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function HealthModule({ isAuthenticated, onRequireSignIn, notify }: CommonProps) {
  const [records, setRecords] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ recordType: 'mosquito_control', title: '', ward: WARDS[0], location: '', scheduledDate: '2027-01-12', officerName: '', summary: '' });
  const load = () => fetch('/api/operations/health').then((r) => r.json()).then((d) => setRecords(d.records ?? []));
  useEffect(() => { load(); }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch('/api/operations/health', { method: 'POST', body: JSON.stringify(form) });
    if (res.ok) { notify('Public health activity scheduled.'); setShowAdd(false); load(); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B192C] font-display">Public Health &amp; Sanitation</h2>
          <p className="text-xs text-slate-600 mt-0.5">Food hygiene inspections, vector control drives, and community health camps</p>
        </div>
        <button type="button" onClick={() => setShowAdd((v) => !v)} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg"><Plus className="w-3.5 h-3.5" /> Schedule Drive</button>
      </div>
      {showAdd && (
        <form onSubmit={submit} className="bg-white border border-slate-200 rounded-xl p-5 grid sm:grid-cols-2 gap-3">
          <select value={form.recordType} onChange={(e) => setForm({ ...form, recordType: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
            <option value="inspection">Inspection</option><option value="sanitation">Sanitation</option><option value="mosquito_control">Mosquito Control</option><option value="health_camp">Health Camp</option>
          </select>
          <input required placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required placeholder="Assigned Officer" value={form.officerName} onChange={(e) => setForm({ ...form, officerName: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required type="date" value={form.scheduledDate} onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <select value={form.ward} onChange={(e) => setForm({ ...form, ward: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">{WARDS.map((w) => <option key={w}>{w}</option>)}</select>
          <textarea required placeholder="Summary & scope" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <div className="sm:col-span-2 flex justify-end gap-2"><button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs">Cancel</button><button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-[#0B192C] text-white rounded-lg">Save</button></div>
        </form>
      )}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {records.map((r) => (
          <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <p className={`text-xs font-semibold ${statusColorClasses(r.status)}`}>{humanizeLabel(r.recordType)} · {humanizeLabel(r.status)}</p>
            <h3 className="text-sm font-semibold text-slate-900">{r.title}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{r.summary}</p>
            <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">{r.ward} · {r.scheduledDate} · {r.officerName}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TrafficModule({ isAuthenticated, onRequireSignIn, notify }: CommonProps) {
  const [incidents, setIncidents] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [incidentType, setIncidentType] = useState('blockage');
  const [severity, setSeverity] = useState('medium');
  const [ward, setWard] = useState(WARDS[0]);
  const load = () => fetch('/api/operations/traffic').then((r) => r.json()).then((d) => setIncidents(d.incidents ?? []));
  useEffect(() => { load(); }, []);

  const report = async (e: FormEvent) => {
    e.preventDefault();
    const res = await optionalAuthFetch('/api/operations/traffic', {
      method: 'POST',
      body: JSON.stringify({ title, location, incidentType, severity, ward }),
    });
    if (res.ok) { notify('Traffic incident logged.'); setTitle(''); setLocation(''); load(); }
  };

  const update = async (id: number, status: string) => {
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch(`/api/operations/traffic/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    if (res.ok) { notify('Incident status updated.'); load(); }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#0B192C] font-display">Traffic &amp; Transportation</h2>
        <p className="text-xs text-slate-600 mt-0.5">Road blockages, junction signal faults, parking enforcement, and congestion tracking</p>
      </div>
      <form onSubmit={report} className="bg-white border border-slate-200 rounded-xl p-4 grid sm:grid-cols-5 gap-3">
        <input required placeholder="Incident description" value={title} onChange={(e) => setTitle(e.target.value)} className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <input required placeholder="Junction / Location" value={location} onChange={(e) => setLocation(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <select value={incidentType} onChange={(e) => setIncidentType(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
          <option value="blockage">Blockage</option><option value="congestion">Congestion</option><option value="signal_fault">Signal Fault</option><option value="parking">Parking</option><option value="transit_delay">Transit Delay</option>
        </select>
        <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg">Log Incident</button>
      </form>
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead><tr className="border-b border-slate-200 text-slate-500 text-left bg-slate-50"><th className="py-3 px-4 font-medium">Code</th><th className="py-3 px-4 font-medium">Incident</th><th className="py-3 px-4 font-medium">Location</th><th className="py-3 px-4 font-medium">Severity</th><th className="py-3 px-4 font-medium">Status</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {incidents.map((i) => (
              <tr key={i.id}>
                <td className="py-3 px-4 font-mono font-semibold text-slate-900">{i.incidentCode}</td>
                <td className="py-3 px-4"><p className="font-medium text-slate-900">{i.title}</p><p className="text-slate-500">{humanizeLabel(i.incidentType)}</p></td>
                <td className="py-3 px-4 text-slate-700">{i.location} · {i.ward}</td>
                <td className={`py-3 px-4 font-semibold ${statusColorClasses(i.severity)}`}>{humanizeLabel(i.severity)}</td>
                <td className="py-3 px-4">
                  <select value={i.status} onChange={(e) => update(i.id, e.target.value)} className="px-2 py-1 text-xs border border-slate-300 rounded bg-white">
                    <option value="reported">Reported</option><option value="managing">Managing</option><option value="cleared">Cleared</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function EmergencyModule({ isAuthenticated, onRequireSignIn, notify }: CommonProps) {
  const [requests, setRequests] = useState<any[]>([]);
  const [form, setForm] = useState({ emergencyType: 'hazard', severity: 'high', title: '', description: '', location: '', ward: WARDS[0], reporterName: '', reporterPhone: '' });
  const load = () => fetch('/api/emergency').then((r) => r.json()).then((d) => setRequests(d.requests ?? []));
  useEffect(() => { load(); }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await optionalAuthFetch('/api/emergency', { method: 'POST', body: JSON.stringify(form) });
    if (res.ok) {
      notify('Emergency request logged in coordination desk (simulation only).');
      setForm({ ...form, title: '', description: '', location: '' });
      load();
    } else notify('Could not log request.', true);
  };

  const updateStatus = async (id: number, status: string) => {
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch(`/api/emergency/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    if (res.ok) { notify('Emergency log status updated.'); load(); }
  };

  return (
    <div className="space-y-5">
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-900">
        <ShieldAlert className="w-5 h-5 shrink-0 text-amber-700 mt-0.5" />
        <div>
          <p className="font-semibold">Non-Operational Civic Simulation Notice</p>
          <p className="mt-0.5">SmartCity360 is not connected to live fire, police, or ambulance dispatch networks. For real life-safety emergencies, call your local authorized emergency helpline immediately (e.g. 911 / 112 / 101 / 108).</p>
        </div>
      </div>

      <form onSubmit={submit} className="bg-white border border-slate-200 rounded-xl p-5 grid sm:grid-cols-3 gap-3">
        <select value={form.emergencyType} onChange={(e) => setForm({ ...form, emergencyType: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
          <option value="fire">Fire Advisory</option><option value="ambulance">Medical Request Log</option><option value="hazard">Public Hazard</option><option value="rescue">Rescue Request Log</option><option value="flood">Flood / Waterlogging</option>
        </select>
        <input required placeholder="Short title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <input required placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <input required placeholder="Reporter name" value={form.reporterName} onChange={(e) => setForm({ ...form, reporterName: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <input required placeholder="Phone number" value={form.reporterPhone} onChange={(e) => setForm({ ...form, reporterPhone: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <textarea required placeholder="Describe situation for coordination log..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="sm:col-span-3 px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <div className="sm:col-span-3 flex justify-end"><button type="submit" className="px-4 py-2 text-xs font-semibold bg-red-700 text-white rounded-lg hover:bg-red-800">Log Demo Request</button></div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead><tr className="border-b border-slate-200 text-slate-500 text-left bg-slate-50"><th className="py-3 px-4 font-medium">Code</th><th className="py-3 px-4 font-medium">Type &amp; Summary</th><th className="py-3 px-4 font-medium">Location</th><th className="py-3 px-4 font-medium">Reporter</th><th className="py-3 px-4 font-medium">Status</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {requests.map((r) => (
              <tr key={r.id}>
                <td className="py-3 px-4 font-mono font-semibold text-red-700">{r.requestCode}</td>
                <td className="py-3 px-4"><p className="font-semibold text-slate-900">{r.title}</p><p className="text-slate-500">{humanizeLabel(r.emergencyType)} · {humanizeLabel(r.severity)}</p></td>
                <td className="py-3 px-4 text-slate-700">{r.location} · {r.ward}</td>
                <td className="py-3 px-4 text-slate-700">{r.reporterName} ({r.reporterPhone})</td>
                <td className="py-3 px-4">
                  <select value={r.status} onChange={(e) => updateStatus(r.id, e.target.value)} className="px-2 py-1 text-xs border border-slate-300 rounded bg-white">
                    <option value="logged">Logged</option><option value="acknowledged">Acknowledged</option><option value="dispatched_sim">Simulated Dispatch</option><option value="resolved">Resolved</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function FieldWorkersModule({ isAuthenticated, onRequireSignIn, departments, notify }: CommonProps) {
  const [data, setData] = useState<{ employees: any[]; tasks: any[]; attendance: any[] }>({ employees: [], tasks: [], attendance: [] });
  const [taskForm, setTaskForm] = useState({ employeeId: 0, departmentId: departments[0]?.id ?? 1, title: '', location: '', scheduledDate: new Date().toISOString().slice(0, 10) });
  const [supervisorNotes, setSupervisorNotes] = useState<Record<number, string>>({});
  const load = () => fetch('/api/field-workers').then((r) => r.json()).then((d) => {
    setData({ employees: d.employees ?? [], tasks: d.tasks ?? [], attendance: d.attendance ?? [] });
    if (!taskForm.employeeId && d.employees?.[0]) setTaskForm((f) => ({ ...f, employeeId: d.employees[0].id }));
  });
  useEffect(() => { load(); }, []);

  const assignTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch('/api/field-workers/tasks', { method: 'POST', body: JSON.stringify({ ...taskForm, employeeId: Number(taskForm.employeeId), departmentId: Number(taskForm.departmentId) }) });
    if (res.ok) { notify('Task assigned.'); setTaskForm({ ...taskForm, title: '', location: '' }); load(); }
  };

  const updateTask = async (id: number, status: string) => {
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch(`/api/field-workers/tasks/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    if (res.ok) { notify('Task status updated.'); load(); }
  };

  const checkIn = async (employeeId: number) => {
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch('/api/field-workers/attendance', { method: 'POST', body: JSON.stringify({ employeeId, status: 'present' }) });
    if (res.ok) { notify('Attendance checked in.'); load(); }
  };

  const gpsCheckInTask = async (taskId: number) => {
    if (!isAuthenticated) return onRequireSignIn();
    const sendCheckIn = async (lat: number, lng: number, note: string) => {
      const res = await authFetch(`/api/field-workers/tasks/${taskId}/checkin`, {
        method: 'POST',
        body: JSON.stringify({ lat, lng }),
      });
      if (res.ok) {
        notify(`GPS check-in saved (${lat.toFixed(4)}, ${lng.toFixed(4)})${note}.`);
        load();
      } else {
        const d = await res.json();
        notify(d.error || 'GPS check-in failed.', true);
      }
    };
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => sendCheckIn(pos.coords.latitude, pos.coords.longitude, ''),
        () => sendCheckIn(CITY_CENTER.lat, CITY_CENTER.lng, ' — simulated city center fallback'),
        { timeout: 5000 },
      );
    } else {
      await sendCheckIn(CITY_CENTER.lat, CITY_CENTER.lng, ' — simulated city center fallback');
    }
  };

  const uploadTaskPhoto = (taskId: number, kind: 'before' | 'after', file: File | null) => {
    if (!file) return;
    if (!isAuthenticated) return onRequireSignIn();
    if (file.size > 1_800_000) {
      notify('Photo must be under 1.8 MB.', true);
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result);
      const body = kind === 'before' ? { beforePhotoDataUrl: dataUrl } : { afterPhotoDataUrl: dataUrl };
      const res = await authFetch(`/api/field-workers/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      if (res.ok) {
        notify(`${kind === 'before' ? 'Before' : 'After'} work photo attached to task.`);
        load();
      } else {
        notify('Could not upload task photo.', true);
      }
    };
    reader.readAsDataURL(file);
  };

  const reviewTask = async (taskId: number, supervisorStatus: 'approved' | 'revision_requested') => {
    if (!isAuthenticated) return onRequireSignIn();
    const noteInput = supervisorNotes[taskId]?.trim() || (supervisorStatus === 'approved' ? 'Work verified and approved by supervisor.' : 'Please upload clearer verification photo and complete pending check.');
    const res = await authFetch(`/api/field-workers/tasks/${taskId}/supervisor-review`, {
      method: 'PATCH',
      body: JSON.stringify({ supervisorStatus, supervisorNote: noteInput }),
    });
    if (res.ok) {
      notify(supervisorStatus === 'approved' ? 'Task approved by supervisor.' : 'Revision requested from field worker.');
      setSupervisorNotes((prev) => ({ ...prev, [taskId]: '' }));
      load();
    } else {
      const d = await res.json();
      notify(d.error || 'Supervisor review failed.', true);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0B192C] dark:text-white font-display">Field Worker Operations, GPS Check-In &amp; Verification</h2>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">Employee rosters, daily attendance, GPS task check-ins, before/after photo proof, and supervisor approvals</p>
      </div>

      <form onSubmit={assignTask} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid sm:grid-cols-5 gap-3">
        <select value={taskForm.employeeId} onChange={(e) => setTaskForm({ ...taskForm, employeeId: Number(e.target.value) })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white">{data.employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.fullName}</option>)}</select>
        <input required placeholder="Task title" value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
        <input required placeholder="Location" value={taskForm.location} onChange={(e) => setTaskForm({ ...taskForm, location: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
        <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg">Assign Task</button>
      </form>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 font-semibold text-sm text-slate-900 dark:text-white">Active Work Orders</div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.tasks.map((t) => (
              <div key={t.id} className="p-4 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white">{t.title}</p>
                    <p className="text-slate-500 dark:text-slate-400">{t.employeeName} · {t.location} · {t.scheduledDate}</p>
                    {t.checkInAt && (
                      <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 mt-1">
                        GPS checked in ({Number(t.checkInLat).toFixed(4)}, {Number(t.checkInLng).toFixed(4)}) · {new Date(t.checkInAt).toLocaleString()}
                      </p>
                    )}
                    <p className={`text-[11px] font-semibold mt-1 ${statusColorClasses(t.supervisorStatus || 'pending_review')}`}>
                      Supervisor: {humanizeLabel(t.supervisorStatus || 'pending_review')}
                      {t.supervisorReviewedAt ? ` · ${new Date(t.supervisorReviewedAt).toLocaleDateString()}` : ''}
                    </p>
                    {t.supervisorNote && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 italic">Note: {t.supervisorNote}</p>
                    )}
                  </div>
                  <select value={t.status} onChange={(e) => updateTask(t.id, e.target.value)} className={`px-2 py-1 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-medium ${statusColorClasses(t.status)}`}>
                    <option value="pending">Pending</option><option value="in_progress">In Progress</option><option value="completed">Completed</option><option value="blocked">Blocked</option>
                  </select>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => gpsCheckInTask(t.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-[11px] font-medium hover:bg-blue-100"
                  >
                    <MapPin className="w-3 h-3" />
                    {t.checkInAt ? 'Update GPS Check-In' : 'GPS Check-In'}
                  </button>
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[11px] cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                    <Upload className="w-3 h-3" />
                    {t.beforePhotoDataUrl ? 'Before ✓' : 'Before Photo'}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadTaskPhoto(t.id, 'before', e.target.files?.[0] ?? null)} />
                  </label>
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[11px] cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                    <Upload className="w-3 h-3" />
                    {t.afterPhotoDataUrl ? 'After ✓' : 'After Photo'}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadTaskPhoto(t.id, 'after', e.target.files?.[0] ?? null)} />
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                  <input
                    value={supervisorNotes[t.id] ?? ''}
                    onChange={(e) => setSupervisorNotes((prev) => ({ ...prev, [t.id]: e.target.value }))}
                    placeholder="Supervisor review note (optional)..."
                    className="flex-1 min-w-[160px] px-2.5 py-1 text-[11px] border border-slate-200 dark:border-slate-700 rounded-md bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => reviewTask(t.id, 'approved')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-medium"
                  >
                    <Check className="w-3 h-3" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => reviewTask(t.id, 'revision_requested')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 text-[11px] font-medium"
                  >
                    <X className="w-3 h-3" /> Request Revision
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 font-semibold text-sm text-slate-900 dark:text-white">Staff Roster &amp; Shift Check-In</div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.employees.map((e) => (
              <div key={e.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{e.fullName}</p>
                  <p className="text-slate-500 dark:text-slate-400">{e.designation} · {e.departmentName}</p>
                </div>
                <button type="button" onClick={() => checkIn(e.id)} className="px-2.5 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-md whitespace-nowrap">
                  Check In
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SchemesModule({ isAuthenticated, onRequireSignIn, notify }: CommonProps) {
  const [data, setData] = useState<{ schemes: any[]; applications: any[] }>({ schemes: [], applications: [] });
  const load = () => fetch('/api/schemes').then((r) => r.json()).then((d) => setData({ schemes: d.schemes ?? [], applications: d.applications ?? [] }));
  useEffect(() => { load(); }, []);

  const review = async (id: number, status: string) => {
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch(`/api/schemes/applications/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    if (res.ok) { notify(`Application marked ${humanizeLabel(status)}.`); load(); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0B192C] font-display">Government Schemes &amp; Applications</h2>
        <p className="text-xs text-slate-600 mt-0.5">Active citizen benefit programs and officer application verification queue</p>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        {data.schemes.map((s) => (
          <div key={s.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
            <p className="text-xs text-slate-500 font-mono">{s.schemeCode} · {s.departmentName} · Due {s.deadlineDate}</p>
            <h3 className="text-base font-semibold text-slate-900">{s.title}</h3>
            <p className="text-xs text-slate-700">{s.benefitSummary}</p>
            <p className="text-xs text-slate-500">Eligibility: {s.eligibility}</p>
          </div>
        ))}
      </div>
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-100 font-semibold text-sm text-slate-900">Submitted Applications</div>
        <table className="w-full text-xs">
          <thead><tr className="border-b border-slate-200 text-slate-500 text-left bg-slate-50"><th className="py-3 px-4 font-medium">Code</th><th className="py-3 px-4 font-medium">Applicant</th><th className="py-3 px-4 font-medium">Scheme</th><th className="py-3 px-4 font-medium">Status</th><th className="py-3 px-4 font-medium text-right">Review</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {data.applications.map((a) => (
              <tr key={a.id}>
                <td className="py-3 px-4 font-mono font-semibold text-slate-900">{a.applicationCode}</td>
                <td className="py-3 px-4"><p className="font-medium text-slate-900">{a.applicantName}</p><p className="text-slate-500">{a.ward}</p></td>
                <td className="py-3 px-4 text-slate-700">{a.schemeTitle}</td>
                <td className={`py-3 px-4 font-semibold ${statusColorClasses(a.status)}`}>{humanizeLabel(a.status)}</td>
                <td className="py-3 px-4 text-right space-x-1">
                  <button type="button" onClick={() => review(a.id, 'approved')} className="p-1.5 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100" title="Approve"><Check className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => review(a.id, 'rejected')} className="p-1.5 rounded bg-red-50 text-red-700 hover:bg-red-100" title="Reject"><X className="w-3.5 h-3.5" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AnnouncementsModule({ isAuthenticated, onRequireSignIn, notify }: CommonProps) {
  const [items, setItems] = useState<any[]>([]);
  const [form, setForm] = useState({ title: '', category: 'city_notice', severity: 'info', targetWard: 'All Wards', body: '', isPinned: false });
  const load = () => fetch('/api/announcements').then((r) => r.json()).then((d) => setItems(d.announcements ?? []));
  useEffect(() => { load(); }, []);

  const publish = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch('/api/announcements', { method: 'POST', body: JSON.stringify(form) });
    if (res.ok) { notify('Announcement published.'); setForm({ ...form, title: '', body: '' }); load(); }
  };

  const remove = async (id: number) => {
    if (!isAuthenticated) return onRequireSignIn();
    await authFetch(`/api/announcements/${id}`, { method: 'DELETE' });
    notify('Announcement deleted.');
    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#0B192C] font-display">Public Announcements &amp; Alerts</h2>
        <p className="text-xs text-slate-600 mt-0.5">Targeted civic notices, emergency advisories, and event updates</p>
      </div>
      <form onSubmit={publish} className="bg-white border border-slate-200 rounded-xl p-5 grid sm:grid-cols-3 gap-3">
        <input required placeholder="Announcement title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
          <option value="info">Info</option><option value="warning">Warning</option><option value="critical">Critical</option>
        </select>
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
          <option value="city_notice">City Notice</option><option value="department">Department Update</option><option value="emergency_alert">Emergency Alert</option><option value="scheme">Scheme Notice</option><option value="event">Public Event</option>
        </select>
        <select value={form.targetWard} onChange={(e) => setForm({ ...form, targetWard: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
          <option>All Wards</option>{WARDS.map((w) => <option key={w}>{w}</option>)}
        </select>
        <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg">Publish Notice</button>
        <textarea required placeholder="Notice details..." value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="sm:col-span-3 px-3 py-2 text-sm border border-slate-300 rounded-lg" rows={2} />
      </form>
      <div className="space-y-3">
        {items.map((a) => (
          <div key={a.id} className="bg-white border border-slate-200 rounded-xl p-4 flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className={`text-xs font-semibold ${statusColorClasses(a.severity)}`}>{humanizeLabel(a.category)} · {a.targetWard} · {a.publishedBy}</p>
              <h3 className="text-sm font-semibold text-slate-900">{a.title}</h3>
              <p className="text-xs text-slate-600">{a.body}</p>
            </div>
            <button type="button" onClick={() => remove(a.id)} className="p-1.5 text-slate-400 hover:text-red-700"><Trash2 className="w-4 h-4" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FinanceModule({ isAuthenticated, onRequireSignIn, departments, notify }: CommonProps) {
  const [data, setData] = useState<{ budgets: any[]; expenses: any[] }>({ budgets: [], expenses: [] });
  const [expForm, setExpForm] = useState({ departmentId: departments[0]?.id ?? 1, description: '', vendor: '', amount: 25000, expenseDate: new Date().toISOString().slice(0, 10) });
  const load = () => fetch('/api/finance').then((r) => r.json()).then((d) => setData({ budgets: d.budgets ?? [], expenses: d.expenses ?? [] }));
  useEffect(() => { load(); }, []);

  const submitExpense = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch('/api/finance/expenses', { method: 'POST', body: JSON.stringify({ ...expForm, departmentId: Number(expForm.departmentId), amount: Number(expForm.amount) }) });
    if (res.ok) { notify('Expense submitted for approval.'); setExpForm({ ...expForm, description: '', vendor: '' }); load(); }
  };

  const reviewExpense = async (id: number, status: 'approved' | 'rejected') => {
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch(`/api/finance/expenses/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    if (res.ok) { notify(`Expense ${status}.`); load(); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0B192C] font-display">Municipal Finance &amp; Budget Control</h2>
        <p className="text-xs text-slate-600 mt-0.5">FY 2026-27 department allocations, utilization tracking, and vendor expense approvals</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.budgets.map((b) => {
          const pct = b.allocatedAmount > 0 ? Math.round((b.utilizedAmount / b.allocatedAmount) * 100) : 0;
          return (
            <div key={b.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
              <p className="text-xs text-slate-500">{b.fiscalYear}</p>
              <h3 className="text-sm font-semibold text-slate-900">{b.departmentName}</h3>
              <p className="text-lg font-bold font-mono tabular-nums text-[#0B192C]">{formatCurrency(b.utilizedAmount)} <span className="text-xs font-normal text-slate-500">/ {formatCurrency(b.allocatedAmount)}</span></p>
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-[#0B192C]" style={{ width: `${Math.min(100, pct)}%` }} /></div>
              <p className="text-xs font-mono text-slate-500 tabular-nums">{pct}% utilized · {formatCurrency(b.committedAmount)} committed</p>
            </div>
          );
        })}
      </div>

      <form onSubmit={submitExpense} className="bg-white border border-slate-200 rounded-xl p-4 grid sm:grid-cols-5 gap-3">
        <select value={expForm.departmentId} onChange={(e) => setExpForm({ ...expForm, departmentId: Number(e.target.value) })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        <input required placeholder="Expense description" value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <input required placeholder="Vendor" value={expForm.vendor} onChange={(e) => setExpForm({ ...expForm, vendor: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <input required type="number" placeholder="Amount ($)" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: Number(e.target.value) })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg">Request Expense</button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead><tr className="border-b border-slate-200 text-slate-500 text-left bg-slate-50"><th className="py-3 px-4 font-medium">Description</th><th className="py-3 px-4 font-medium">Department</th><th className="py-3 px-4 font-medium">Vendor</th><th className="py-3 px-4 font-medium text-right">Amount</th><th className="py-3 px-4 font-medium">Status</th><th className="py-3 px-4 font-medium text-right">Action</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {data.expenses.map((ex) => (
              <tr key={ex.id}>
                <td className="py-3 px-4 font-medium text-slate-900">{ex.description}</td>
                <td className="py-3 px-4 text-slate-600">{ex.departmentName}</td>
                <td className="py-3 px-4 text-slate-600">{ex.vendor}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">{formatCurrency(ex.amount)}</td>
                <td className={`py-3 px-4 font-semibold ${statusColorClasses(ex.status)}`}>{humanizeLabel(ex.status)}</td>
                <td className="py-3 px-4 text-right space-x-1">
                  {ex.status === 'pending' && (
                    <>
                      <button type="button" onClick={() => reviewExpense(ex.id, 'approved')} className="p-1.5 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100"><Check className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => reviewExpense(ex.id, 'rejected')} className="p-1.5 rounded bg-red-50 text-red-700 hover:bg-red-100"><X className="w-3.5 h-3.5" /></button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ContractorsPanel authFetch={authFetch} isStaff={isAuthenticated} />
    </div>
  );
}

export function FeedbackModule({ departments, notify }: CommonProps) {
  const [items, setItems] = useState<any[]>([]);
  const [form, setForm] = useState({ citizenName: '', departmentId: departments[0]?.id ?? 1, rating: 5, category: 'Service Quality', comment: '' });
  const load = () => fetch('/api/feedback').then((r) => r.json()).then((d) => setItems(d.feedbacks ?? []));
  useEffect(() => { load(); }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, departmentId: Number(form.departmentId), rating: Number(form.rating) }) });
    if (res.ok) { notify('Thank you for rating municipal services.'); setForm({ ...form, comment: '' }); load(); }
  };

  return (
    <div className="space-y-5">
      <div><h2 className="text-xl font-bold text-[#0B192C] font-display">Citizen Feedback &amp; Service Ratings</h2></div>
      <form onSubmit={submit} className="bg-white border border-slate-200 rounded-xl p-5 grid sm:grid-cols-4 gap-3">
        <input required placeholder="Your name" value={form.citizenName} onChange={(e) => setForm({ ...form, citizenName: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: Number(e.target.value) })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        <select value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} / 5 Stars</option>)}</select>
        <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg">Submit Rating</button>
        <textarea required placeholder="Share feedback or suggestion..." value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} className="sm:col-span-4 px-3 py-2 text-sm border border-slate-300 rounded-lg" rows={2} />
      </form>
      <div className="grid md:grid-cols-2 gap-4">
        {items.map((f) => (
          <div key={f.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
            <div className="flex justify-between text-xs"><span className="font-semibold text-slate-900">{f.citizenName} · {f.departmentName}</span><span className="font-mono font-semibold text-amber-700">{f.rating}.0 / 5</span></div>
            <p className="text-xs text-slate-600">{f.comment}</p>
          </div>
        ))}
      </div>

      <RewardsLeaderboard />
    </div>
  );
}

export function CitizenProfileModule({ isAuthenticated, onRequireSignIn, notify }: CommonProps) {
  const [form, setForm] = useState({ fullName: '', phone: '', ward: WARDS[0], address: '', nationalIdRef: '', pincode: '', familyMembers: 1, documentSummary: '' });
  const [status, setStatus] = useState('');

  useEffect(() => {
    if (!isAuthenticated) return;
    authFetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => {
        setForm({
          fullName: d.user?.fullName ?? '',
          phone: d.user?.phone ?? '',
          ward: d.user?.ward ?? WARDS[0],
          address: d.user?.address ?? '',
          nationalIdRef: d.citizenProfile?.nationalIdRef ?? '',
          pincode: d.citizenProfile?.pincode ?? '',
          familyMembers: d.citizenProfile?.familyMembers ?? 1,
          documentSummary: d.citizenProfile?.documentSummary ?? '',
        });
        setStatus(d.citizenProfile?.verificationStatus ?? 'pending');
      });
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
        <p className="text-base font-semibold text-slate-900">Sign in to manage your Citizen Profile</p>
        <p className="text-xs text-slate-600">Maintain address, ward verification, family size, and service history records.</p>
        <button type="button" onClick={onRequireSignIn} className="px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg">Sign In with Google</button>
      </div>
    );
  }

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/citizen/profile', {
      method: 'PATCH',
      body: JSON.stringify({ ...form, familyMembers: Number(form.familyMembers) }),
    });
    if (res.ok) notify('Citizen profile saved to PostgreSQL.');
    else notify('Failed to update profile.', true);
  };

  return (
    <form onSubmit={save} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#0B192C] font-display">Citizen Profile &amp; Verification</h2>
          <p className="text-xs text-slate-600 mt-0.5">Verification Status: <span className={`font-semibold ${statusColorClasses(status)}`}>{humanizeLabel(status || 'pending')}</span></p>
        </div>
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <select value={form.ward} onChange={(e) => setForm({ ...form, ward: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">{WARDS.map((w) => <option key={w}>{w}</option>)}</select>
        <input placeholder="Postal / PIN Code" value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <input placeholder="National / Civic ID Reference" value={form.nationalIdRef} onChange={(e) => setForm({ ...form, nationalIdRef: e.target.value })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <input type="number" min={1} placeholder="Household Members" value={form.familyMembers} onChange={(e) => setForm({ ...form, familyMembers: Number(e.target.value) })} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
      </div>
      <input placeholder="Residential Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
      <textarea placeholder="Supporting document reference summary" value={form.documentSummary} onChange={(e) => setForm({ ...form, documentSummary: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" rows={2} />
      <button type="submit" className="px-5 py-2 text-sm font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF]">Save Profile</button>
    </form>
  );
}

export function AdminModule({ isAuthenticated, onRequireSignIn, notify }: CommonProps) {
  const [data, setData] = useState<{ users: any[]; auditLogs: any[]; contactMessages: any[] }>({ users: [], auditLogs: [], contactMessages: [] });
  const load = () => {
    if (!isAuthenticated) return;
    authFetch('/api/admin/overview').then((r) => r.json()).then((d) => setData({ users: d.users ?? [], auditLogs: d.auditLogs ?? [], contactMessages: d.contactMessages ?? [] }));
  };
  useEffect(load, [isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
        <p className="text-base font-semibold text-slate-900">Sign in required for Super Admin controls</p>
        <p className="text-xs text-slate-600">User verification, contact inbox, and system audit logs are protected.</p>
        <button type="button" onClick={onRequireSignIn} className="px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg">Sign In</button>
      </div>
    );
  }

  const toggleVerify = async (id: number, current: boolean) => {
    const res = await authFetch(`/api/admin/users/${id}/verify`, { method: 'PATCH', body: JSON.stringify({ idVerified: !current }) });
    if (res.ok) { notify('User verification status updated.'); load(); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0B192C] font-display">Super Admin Control &amp; Audit Logs</h2>
        <p className="text-xs text-slate-600 mt-0.5">Registered accounts, citizen verification, public inquiries, and immutable activity ledger</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-100 font-semibold text-sm text-slate-900">Registered Users ({data.users.length})</div>
        <table className="w-full text-xs">
          <thead><tr className="border-b border-slate-200 text-slate-500 text-left bg-slate-50"><th className="py-2.5 px-4">User</th><th className="py-2.5 px-4">Active Role</th><th className="py-2.5 px-4">Verified</th><th className="py-2.5 px-4 text-right">Action</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {data.users.map((u) => (
              <tr key={u.id}>
                <td className="py-2.5 px-4"><p className="font-medium text-slate-900">{u.fullName}</p><p className="text-slate-500 font-mono">{u.email}</p></td>
                <td className="py-2.5 px-4 text-slate-700">{humanizeLabel(u.role)}</td>
                <td className={`py-2.5 px-4 font-semibold ${u.idVerified ? 'text-emerald-700' : 'text-amber-700'}`}>{u.idVerified ? 'Verified' : 'Pending'}</td>
                <td className="py-2.5 px-4 text-right">
                  <button type="button" onClick={() => toggleVerify(u.id, u.idVerified)} className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 rounded">{u.idVerified ? 'Revoke' : 'Verify'}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-100 font-semibold text-sm text-slate-900">System Audit Trail</div>
        <table className="w-full text-xs">
          <thead><tr className="border-b border-slate-200 text-slate-500 text-left bg-slate-50"><th className="py-2.5 px-4">Time</th><th className="py-2.5 px-4">Actor</th><th className="py-2.5 px-4">Action</th><th className="py-2.5 px-4">Details</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {data.auditLogs.map((log) => (
              <tr key={log.id}>
                <td className="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">{new Date(log.createdAt).toLocaleString()}</td>
                <td className="py-2.5 px-4 text-slate-700">{log.actorEmail} <span className="text-slate-400">({humanizeLabel(log.actorRole)})</span></td>
                <td className="py-2.5 px-4 font-mono text-slate-900">{log.action}</td>
                <td className="py-2.5 px-4 text-slate-600">{log.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
