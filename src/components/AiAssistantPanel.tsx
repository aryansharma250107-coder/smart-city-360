import { useEffect, useState, type FormEvent } from 'react';
import { Send, Sparkles, FileText, AlertCircle, Globe, ImagePlus, Compass, ArrowRight, Upload, ShieldAlert } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { LANGUAGE_OPTIONS, useI18n } from '../lib/i18n.tsx';
import { WARDS } from '../lib/roles.ts';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface AiAssistantPanelProps {
  isAuthenticated: boolean;
  onRequireSignIn: () => void;
  onNavigateModule?: (moduleId: string) => void;
}

export function AiAssistantPanel({
  isAuthenticated,
  onRequireSignIn,
  onNavigateModule,
}: AiAssistantPanelProps) {
  const { language, setLanguage, t, tWard, tDept, tCategory, tPriority, tModule } = useI18n();
  const [tab, setTab] = useState<'chat' | 'triage' | 'image' | 'recommend' | 'report'>('chat');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: t('ai.welcome'),
    },
  ]);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].role === 'assistant'
        ? [{ role: 'assistant', text: t('ai.welcome') }]
        : prev,
    );
  }, [language]);
  const [input, setInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');

  const [triageTitle, setTriageTitle] = useState('');
  const [triageDesc, setTriageDesc] = useState('');
  const [triageWard, setTriageWard] = useState(WARDS[0]);
  const [triageResult, setTriageResult] = useState<{
    category: string;
    department: string;
    priority: string;
    summary: string;
    reasoning: string;
    duplicateWarnings: string[];
  } | null>(null);
  const [triageLoading, setTriageLoading] = useState(false);
  const [triageError, setTriageError] = useState('');

  const [focusArea, setFocusArea] = useState('City-wide SLA, complaints, and budget utilization');
  const [reportText, setReportText] = useState('');
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState('');

  // Multimodal image complaint analysis
  const [imageWard, setImageWard] = useState(WARDS[0]);
  const [imageNote, setImageNote] = useState('');
  const [imageName, setImageName] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [imageResult, setImageResult] = useState<{
    detectedIssue: string;
    category: string;
    department: string;
    priority: string;
    suggestedTitle: string;
    summary: string;
    safetyRisk: string;
    recommendedAction: string;
    reasoning: string;
    duplicateWarnings: string[];
  } | null>(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState('');
  const [imageVerified, setImageVerified] = useState(false);

  // Smart service recommendations
  const [recWard, setRecWard] = useState(WARDS[0]);
  const [recGoal, setRecGoal] = useState('Solar rooftop subsidy, waste recycling points, and low-AQI evening parks');
  const [recResult, setRecResult] = useState<{
    headline: string;
    recommendations: {
      title: string;
      serviceType: string;
      moduleTarget: string;
      reason: string;
      actionLabel: string;
    }[];
    environmentalTip: string;
  } | null>(null);
  const [recLoading, setRecLoading] = useState(false);
  const [recError, setRecError] = useState('');

  const sendChat = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    const nextHistory = [...messages, { role: 'user' as const, text: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setChatLoading(true);
    setChatError('');
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed, history: messages, language }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Assistant unavailable.');
      setMessages([...nextHistory, { role: 'assistant', text: data.reply }]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to reach AI service.');
    } finally {
      setChatLoading(false);
    }
  };

  const runTriage = async (e: FormEvent) => {
    e.preventDefault();
    setTriageLoading(true);
    setTriageError('');
    setTriageResult(null);
    try {
      const res = await fetch('/api/ai/triage-complaint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: triageTitle, description: triageDesc, ward: triageWard }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Triage analysis failed.');
      setTriageResult(data.triage);
    } catch (err) {
      setTriageError(err instanceof Error ? err.message : 'Unable to run triage.');
    } finally {
      setTriageLoading(false);
    }
  };

  const runReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireSignIn();
      return;
    }
    setReportLoading(true);
    setReportError('');
    setReportText('');
    try {
      const res = await authFetch('/api/ai/management-report', {
        method: 'POST',
        body: JSON.stringify({ focusArea }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Report generation failed.');
      setReportText(data.report);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Unable to generate briefing.');
    } finally {
      setReportLoading(false);
    }
  };

  const handleImagePick = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setImageError(t('aiExtra.imgTypeError'));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setImageError(t('aiExtra.imgSizeError'));
      return;
    }
    setImageError('');
    setImageName(file.name);
    setImageResult(null);
    setImageVerified(false);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const runImageAnalysis = async (e: FormEvent) => {
    e.preventDefault();
    if (!imageDataUrl) {
      setImageError(t('aiExtra.imgRequired'));
      return;
    }
    setImageLoading(true);
    setImageError('');
    setImageResult(null);
    setImageVerified(false);
    try {
      const res = await fetch('/api/ai/analyze-image-complaint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl,
          note: imageNote.trim() || undefined,
          ward: imageWard,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Image analysis failed.');
      setImageResult(data.analysis);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Unable to analyze photo.');
    } finally {
      setImageLoading(false);
    }
  };

  const runRecommendations = async (e: FormEvent) => {
    e.preventDefault();
    if (recGoal.trim().length < 3) {
      setRecError(t('aiExtra.recGoalError'));
      return;
    }
    setRecLoading(true);
    setRecError('');
    setRecResult(null);
    try {
      const res = await fetch('/api/ai/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ward: recWard,
          citizenGoal: recGoal.trim(),
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate recommendations.');
      setRecResult(data.result);
    } catch (err) {
      setRecError(err instanceof Error ? err.message : 'Unable to fetch recommendations.');
    } finally {
      setRecLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B192C] dark:text-white font-display">
            {t('ai.title')}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            {t('ai.subtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 px-1.5 py-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
            <Globe className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mx-1" />
            {LANGUAGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLanguage(opt.id)}
                className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  language === opt.id
                    ? 'bg-[#0B192C] dark:bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
            {[
              { id: 'chat', label: t('ai.tabChat') },
              { id: 'triage', label: t('aiExtra.tabTriage') },
              { id: 'image', label: t('ai.tabImage') },
              { id: 'recommend', label: t('ai.tabRecommend') },
              { id: 'report', label: t('aiExtra.tabReport') },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as 'chat' | 'triage' | 'image' | 'recommend' | 'report')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {tab === 'chat' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[540px] overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4 sc-scrollbar">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#1D4ED8] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {t('aiExtra.drafting')}
              </div>
            )}
            {chatError && (
              <div className="flex items-center gap-2 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md p-3">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{chatError}</span>
              </div>
            )}
          </div>
          <form onSubmit={sendChat} className="p-4 border-t border-slate-200 dark:border-slate-800 flex gap-2 bg-slate-50 dark:bg-slate-900/70">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('ai.placeholder')}
              className="flex-1 px-3.5 py-2.5 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              disabled={chatLoading || !input.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {t('ai.send')}
            </button>
          </form>
        </div>
      )}

      {tab === 'triage' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form onSubmit={runTriage} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">{t('aiExtra.triageHeading')}</h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t('complaints.modalTitleLabel')}</label>
              <input
                required
                value={triageTitle}
                onChange={(e) => setTriageTitle(e.target.value)}
                placeholder={t('aiExtra.triageTitlePlaceholder')}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t('common.ward')}</label>
              <select
                value={triageWard}
                onChange={(e) => setTriageWard(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
              >
                {WARDS.map((w) => (
                  <option key={w} value={w}>{tWard(w)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t('common.description')}</label>
              <textarea
                required
                rows={4}
                value={triageDesc}
                onChange={(e) => setTriageDesc(e.target.value)}
                placeholder={t('aiExtra.triageDescPlaceholder')}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
              />
            </div>
            {triageError && <p className="text-xs text-red-700 dark:text-red-400">{triageError}</p>}
            <button
              type="submit"
              disabled={triageLoading}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {triageLoading ? t('ai.analyzing') : t('aiExtra.runTriage')}
            </button>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            {triageResult ? (
              <div className="space-y-4">
                <p className="text-xs font-medium text-blue-700 dark:text-blue-400">{t('aiExtra.advisoryRec')}</p>
                <div className="grid grid-cols-3 gap-3 text-xs border-y border-slate-100 dark:border-slate-800 py-3">
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">{t('common.department')}</p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{tDept(triageResult.department)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">{t('common.category')}</p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{tCategory(triageResult.category)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">{t('aiExtra.suggestedPriority')}</p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{tPriority(triageResult.priority)}</p>
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{t('aiExtra.summary')}</p>
                  <p className="text-sm text-slate-800 dark:text-slate-200 mt-1">{triageResult.summary}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{t('aiExtra.reasoning')}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">{triageResult.reasoning}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{t('aiExtra.duplicates')}</p>
                  {triageResult.duplicateWarnings.length > 0 ? (
                    <p className="text-xs font-mono text-amber-800 dark:text-amber-400 mt-1">{triageResult.duplicateWarnings.join(', ')}</p>
                  ) : (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">{t('aiExtra.noDuplicates')}</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center py-12 text-center text-slate-500 dark:text-slate-400">
                <Sparkles className="w-8 h-8 text-slate-300 dark:text-slate-600 mb-2" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{t('aiExtra.triageEmpty')}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'image' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form onSubmit={runImageAnalysis} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">{t('aiExtra.imageHeading')}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t('aiExtra.imageHint')}</p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t('common.ward')}</label>
              <select
                value={imageWard}
                onChange={(e) => setImageWard(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
              >
                {WARDS.map((w) => (
                  <option key={w} value={w}>{tWard(w)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="flex flex-col items-center justify-center gap-2 px-4 py-6 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                {imageDataUrl ? (
                  <img
                    src={imageDataUrl}
                    alt={t('aiExtra.imagePickPrompt')}
                    className="max-h-48 rounded-md object-contain"
                  />
                ) : (
                  <>
                    <Upload className="w-6 h-6 text-slate-400" />
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {t('aiExtra.imagePickPrompt')}
                    </span>
                  </>
                )}
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {imageName || t('aiExtra.imageFormatHint')}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => handleImagePick(e.target.files?.[0])}
                />
              </label>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">{t('aiExtra.presetsLabel')}</p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: t('aiExtra.presetPothole'), note: 'Inspect for pothole depth, lane hazard, and road patch sizing.' },
                  { label: t('aiExtra.presetGarbage'), note: 'Identify uncollected waste piles, overflow bins, and sanitation priority.' },
                  { label: t('aiExtra.presetDrainage'), note: 'Check for blocked stormwater drains, waterlogging, or sewage overflow.' },
                  { label: t('aiExtra.presetRoad'), note: 'Classify surface cracking, asphalt erosion, or curb structural damage.' },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setImageNote(preset.note)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                      imageNote === preset.note
                        ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-[#1D4ED8] dark:text-blue-300'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t('aiExtra.optionalNote')}</label>
              <input
                value={imageNote}
                onChange={(e) => setImageNote(e.target.value)}
                placeholder={t('aiExtra.notePlaceholder')}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
              />
            </div>
            {imageError && <p className="text-xs text-red-700 dark:text-red-400">{imageError}</p>}
            <button
              type="submit"
              disabled={imageLoading || !imageDataUrl}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-50"
            >
              <ImagePlus className="w-4 h-4" />
              {imageLoading ? t('aiExtra.inspectPhoto') : t('aiExtra.analyzePhoto')}
            </button>
          </form>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            {imageResult ? (
              <div className="space-y-4">
                <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
                  {t('aiExtra.visionAdvisory')}
                </p>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t('aiExtra.detectedIssue')}</p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">{imageResult.detectedIssue}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {t('aiExtra.suggestedTitle')}: <span className="font-medium">{imageResult.suggestedTitle}</span>
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-3 text-xs border-y border-slate-100 dark:border-slate-800 py-3">
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">{t('common.department')}</p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{tDept(imageResult.department)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">{t('common.category')}</p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{tCategory(imageResult.category)}</p>
                  </div>
                  <div>
                    <p className="text-slate-500 dark:text-slate-400">{t('common.priority')}</p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{tPriority(imageResult.priority)}</p>
                  </div>
                </div>
                <div className="space-y-2 text-xs">
                  <div>
                    <p className="font-semibold text-slate-700 dark:text-slate-300">{t('aiExtra.summary')}</p>
                    <p className="text-slate-700 dark:text-slate-200 mt-0.5">{imageResult.summary}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span><strong>{t('aiExtra.safetyRisk')}:</strong> {imageResult.safetyRisk}</span>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-700 dark:text-slate-300">{t('aiExtra.recommendedAction')}</p>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">{imageResult.recommendedAction}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-700 dark:text-slate-300">{t('aiExtra.reasoning')}</p>
                    <p className="text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">{imageResult.reasoning}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-700 dark:text-slate-300">{t('aiExtra.duplicates')}</p>
                    {imageResult.duplicateWarnings.length > 0 ? (
                      <p className="font-mono text-amber-800 dark:text-amber-400 mt-0.5">{imageResult.duplicateWarnings.join(', ')}</p>
                    ) : (
                      <p className="text-emerald-700 dark:text-emerald-400 mt-0.5">{t('aiExtra.noDuplicates')}</p>
                    )}
                  </div>
                </div>
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={imageVerified}
                      onChange={(e) => setImageVerified(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-[#1D4ED8] focus:ring-blue-600"
                    />
                    <span>
                      <strong>{t('aiExtra.humanVerifyTitle')}</strong> {t('ai.verifyCheckbox')}
                    </span>
                  </label>
                  {imageVerified && (
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-900 dark:text-emerald-200">
                      <span>{t('aiExtra.humanVerifyConfirmed')}</span>
                      {onNavigateModule && (
                        <button
                          type="button"
                          onClick={() => onNavigateModule('complaints')}
                          className="font-semibold underline whitespace-nowrap"
                        >
                          {t('aiExtra.openQueue')}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center py-12 text-center text-slate-500 dark:text-slate-400">
                <ImagePlus className="w-8 h-8 text-slate-300 dark:text-slate-600 mb-2" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {t('aiExtra.imageEmpty')}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'recommend' && (
        <div className="space-y-5">
          <form onSubmit={runRecommendations} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">{t('ai.tabRecommend')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {t('aiExtra.recSubtitle')} ({language.toUpperCase()})
                </p>
              </div>
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t('common.ward')}</label>
                <select
                  value={recWard}
                  onChange={(e) => setRecWard(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
                >
                  {WARDS.map((w) => (
                    <option key={w} value={w}>{tWard(w)}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t('aiExtra.recGoalLabel')}</label>
                <input
                  required
                  value={recGoal}
                  onChange={(e) => setRecGoal(e.target.value)}
                  placeholder={t('aiExtra.recGoalPlaceholder')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
                />
              </div>
            </div>
            {recError && <p className="text-xs text-red-700 dark:text-red-400">{recError}</p>}
            <button
              type="submit"
              disabled={recLoading}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-50"
            >
              <Compass className="w-4 h-4" />
              {recLoading ? t('aiExtra.recFinding') : t('aiExtra.recSubmit')}
            </button>
          </form>

          {recResult && (
            <div className="space-y-4">
              <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-xl p-4">
                <p className="text-sm font-semibold text-blue-950 dark:text-blue-100">{recResult.headline}</p>
                <p className="text-xs text-blue-800 dark:text-blue-300 mt-1">
                  {t('aiExtra.ecoTip')} {recResult.environmentalTip}
                </p>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                {recResult.recommendations.map((rec, idx) => (
                  <div
                    key={`${rec.title}-${idx}`}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <p className="text-[11px] font-medium text-blue-700 dark:text-blue-400">
                        {rec.serviceType} · {tModule(rec.moduleTarget)}
                      </p>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{rec.title}</h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{rec.reason}</p>
                    </div>
                    {onNavigateModule && (
                      <button
                        type="button"
                        onClick={() => onNavigateModule(rec.moduleTarget)}
                        className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-md"
                      >
                        {rec.actionLabel}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'report' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <form onSubmit={runReport} className="flex flex-col sm:flex-row gap-3">
            <input
              value={focusArea}
              onChange={(e) => setFocusArea(e.target.value)}
              className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
              placeholder={t('aiExtra.reportPlaceholder')}
            />
            <button
              type="submit"
              disabled={reportLoading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#0B192C] dark:bg-blue-600 text-white rounded-lg hover:bg-[#132844] dark:hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              {reportLoading ? t('aiExtra.reportGenerating') : t('aiExtra.reportSubmit')}
            </button>
          </form>
          {reportError && <p className="text-xs text-red-700 dark:text-red-400">{reportError}</p>}
          {reportText ? (
            <div className="p-5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-wrap">
              {reportText}
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('aiExtra.reportEmpty')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
