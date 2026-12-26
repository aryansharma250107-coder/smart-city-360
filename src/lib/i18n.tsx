import enLocale from '../locales/en.json';
import guLocale from '../locales/gu.json';
import hiLocale from '../locales/hi.json';
import { usePreferences, type AppLanguage } from './preferences.tsx';
import { humanizeLabel, type ModuleId, type UserRole } from './roles.ts';

type NestedDict = { [key: string]: string | string[] | NestedDict };

const LOCALES: Record<AppLanguage, NestedDict> = {
  en: enLocale as NestedDict,
  gu: guLocale as NestedDict,
  hi: hiLocale as NestedDict,
};

const BCP47_MAP: Record<AppLanguage, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  gu: 'gu-IN',
};

// Backward-compatible flat key aliases so existing calls continue working seamlessly
const LEGACY_ALIASES: Record<string, string> = {
  brand_name: 'brand.name',
  brand_sub: 'brand.sub',
  nav_overview: 'nav.overview',
  nav_track: 'nav.track',
  nav_services: 'nav.services',
  nav_map: 'nav.map',
  nav_facilities: 'nav.facilities',
  nav_open_data: 'nav.openData',
  nav_contact: 'nav.contact',
  action_report: 'nav.report',
  action_sign_in: 'nav.signIn',
  action_workspace: 'nav.workspace',
  action_command_center: 'nav.commandCenter',
  hero_kicker: 'hero.kicker',
  hero_title: 'hero.title',
  hero_subtitle: 'hero.subtitle',
  hero_cta_primary: 'hero.ctaPrimary',
  hero_cta_secondary: 'hero.ctaSecondary',
  hero_cta_qr: 'hero.ctaQr',
  prefs_title: 'prefs.title',
  prefs_language: 'prefs.language',
  prefs_theme: 'prefs.theme',
  prefs_dark: 'prefs.dark',
  prefs_light: 'prefs.light',
  prefs_text_size: 'prefs.textSize',
  prefs_contrast: 'prefs.contrast',
  prefs_bandwidth: 'prefs.bandwidth',
  prefs_bandwidth_hint: 'prefs.bandwidthHint',
  prefs_reset: 'prefs.reset',
  btn_save: 'common.saveChanges',
  btn_submit: 'common.submit',
  btn_cancel: 'common.cancel',
  btn_refresh: 'common.refresh',
  btn_export_csv: 'common.exportCsv',
  btn_export_pdf: 'common.exportPdf',
  btn_run_sla: 'commandCenter.runSla',
  btn_predict: 'commandCenter.forecastBtn',
  status_loading: 'common.loading',
  status_empty: 'common.empty',
};

const warnedMissing = new Set<string>();

function resolveNested(obj: NestedDict, path: string): string | string[] | undefined {
  const parts = path.split('.');
  let cur: unknown = obj;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  if (typeof cur === 'string' || Array.isArray(cur)) return cur;
  return undefined;
}

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars[k] ?? `{{${k}}}`));
}

export function translate(
  language: AppLanguage,
  rawKey: string,
  varsOrFallback?: Record<string, string | number> | string,
): string {
  const key = LEGACY_ALIASES[rawKey] ?? rawKey;
  const fallback = typeof varsOrFallback === 'string' ? varsOrFallback : undefined;
  const vars = typeof varsOrFallback === 'object' ? varsOrFallback : undefined;

  const localized = resolveNested(LOCALES[language] ?? LOCALES.en, key);
  if (typeof localized === 'string') return interpolate(localized, vars);

  const enVal = resolveNested(LOCALES.en, key);
  if (import.meta.env.DEV) {
    const warnId = `${language}:${key}`;
    if (!warnedMissing.has(warnId)) {
      warnedMissing.add(warnId);
      if (enVal !== undefined) {
        console.warn(`[i18n] Missing "${language}" translation for key "${key}" — falling back to English.`);
      } else if (!fallback) {
        console.warn(`[i18n] Unknown translation key "${key}".`);
      }
    }
  }

  if (typeof enVal === 'string') return interpolate(enVal, vars);
  return fallback ?? key;
}

export function translateArray(language: AppLanguage, key: string): string[] {
  const localized = resolveNested(LOCALES[language] ?? LOCALES.en, key);
  if (Array.isArray(localized)) return localized;
  const enVal = resolveNested(LOCALES.en, key);
  if (Array.isArray(enVal)) return enVal;
  return [];
}

export const LANGUAGE_OPTIONS: { id: AppLanguage; label: string; short: string }[] = [
  { id: 'en', label: 'English', short: 'EN' },
  { id: 'gu', label: 'ગુજરાતી', short: 'ગુ' },
  { id: 'hi', label: 'हिन्दी', short: 'हि' },
];

export function useT() {
  const { language } = usePreferences();
  return (key: string, varsOrFallback?: Record<string, string | number> | string): string =>
    translate(language, key, varsOrFallback);
}

export function useI18n() {
  const { language, setLanguage } = usePreferences();
  const locale = BCP47_MAP[language] ?? 'en-IN';

  const t = (key: string, varsOrFallback?: Record<string, string | number> | string): string =>
    translate(language, key, varsOrFallback);

  const tList = (key: string): string[] => translateArray(language, key);

  const tStatus = (status: string): string => {
    if (!status) return '';
    const norm = status.toLowerCase().replace(/[\s-]+/g, '_');
    const found = resolveNested(LOCALES[language] ?? LOCALES.en, `statuses.${norm}`);
    if (typeof found === 'string') return found;
    const enFound = resolveNested(LOCALES.en, `statuses.${norm}`);
    if (typeof enFound === 'string') return enFound;
    return humanizeLabel(status);
  };

  const tPriority = (priority: string): string => {
    if (!priority) return '';
    const norm = priority.toLowerCase();
    const found = resolveNested(LOCALES[language] ?? LOCALES.en, `priorities.${norm}`);
    if (typeof found === 'string') return found;
    return tStatus(priority);
  };

  const tRole = (role: UserRole | string): string =>
    translate(language, `roles.${role}.label`, humanizeLabel(String(role)));

  const tRoleShort = (role: UserRole | string): string =>
    translate(language, `roles.${role}.short`, humanizeLabel(String(role)));

  const tRoleSummary = (role: UserRole | string): string =>
    translate(language, `roles.${role}.summary`, '');

  const tModule = (moduleId: ModuleId | string): string =>
    translate(language, `modules.${moduleId}`, humanizeLabel(String(moduleId)));

  const tGroup = (group: string): string =>
    translate(language, `groups.${group}`, group);

  const tDept = (deptName: string): string => {
    if (!deptName) return '';
    const found = resolveNested(LOCALES[language] ?? LOCALES.en, `departments.${deptName}`);
    if (typeof found === 'string') return found;
    return deptName;
  };

  const tDeptCategory = (cat: string): string => {
    if (!cat) return '';
    const found = resolveNested(LOCALES[language] ?? LOCALES.en, `deptCategories.${cat}`);
    if (typeof found === 'string') return found;
    return cat;
  };

  const tCategory = (cat: string): string => {
    if (!cat) return '';
    const found = resolveNested(LOCALES[language] ?? LOCALES.en, `complaintCategories.${cat}`);
    if (typeof found === 'string') return found;
    const ann = resolveNested(LOCALES[language] ?? LOCALES.en, `annCategories.${cat}`);
    if (typeof ann === 'string') return ann;
    const sch = resolveNested(LOCALES[language] ?? LOCALES.en, `schemeCategories.${cat}`);
    if (typeof sch === 'string') return sch;
    return humanizeLabel(cat);
  };

  const tWard = (ward: string): string => {
    if (!ward) return '';
    const found = resolveNested(LOCALES[language] ?? LOCALES.en, `wards.${ward}`);
    if (typeof found === 'string') return found;
    return ward;
  };

  const formatNumber = (value: number): string =>
    new Intl.NumberFormat(locale).format(value);

  const formatDate = (value: string | Date | number): string => {
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return String(value ?? '');
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(d);
  };

  const formatDateTime = (value: string | Date | number): string => {
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return String(value ?? '');
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  };

  const formatCurrencyLocal = (amount: number): string =>
    new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(amount);

  return {
    language,
    setLanguage,
    locale,
    t,
    tList,
    tStatus,
    tPriority,
    tRole,
    tRoleShort,
    tRoleSummary,
    tModule,
    tGroup,
    tDept,
    tDeptCategory,
    tCategory,
    tWard,
    formatNumber,
    formatDate,
    formatDateTime,
    formatCurrencyLocal,
  };
}
