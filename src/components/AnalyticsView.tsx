import { useEffect, useState } from 'react';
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
import { Download, FileSpreadsheet } from 'lucide-react';
import { exportToExcelReport, exportToPdfReport } from '../lib/exportUtils.ts';
import { useI18n } from '../lib/i18n.tsx';
import { usePreferences } from '../lib/preferences.tsx';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

interface AnalyticsData {
  byStatus: Record<string, number>;
  byDepartment: Record<string, { total: number; resolved: number; critical: number }>;
  byWard: Record<string, number>;
  byPriority: Record<string, number>;
  budgets: { department: string; allocated: number; utilized: number; committed: number }[];
  workers: { name: string; department: string; attendanceRate: number; tasksCompleted: number }[];
  wasteSummary: { routeCode: string; ward: string; compliance: number; recycledTons: number }[];
  avgRating: number;
  totalFeedbacks: number;
}

export function AnalyticsView() {
  const { t, tDept, tStatus, formatCurrencyLocal, formatNumber } = useI18n();
  const { darkMode } = usePreferences();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/analytics')
      .then((res) => {
        if (!res.ok) throw new Error(t('analytics.error'));
        return res.json();
      })
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : t('analytics.error')))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-8 text-sm text-slate-500 dark:text-slate-400">{t('analytics.loading')}</div>;
  }
  if (error || !data) {
    return (
      <div className="p-4 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl">
        {error || t('analytics.error')}
      </div>
    );
  }

  const deptNames = Object.keys(data.byDepartment);
  const statusLabels = Object.keys(data.byStatus);
  const tickColor = darkMode ? '#94A3B8' : '#475569';
  const gridColor = darkMode ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.06)';

  const exportPdf = () => {
    exportToPdfReport({
      title: t('analytics.title'),
      subtitle: `${t('analytics.ratingSummary')}: ${data.avgRating}/5 (${data.totalFeedbacks})`,
      columns: [t('common.department'), t('common.total'), t('common.resolved'), t('priorities.critical')],
      rows: deptNames.map((name) => [
        tDept(name),
        data.byDepartment[name].total,
        data.byDepartment[name].resolved,
        data.byDepartment[name].critical,
      ]),
      filename: 'smartcity360-performance-report',
    });
  };

  const exportExcel = () => {
    exportToExcelReport({
      sheetName: t('common.reports'),
      columns: [t('common.department'), t('common.total'), t('common.resolved'), t('priorities.critical')],
      rows: deptNames.map((name) => [
        tDept(name),
        data.byDepartment[name].total,
        data.byDepartment[name].resolved,
        data.byDepartment[name].critical,
      ]),
      filename: 'smartcity360-performance-report',
    });
  };

  return (
    <div className="space-y-6 sc-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#101C3A] dark:text-white font-display tracking-tight">
            {t('analytics.title')}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            {t('analytics.subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#101C3A] dark:bg-[#2563EB] text-white rounded-xl hover:bg-[#192A52] dark:hover:bg-blue-700 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            {t('common.exportPdf')}
          </button>
          <button
            type="button"
            onClick={exportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white dark:bg-[#101C3A] text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-white/10 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#10B981]" />
            {t('common.exportExcel')}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-white/10 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-[#101C3A] dark:text-white mb-4">
            {t('analytics.deptChartTitle')}
          </h3>
          <div className="h-[280px]">
            <Bar
              data={{
                labels: deptNames.map((n) => tDept(n)),
                datasets: [
                  {
                    label: t('common.total'),
                    data: deptNames.map((n) => data.byDepartment[n].total),
                    backgroundColor: '#2563EB',
                    borderRadius: 6,
                  },
                  {
                    label: t('common.resolved'),
                    data: deptNames.map((n) => data.byDepartment[n].resolved),
                    backgroundColor: '#10B981',
                    borderRadius: 6,
                  },
                ],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom', labels: { color: tickColor } } },
                scales: {
                  x: { ticks: { color: tickColor, font: { size: 10 } }, grid: { display: false } },
                  y: { beginAtZero: true, ticks: { precision: 0, color: tickColor }, grid: { color: gridColor } },
                },
              }}
            />
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-white/10 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-[#101C3A] dark:text-white mb-4">
            {t('analytics.statusChartTitle')}
          </h3>
          <div className="h-[280px] flex items-center justify-center">
            <Doughnut
              data={{
                labels: statusLabels.map(tStatus),
                datasets: [
                  {
                    data: statusLabels.map((s) => data.byStatus[s]),
                    backgroundColor: ['#F59E0B', '#2563EB', '#06B6D4', '#101C3A', '#10B981', '#6366F1', '#64748B'],
                    borderWidth: 0,
                  },
                ],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 }, color: tickColor } },
                },
              }}
            />
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-white/10 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-[#101C3A] dark:text-white mb-4">
            {t('analytics.budgetChartTitle')}
          </h3>
          <div className="h-[260px]">
            <Bar
              data={{
                labels: data.budgets.map((b) => tDept(b.department)),
                datasets: [
                  {
                    label: t('analytics.allocated'),
                    data: data.budgets.map((b) => b.allocated),
                    backgroundColor: darkMode ? '#334155' : '#CBD5E1',
                    borderRadius: 6,
                  },
                  {
                    label: t('analytics.utilized'),
                    data: data.budgets.map((b) => b.utilized),
                    backgroundColor: '#2563EB',
                    borderRadius: 6,
                  },
                ],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom', labels: { color: tickColor } } },
                scales: {
                  x: { ticks: { color: tickColor, font: { size: 10 } }, grid: { display: false } },
                  y: { ticks: { color: tickColor }, grid: { color: gridColor } },
                },
              }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-white/10 rounded-2xl p-5 overflow-x-auto">
          <h3 className="text-sm font-semibold text-[#101C3A] dark:text-white mb-3">
            {t('analytics.workerTitle')}
          </h3>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 text-left">
                <th className="py-2 pr-3 font-medium">{t('common.name')}</th>
                <th className="py-2 pr-3 font-medium">{t('common.department')}</th>
                <th className="py-2 pr-3 font-medium text-right">{t('statuses.present')} %</th>
                <th className="py-2 font-medium text-right">{t('statuses.completed')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {data.workers.map((w) => (
                <tr key={w.name}>
                  <td className="py-2.5 pr-3 font-medium text-[#1E293B] dark:text-white">{w.name}</td>
                  <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{tDept(w.department)}</td>
                  <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#10B981]">
                    {formatNumber(w.attendanceRate)}%
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-[#1E293B] dark:text-white">
                    {formatNumber(w.tasksCompleted)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{t('analytics.allocated')}</span>
            <span className="font-mono font-semibold text-[#101C3A] dark:text-white tabular-nums">
              {formatCurrencyLocal(data.budgets.reduce((s, b) => s + b.allocated, 0))}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
