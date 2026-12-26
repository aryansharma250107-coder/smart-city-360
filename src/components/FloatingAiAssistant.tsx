import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  RotateCcw,
  Globe,
  AlertCircle,
  ArrowUpRight,
} from 'lucide-react';
import { LANGUAGE_OPTIONS, translate, useI18n } from '../lib/i18n.tsx';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface FloatingAiAssistantProps {
  onOpenFullAssistant?: () => void;
  openExternalSignal?: number;
}

export function FloatingAiAssistant({
  onOpenFullAssistant,
  openExternalSignal = 0,
}: FloatingAiAssistantProps) {
  const { language, setLanguage, t, tList } = useI18n();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    { role: 'assistant', text: translate(language, 'ai.welcome') },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (openExternalSignal > 0) {
      setOpen(true);
    }
  }, [openExternalSignal]);

  // Keep welcome message synchronized whenever user switches language globally
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].role === 'assistant') {
        return [{ role: 'assistant', text: translate(language, 'ai.welcome') }];
      }
      return prev;
    });
  }, [language]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  const sendMessage = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || loading) return;

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextMessages);
    setInput('');
    setErrorMsg('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages.slice(-6),
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t('ai.error'));
      }
      setMessages([
        ...nextMessages,
        { role: 'assistant', text: data.reply || t('ai.error') },
      ]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('ai.error'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage();
  };

  const resetChat = () => {
    setMessages([{ role: 'assistant', text: translate(language, 'ai.welcome') }]);
    setErrorMsg('');
    setInput('');
  };

  const suggestions = tList('ai.suggestions');

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t('ai.assistantName')}
          className="fixed bottom-5 right-5 z-40 group flex items-center gap-2.5 pl-3.5 pr-4 py-3 rounded-full bg-[#101C3A] hover:bg-[#192B57] text-white shadow-xl shadow-slate-900/25 border border-white/15 transition-all hover:-translate-y-0.5 cursor-pointer"
        >
          <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2563EB] to-[#06B6D4] flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4 text-white" />
          </span>
          <span className="text-left leading-tight hidden sm:block">
            <span className="block text-xs font-semibold font-display">{t('ai.assistantName')}</span>
            <span className="block text-[10px] text-cyan-300">EN · ગુજરાતી · हिन्दी</span>
          </span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label={t('ai.assistantName')}
          className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[400px] z-50 h-[min(580px,calc(100vh-2rem))] flex flex-col rounded-2xl overflow-hidden bg-white dark:bg-[#0F1B35] border border-slate-200 dark:border-white/15 shadow-2xl sc-fade-in"
        >
          <div className="bg-[#101C3A] text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0 border-b border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#06B6D4] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold font-display truncate">{t('ai.assistantName')}</p>
                <p className="text-[11px] text-slate-300 truncate">{t('brand.sub')}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={resetChat}
                title={t('ai.reset')}
                aria-label={t('ai.reset')}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title={t('common.close')}
                aria-label={t('common.close')}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="px-3.5 py-2 bg-slate-50 dark:bg-[#0A1328] border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <Globe className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#06B6D4]" />
              {t('prefs.language')}
            </span>
            <div className="flex items-center gap-1">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLanguage(opt.id)}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                    language === opt.id
                      ? 'bg-[#2563EB] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#F5F7FB] dark:bg-[#081022] sc-scrollbar"
          >
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#2563EB] text-white rounded-br-sm'
                      : 'bg-white dark:bg-[#101C3A] text-[#1E293B] dark:text-slate-100 border border-slate-200/80 dark:border-white/10 rounded-bl-sm shadow-xs'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-white dark:bg-[#101C3A] border border-slate-200/80 dark:border-white/10 rounded-2xl rounded-bl-sm px-4 py-2.5 flex items-center gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">{t('ai.thinking')}</span>
                  <span className="inline-flex gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] animate-bounce" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#06B6D4] animate-bounce [animation-delay:120ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] animate-bounce [animation-delay:240ms]" />
                  </span>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="flex items-start gap-2 text-[11px] text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl px-3 py-2">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {messages.length === 1 && !loading && suggestions.length > 0 && (
              <div className="pt-2 space-y-1.5">
                {suggestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="w-full text-left px-3 py-2 rounded-xl bg-white dark:bg-[#101C3A] hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200/80 dark:border-white/10 text-[11px] font-medium text-[#1E293B] dark:text-slate-200 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="p-3 bg-white dark:bg-[#0F1B35] border-t border-slate-200 dark:border-white/10 space-y-2 shrink-0">
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t('ai.placeholder')}
                className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0A1328] text-[#1E293B] dark:text-white focus:outline-none focus:border-[#2563EB]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label={t('ai.send')}
                className="p-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 text-white transition-colors shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
            <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
              <span className="truncate">{t('ai.advisoryNotice')}</span>
              {onOpenFullAssistant && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenFullAssistant();
                  }}
                  className="inline-flex items-center gap-0.5 font-semibold text-[#2563EB] dark:text-[#06B6D4] hover:underline shrink-0"
                >
                  {t('ai.openFull')}
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
