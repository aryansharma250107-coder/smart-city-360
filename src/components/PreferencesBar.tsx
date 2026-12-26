import { useEffect, useRef, useState } from 'react';
import {
  Moon,
  Sun,
  SlidersHorizontal,
  RotateCcw,
  WifiOff,
  Eye,
  Type,
  Globe,
  ChevronDown,
  Check,
} from 'lucide-react';
import { usePreferences, type FontScale } from '../lib/preferences.tsx';
import { LANGUAGE_OPTIONS, useI18n } from '../lib/i18n.tsx';

export function PreferencesBar({ compact = false }: { compact?: boolean }) {
  const {
    darkMode,
    toggleDarkMode,
    lowBandwidth,
    toggleLowBandwidth,
    fontScale,
    setFontScale,
    highContrast,
    toggleHighContrast,
    language,
    setLanguage,
    resetPreferences,
  } = usePreferences();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
        setLangOpen(false);
      }
    };
    if (open || langOpen) document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open, langOpen]);

  const activeFontOptions: { id: FontScale; label: string }[] = [
    { id: 'normal', label: 'A' },
    { id: 'lg', label: 'A+' },
    { id: 'xl', label: 'A++' },
  ];

  const currentLangOption = LANGUAGE_OPTIONS.find((opt) => opt.id === language) ?? LANGUAGE_OPTIONS[0];

  return (
    <div ref={panelRef} className="relative flex items-center gap-1.5 shrink-0">
      {/* Always-visible Top Navigation Language Dropdown */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setLangOpen((v) => !v);
            setOpen(false);
          }}
          aria-haspopup="listbox"
          aria-expanded={langOpen}
          aria-label={`${t('prefs.language')}: ${currentLangOption.label}`}
          className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#101C3A] text-[#101C3A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-white/10 text-xs font-medium whitespace-nowrap transition-colors"
        >
          <Globe className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#06B6D4] shrink-0" />
          <span className={compact ? 'hidden sm:inline' : ''}>{currentLangOption.label}</span>
          {compact && <span className="sm:hidden text-[11px]">{currentLangOption.short}</span>}
          <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
        </button>

        {langOpen && (
          <div
            role="listbox"
            aria-label={t('prefs.language')}
            className="absolute right-0 top-10 z-50 w-44 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#101C3A] shadow-xl p-1.5 space-y-0.5"
          >
            {LANGUAGE_OPTIONS.map((opt) => {
              const selected = language === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    setLanguage(opt.id);
                    setLangOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    selected
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#1E293B] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10'
                  }`}
                >
                  <span>{opt.label}</span>
                  {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={toggleDarkMode}
        aria-label={darkMode ? t('prefs.light') : t('prefs.dark')}
        title={darkMode ? t('prefs.light') : t('prefs.dark')}
        className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#101C3A] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors shrink-0"
      >
        {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
      </button>

      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setLangOpen(false);
        }}
        aria-label={t('prefs.title')}
        title={t('prefs.title')}
        className={`inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
          lowBandwidth || highContrast || fontScale !== 'normal'
            ? 'border-[#2563EB] bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-500'
            : 'border-slate-200 dark:border-white/15 bg-white dark:bg-[#101C3A] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10'
        }`}
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        {!compact && <span className="hidden sm:inline">{t('nav.access')}</span>}
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-50 w-72 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#101C3A] shadow-xl p-4 space-y-4 text-left">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-2.5">
            <p className="text-xs font-semibold text-[#101C3A] dark:text-white">{t('prefs.title')}</p>
            <button
              type="button"
              onClick={resetPreferences}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <RotateCcw className="w-3 h-3" />
              {t('common.reset')}
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <Globe className="w-3.5 h-3.5" />
              {t('prefs.language')}
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLanguage(opt.id)}
                  className={`px-2 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                    language === opt.id
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <Type className="w-3.5 h-3.5" />
              {t('prefs.textSize')}
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {activeFontOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFontScale(opt.id)}
                  className={`px-2 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                    fontScale === opt.id
                      ? 'bg-[#101C3A] border-[#101C3A] text-white dark:bg-[#2563EB] dark:border-[#2563EB]'
                      : 'border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={toggleHighContrast}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors"
            >
              <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                <Eye className="w-3.5 h-3.5" />
                {t('prefs.contrast')}
              </span>
              <span
                className={`text-[11px] font-semibold ${highContrast ? 'text-[#2563EB] dark:text-[#06B6D4]' : 'text-slate-400'}`}
              >
                {highContrast ? t('common.on') : t('common.off')}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleLowBandwidth}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors"
            >
              <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                <WifiOff className="w-3.5 h-3.5" />
                {t('prefs.bandwidth')}
              </span>
              <span
                className={`text-[11px] font-semibold ${lowBandwidth ? 'text-[#10B981] dark:text-emerald-400' : 'text-slate-400'}`}
              >
                {lowBandwidth ? t('common.on') : t('common.off')}
              </span>
            </button>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {t('prefs.bandwidthHint')}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
