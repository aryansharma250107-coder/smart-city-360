import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X, MapPin, Upload, CheckCircle2, AlertCircle, Sparkles, QrCode, ImagePlus, Mic, MicOff } from 'lucide-react';
import { CITY_CENTER, WARDS } from '../lib/roles.ts';
import { optionalAuthFetch } from '../lib/firebase.ts';
import { useI18n } from '../lib/i18n.tsx';
import { CityMap } from './CityMap.tsx';

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export interface CategoryOption {
  id: number;
  name: string;
  departmentId: number;
  defaultPriority: string;
  slaHours: number;
}

export interface QrPrefill {
  code: string;
  label: string;
  ward: string;
  address: string;
  categoryHint: string;
  lat?: number;
  lng?: number;
}

interface ComplaintModalProps {
  open: boolean;
  onClose: () => void;
  categories: CategoryOption[];
  defaultName?: string;
  defaultEmail?: string;
  qrPrefill?: QrPrefill | null;
  onCreated?: (trackingId: string) => void;
}

interface TriageSuggestion {
  category: string;
  department: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  summary: string;
  reasoning: string;
  duplicateWarnings: string[];
}

export function ComplaintModal({
  open,
  onClose,
  categories,
  defaultName = '',
  defaultEmail = '',
  qrPrefill = null,
  onCreated,
}: ComplaintModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<number>(categories[0]?.id ?? 1);
  const [priority, setPriority] = useState<'low' | 'medium' | 'high' | 'critical'>('medium');
  const [ward, setWard] = useState(WARDS[0]);
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState(CITY_CENTER);
  const [reporterName, setReporterName] = useState(defaultName);
  const [reporterEmail, setReporterEmail] = useState(defaultEmail);
  const [reporterPhone, setReporterPhone] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentDataUrl, setAttachmentDataUrl] = useState('');
  const [showMapPicker, setShowMapPicker] = useState(false);

  const [aiLoading, setAiLoading] = useState(false);
  const [imageAiLoading, setImageAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [triage, setTriage] = useState<TriageSuggestion | null>(null);
  const [imageHint, setImageHint] = useState<string>('');

  const { language, t, tCategory, tWard, tPriority, tDept } = useI18n();
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    if (defaultName && !reporterName) setReporterName(defaultName);
    if (defaultEmail && !reporterEmail) setReporterEmail(defaultEmail);
  }, [defaultName, defaultEmail, reporterName, reporterEmail]);

  useEffect(() => {
    if (!qrPrefill) return;
    if (qrPrefill.ward) setWard(qrPrefill.ward);
    if (qrPrefill.address) setAddress(qrPrefill.address);
    if (qrPrefill.lat && qrPrefill.lng) setCoords({ lat: qrPrefill.lat, lng: qrPrefill.lng });
    if (qrPrefill.categoryHint && categories.length > 0) {
      const hint = qrPrefill.categoryHint.toLowerCase();
      const matched = categories.find(
        (c) => c.name.toLowerCase().includes(hint) || hint.includes(c.name.toLowerCase()),
      );
      if (matched) setCategoryId(matched.id);
    }
  }, [qrPrefill, categories]);

  if (!open) return null;

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError(t('modalExtra.geoUnsupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => setError(t('modalExtra.geoDenied')),
    );
  };

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      setError(t('modalExtra.fileTypeError'));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError(t('modalExtra.fileSizeError'));
      return;
    }
    setError('');
    setAttachmentName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachmentDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAiTriage = async () => {
    if (title.trim().length < 3 || description.trim().length < 5) {
      setAiError(t('modalExtra.triageInputError'));
      return;
    }
    setAiLoading(true);
    setAiError('');
    try {
      const res = await fetch('/api/ai/triage-complaint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, ward }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI triage failed.');
      const suggestion: TriageSuggestion = data.triage;
      setTriage(suggestion);
      setPriority(suggestion.priority);
      const matchedCat = categories.find((c) => c.name.toLowerCase() === suggestion.category.toLowerCase());
      if (matchedCat) {
        setCategoryId(matchedCat.id);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to analyze complaint.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAnalyzePhoto = async () => {
    if (!attachmentDataUrl || !attachmentDataUrl.startsWith('data:image/')) {
      setAiError(t('modalExtra.photoFirstError'));
      return;
    }
    setImageAiLoading(true);
    setAiError('');
    setImageHint('');
    try {
      const res = await fetch('/api/ai/analyze-image-complaint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: attachmentDataUrl,
          note: description.trim() || title.trim() || undefined,
          ward,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Image analysis failed.');
      const a = data.analysis;
      if (!title.trim() && a.suggestedTitle) setTitle(a.suggestedTitle);
      if (!description.trim() && a.summary) {
        setDescription(`${a.summary}${a.safetyRisk ? ` Safety note: ${a.safetyRisk}` : ''}`);
      }
      if (a.priority) setPriority(a.priority);
      const matchedCat = categories.find(
        (c) =>
          c.name.toLowerCase() === String(a.category || '').toLowerCase() ||
          c.name.toLowerCase().includes(String(a.category || '').toLowerCase()),
      );
      if (matchedCat) setCategoryId(matchedCat.id);
      setTriage({
        category: a.category,
        department: a.department,
        priority: a.priority,
        summary: a.summary,
        reasoning: a.reasoning,
        duplicateWarnings: a.duplicateWarnings ?? [],
      });
      setImageHint(`Detected: ${a.detectedIssue} · Recommended action: ${a.recommendedAction}`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to analyze uploaded photo.');
    } finally {
      setImageAiLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await optionalAuthFetch('/api/complaints', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          categoryId: Number(categoryId),
          priority,
          ward,
          address,
          lat: coords.lat,
          lng: coords.lng,
          reporterName,
          reporterEmail,
          reporterPhone,
          attachmentName: attachmentName || undefined,
          attachmentDataUrl: attachmentDataUrl || undefined,
          beforePhotoDataUrl: attachmentDataUrl && attachmentDataUrl.startsWith('data:image') ? attachmentDataUrl : undefined,
          qrSourceCode: qrPrefill?.code || undefined,
          aiCategorySuggestion: triage?.category,
          aiPrioritySuggestion: triage?.priority,
          aiSummary: triage?.summary,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not file complaint.');
      setSubmittedId(data.complaint.trackingId);
      onCreated?.(data.complaint.trackingId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission error.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleVoiceEntry = () => {
    if (voiceActive) {
      recognitionRef.current?.stop();
      setVoiceActive(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setVoiceNote(t('modalExtra.voiceUnsupported'));
      return;
    }
    try {
      const rec = new SpeechCtor();
      rec.lang = language === 'gu' ? 'gu-IN' : language === 'hi' ? 'hi-IN' : 'en-US';
      rec.continuous = false;
      rec.interimResults = false;
      rec.onresult = (ev) => {
        let spoken = '';
        for (let i = 0; i < ev.results.length; i++) {
          spoken += ev.results[i]?.[0]?.transcript ?? '';
        }
        const cleaned = spoken.trim();
        if (cleaned) {
          setDescription((prev) => (prev ? `${prev} ${cleaned}` : cleaned));
          if (!title.trim()) setTitle(cleaned.slice(0, 72));
          setVoiceNote(t('modalExtra.voiceCaptured', { lang: rec.lang }));
        }
      };
      rec.onerror = () => {
        setVoiceNote(t('modalExtra.voiceError'));
        setVoiceActive(false);
      };
      rec.onend = () => {
        setVoiceActive(false);
      };
      recognitionRef.current = rec;
      setVoiceNote(`${t('complaints.modalListening')} (${rec.lang})...`);
      setVoiceActive(true);
      rec.start();
    } catch {
      setVoiceNote(t('modalExtra.voiceStartError'));
      setVoiceActive(false);
    }
  };

  const resetAndClose = () => {
    recognitionRef.current?.stop();
    setVoiceActive(false);
    setVoiceNote('');
    setSubmittedId(null);
    setTitle('');
    setDescription('');
    setAddress('');
    setTriage(null);
    setAttachmentName('');
    setAttachmentDataUrl('');
    setImageHint('');
    setError('');
    setAiError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl w-full max-w-2xl shadow-xl my-8 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-[#0B192C] text-white">
          <div>
            <h2 className="text-lg font-semibold font-display">{t('complaints.modalTitle')}</h2>
            <p className="text-xs text-slate-300 mt-0.5">{t('modalExtra.subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label={t('common.close')}
            className="p-2 text-slate-300 hover:text-white rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submittedId ? (
          <div className="p-8 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 dark:text-emerald-400" />
            </div>
            <h3 className="text-xl font-semibold text-slate-900 dark:text-white font-display">
              {t('complaints.modalSubmitted')}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              {t('modalExtra.savedHint')}
            </p>
            <div className="inline-block px-5 py-3 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-lg font-semibold text-[#0B192C] dark:text-white tabular-nums">
              {submittedId}
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={resetAndClose}
                className="px-5 py-2.5 text-sm font-medium bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] transition-colors"
              >
                {t('modalExtra.done')}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[78vh] overflow-y-auto sc-scrollbar">
            {qrPrefill && (
              <div className="flex items-center gap-2.5 text-xs text-blue-900 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-md p-3">
                <QrCode className="w-4 h-4 shrink-0" />
                <span>
                  {t('modalExtra.qrPrefillText')} <strong className="font-mono">{qrPrefill.code}</strong> ({qrPrefill.label} · {tWard(qrPrefill.ward)})
                </span>
              </div>
            )}
            {error && (
              <div className="flex items-start gap-2 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md p-3">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t('complaints.modalReporterName')} *
                </label>
                <input
                  required
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder={t('modalExtra.namePlaceholder')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t('complaints.modalReporterEmail')} *
                </label>
                <input
                  required
                  type="email"
                  value={reporterEmail}
                  onChange={(e) => setReporterEmail(e.target.value)}
                  placeholder={t('modalExtra.emailPlaceholder')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t('complaints.modalTitleLabel')} *
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('modalExtra.titlePlaceholder')}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t('complaints.modalDescLabel')} *
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={toggleVoiceEntry}
                    aria-pressed={voiceActive}
                    className={`inline-flex items-center gap-1 text-xs font-medium ${
                      voiceActive
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-slate-700 dark:text-slate-300 hover:text-[#1D4ED8]'
                    }`}
                  >
                    {voiceActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    {voiceActive ? t('complaints.modalVoiceStop') : `${t('complaints.modalVoiceStart')} (${language.toUpperCase()})`}
                  </button>
                  <button
                    type="button"
                    onClick={handleAiTriage}
                    disabled={aiLoading}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {aiLoading ? t('complaints.modalAiAnalyzing') : t('complaints.modalAiAnalyze')}
                  </button>
                </div>
              </div>
              {voiceNote && (
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mb-1" aria-live="polite">
                  {voiceNote}
                </p>
              )}
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('modalExtra.descPlaceholder')}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {aiError && <p className="text-xs text-red-700 mt-1">{aiError}</p>}
              {triage && (
                <div className="mt-2 p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs text-slate-800 dark:text-slate-200 space-y-1">
                  <p className="font-semibold text-blue-900 dark:text-blue-200">
                    {t('modalExtra.triageAdvisory')} {tDept(triage.department)} · {tCategory(triage.category)} ·{' '}
                    {tPriority(triage.priority)}
                  </p>
                  <p>{triage.summary}</p>
                  <p className="text-slate-600 dark:text-slate-400">{triage.reasoning}</p>
                  {triage.duplicateWarnings.length > 0 && (
                    <p className="text-amber-800 dark:text-amber-300 font-medium">
                      {t('modalExtra.possibleDuplicates')} {triage.duplicateWarnings.join(', ')}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t('common.category')} *
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {tCategory(c.name)} ({t('common.sla')} {c.slaHours}h)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t('common.priority')}
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high' | 'critical')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="low">{tPriority('low')}</option>
                  <option value="medium">{tPriority('medium')}</option>
                  <option value="high">{tPriority('high')}</option>
                  <option value="critical">{tPriority('critical')}</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t('common.ward')} *
                </label>
                <select
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {WARDS.map((w) => (
                    <option key={w} value={w}>
                      {tWard(w)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t('complaints.modalReporterPhone')} ({t('common.optional')})
                </label>
                <input
                  value={reporterPhone}
                  onChange={(e) => setReporterPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t('modalExtra.addressLabel')} *
              </label>
              <input
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={t('modalExtra.addressPlaceholder')}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                GPS: {coords.lat}, {coords.lng}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleUseGps}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md border border-slate-200 dark:border-slate-700"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  {t('modalExtra.useGps')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowMapPicker((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-md border border-blue-200 dark:border-blue-800"
                >
                  {showMapPicker ? t('modalExtra.hideMap') : t('modalExtra.pinMap')}
                </button>
              </div>
            </div>

            {showMapPicker && (
              <CityMap
                heightClass="h-[240px]"
                selectable
                selectedCoords={coords}
                onSelectCoords={setCoords}
                showFilters={false}
              />
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t('modalExtra.photoLabel')}
              </label>
              <label className="flex items-center gap-2 px-3 py-2 text-xs text-slate-600 dark:text-slate-300 border border-dashed border-slate-300 dark:border-slate-700 rounded-md cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                <Upload className="w-4 h-4 text-slate-500" />
                <span>{attachmentName || t('modalExtra.chooseEvidence')}</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files?.[0])}
                />
              </label>
              {attachmentDataUrl.startsWith('data:image/') && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={attachmentDataUrl}
                      alt={t('modalExtra.photoReady')}
                      className="w-10 h-10 rounded object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                      {t('modalExtra.photoReady')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAnalyzePhoto}
                    disabled={imageAiLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#1D4ED8] text-white rounded-md hover:bg-[#1E40AF] disabled:opacity-50 whitespace-nowrap"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    {imageAiLoading ? t('ai.analyzing') : t('aiExtra.analyzePhoto')}
                  </button>
                </div>
              )}
              {imageHint && (
                <p className="text-xs text-blue-800 dark:text-blue-300 mt-1.5">{imageHint}</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={resetAndClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-sm font-medium bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-50 transition-colors"
              >
                {submitting ? t('complaints.modalSubmitting') : t('complaints.modalSubmitBtn')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
