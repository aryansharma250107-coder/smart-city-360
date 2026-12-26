import { useEffect, useState, type FormEvent } from 'react';
import { ThumbsUp, Vote, Leaf, Plus, CheckCircle2, MessageSquarePlus } from 'lucide-react';
import { authFetch, optionalAuthFetch } from '../lib/firebase.ts';
import { WARDS, humanizeLabel, statusColorClasses } from '../lib/roles.ts';

interface Suggestion {
  id: number;
  title: string;
  description: string;
  category: string;
  ward: string;
  authorName: string;
  authorEmail: string;
  upvotes: number;
  status: string;
  officialResponse: string;
  createdAt: string;
}

interface CivicPoll {
  id: number;
  question: string;
  description: string;
  ward: string;
  category: string;
  options: string[];
  votes: number[];
  status: string;
  closesDate: string;
  createdBy: string;
}

interface EcoPledge {
  id: number;
  participantName: string;
  participantEmail: string;
  ward: string;
  actionType: string;
  description: string;
  impactMetric: string;
  pointsAwarded: number;
  createdAt: string;
}

interface CitizenEngagementModuleProps {
  isAuthenticated: boolean;
  onRequireSignIn: () => void;
  userEmail?: string | null;
  userName?: string | null;
  isStaff: boolean;
  notify: (msg: string, isError?: boolean) => void;
}

const SUGGESTION_CATEGORIES = [
  'Urban Mobility',
  'Sanitation & Recycling',
  'Green Parks',
  'Water Conservation',
  'Street Safety',
  'Digital Services',
];

const ECO_ACTIONS = [
  { id: 'tree_plantation', label: 'Tree Plantation' },
  { id: 'waste_segregation', label: 'Waste Segregation' },
  { id: 'water_conservation', label: 'Water Conservation' },
  { id: 'ev_commute', label: 'EV / Public Transit Commute' },
  { id: 'solar_adoption', label: 'Rooftop Solar Adoption' },
  { id: 'cleanup_drive', label: 'Ward Cleanup Drive' },
] as const;

function getVoterKey(userEmail?: string | null): string {
  if (userEmail) return userEmail.toLowerCase();
  const storageKey = 'sc360_voter_key';
  try {
    let existing = window.localStorage.getItem(storageKey);
    if (!existing) {
      existing = `voter-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(storageKey, existing);
    }
    return existing;
  } catch {
    return `voter-${Date.now()}`;
  }
}

export function CitizenEngagementModule({
  isAuthenticated,
  onRequireSignIn,
  userEmail,
  userName,
  isStaff,
  notify,
}: CitizenEngagementModuleProps) {
  const [tab, setTab] = useState<'suggestions' | 'polls' | 'eco'>('suggestions');

  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [polls, setPolls] = useState<CivicPoll[]>([]);
  const [pledges, setPledges] = useState<EcoPledge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Suggestions form
  const [sugForm, setSugForm] = useState({
    title: '',
    description: '',
    category: SUGGESTION_CATEGORIES[0],
    ward: WARDS[0],
    authorName: userName || '',
    authorEmail: userEmail || '',
  });
  const [sugSubmitting, setSugSubmitting] = useState(false);

  // Poll form (staff)
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollForm, setPollForm] = useState({
    question: '',
    description: '',
    ward: 'All Wards',
    category: 'Urban Planning',
    optionText: 'Dedicated cycling lane\nShaded pedestrian walkway\nEV charging bay',
    closesDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  });
  const [votedPollIds, setVotedPollIds] = useState<number[]>([]);

  // Eco pledge form
  const [ecoForm, setEcoForm] = useState({
    participantName: userName || '',
    participantEmail: userEmail || '',
    ward: WARDS[0],
    actionType: 'tree_plantation' as (typeof ECO_ACTIONS)[number]['id'],
    description: '',
    impactMetric: '',
  });
  const [ecoSubmitting, setEcoSubmitting] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [sRes, pRes, eRes] = await Promise.all([
        fetch('/api/engagement/suggestions'),
        fetch('/api/engagement/polls'),
        fetch('/api/engagement/eco'),
      ]);
      if (!sRes.ok || !pRes.ok || !eRes.ok) {
        throw new Error('Could not load citizen engagement records.');
      }
      const [sData, pData, eData] = await Promise.all([sRes.json(), pRes.json(), eRes.json()]);
      setSuggestions(sData.suggestions ?? []);
      setPolls(pData.polls ?? []);
      setPledges(eData.pledges ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach engagement service.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const submitSuggestion = async (e: FormEvent) => {
    e.preventDefault();
    setSugSubmitting(true);
    try {
      const res = await optionalAuthFetch('/api/engagement/suggestions', {
        method: 'POST',
        body: JSON.stringify(sugForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit suggestion.');
      notify(
        sugForm.authorEmail || userEmail
          ? 'Suggestion posted! +25 civic reward points earned.'
          : 'Suggestion posted to the community board.',
      );
      setSugForm((f) => ({ ...f, title: '', description: '' }));
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Submission failed.', true);
    } finally {
      setSugSubmitting(false);
    }
  };

  const upvoteSuggestion = async (id: number) => {
    const res = await fetch(`/api/engagement/suggestions/${id}/upvote`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setSuggestions((prev) =>
        prev.map((s) => (s.id === id ? data.suggestion : s)).sort((a, b) => b.upvotes - a.upvotes),
      );
    } else {
      notify('Could not record upvote.', true);
    }
  };

  const updateSuggestionStatus = async (id: number, status: string) => {
    if (!isAuthenticated) return onRequireSignIn();
    const res = await authFetch(`/api/engagement/suggestions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        officialResponse:
          status === 'planned'
            ? 'Added to upcoming ward civic planning agenda.'
            : status === 'approved'
              ? 'Approved by municipal review committee.'
              : status === 'completed'
                ? 'Delivered in coordination with the ward office.'
                : 'Reviewed by municipal staff.',
      }),
    });
    if (res.ok) {
      notify(`Suggestion marked ${humanizeLabel(status)}.`);
      loadAll();
    } else {
      const d = await res.json();
      notify(d.error || 'Update failed.', true);
    }
  };

  const createPoll = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return onRequireSignIn();
    const options = pollForm.optionText
      .split('\n')
      .map((o) => o.trim())
      .filter(Boolean);
    if (options.length < 2) {
      notify('Provide at least two poll options (one per line).', true);
      return;
    }
    const res = await authFetch('/api/engagement/polls', {
      method: 'POST',
      body: JSON.stringify({
        question: pollForm.question,
        description: pollForm.description,
        ward: pollForm.ward,
        category: pollForm.category,
        options,
        closesDate: pollForm.closesDate,
      }),
    });
    if (res.ok) {
      notify('Public poll published.');
      setShowPollForm(false);
      setPollForm((p) => ({ ...p, question: '', description: '' }));
      loadAll();
    } else {
      const d = await res.json();
      notify(d.error || 'Could not publish poll.', true);
    }
  };

  const castVote = async (pollId: number, optionIndex: number) => {
    const voterKey = getVoterKey(userEmail);
    const res = await optionalAuthFetch(`/api/engagement/polls/${pollId}/vote`, {
      method: 'POST',
      body: JSON.stringify({ optionIndex, voterKey }),
    });
    const data = await res.json();
    if (res.ok) {
      setPolls((prev) => prev.map((p) => (p.id === pollId ? data.poll : p)));
      setVotedPollIds((prev) => (prev.includes(pollId) ? prev : [...prev, pollId]));
      notify('Your vote has been recorded.');
    } else {
      notify(data.error || 'Could not record vote.', true);
    }
  };

  const submitEcoPledge = async (e: FormEvent) => {
    e.preventDefault();
    setEcoSubmitting(true);
    try {
      const res = await optionalAuthFetch('/api/engagement/eco', {
        method: 'POST',
        body: JSON.stringify(ecoForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save eco pledge.');
      notify(
        data.pointsAwarded > 0
          ? `Environmental pledge logged! +${data.pointsAwarded} civic reward pts awarded.`
          : 'Environmental pledge logged in the city green ledger.',
      );
      setEcoForm((f) => ({ ...f, description: '', impactMetric: '' }));
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Submission failed.', true);
    } finally {
      setEcoSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B192C] dark:text-white font-display">
            Citizen Engagement &amp; Participatory Governance
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Community suggestions, public consultations &amp; polls, and environmental participation pledges linked to Civic Rewards
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
          {[
            { id: 'suggestions', label: `Suggestions (${suggestions.length})` },
            { id: 'polls', label: `Public Polls (${polls.length})` },
            { id: 'eco', label: `Eco Pledges (${pledges.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as 'suggestions' | 'polls' | 'eco')}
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

      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          Loading citizen engagement hub...
        </div>
      ) : null}

      {!loading && tab === 'suggestions' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={submitSuggestion}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5 h-fit"
          >
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <MessageSquarePlus className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
              Propose a Community Idea
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Include an email to earn +25 civic reward points automatically.
            </p>
            <input
              required
              minLength={5}
              placeholder="Suggestion title (e.g., Solar benches at Central Park)"
              value={sugForm.title}
              onChange={(e) => setSugForm({ ...sugForm, title: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={sugForm.category}
                onChange={(e) => setSugForm({ ...sugForm, category: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
              >
                {SUGGESTION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={sugForm.ward}
                onChange={(e) => setSugForm({ ...sugForm, ward: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
              >
                {WARDS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
            </div>
            <textarea
              required
              minLength={10}
              rows={3}
              placeholder="Describe the benefit for residents and proposed location..."
              value={sugForm.description}
              onChange={(e) => setSugForm({ ...sugForm, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Your name"
                value={sugForm.authorName}
                onChange={(e) => setSugForm({ ...sugForm, authorName: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
              />
              <input
                type="email"
                placeholder="Email (for +25 pts)"
                value={sugForm.authorEmail}
                onChange={(e) => setSugForm({ ...sugForm, authorEmail: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={sugSubmitting}
              className="w-full py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-50"
            >
              {sugSubmitting ? 'Posting...' : 'Submit Suggestion'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {suggestions.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
                No community suggestions yet. Share the first idea!
              </div>
            ) : (
              suggestions.map((s) => (
                <div
                  key={s.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-start gap-4"
                >
                  <button
                    type="button"
                    onClick={() => upvoteSuggestion(s.id)}
                    className="shrink-0 flex flex-col items-center justify-center w-14 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-slate-700 dark:text-slate-200 transition-colors"
                    aria-label={`Upvote ${s.title}`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
                    <span className="text-sm font-mono font-bold tabular-nums mt-0.5">{s.upvotes}</span>
                  </button>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {s.category} · {s.ward} · {s.authorName}
                      </p>
                      <span className={`text-[11px] font-semibold ${statusColorClasses(s.status)}`}>
                        {humanizeLabel(s.status)}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{s.title}</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{s.description}</p>
                    {s.officialResponse && (
                      <p className="text-[11px] text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-md px-2.5 py-1.5">
                        <strong>Official response:</strong> {s.officialResponse}
                      </p>
                    )}
                    {isStaff && (
                      <div className="pt-1 flex justify-end">
                        <select
                          value={s.status}
                          onChange={(e) => updateSuggestionStatus(s.id, e.target.value)}
                          className="px-2 py-1 text-[11px] border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        >
                          <option value="under_review">Under Review</option>
                          <option value="planned">Planned</option>
                          <option value="approved">Approved</option>
                          <option value="completed">Completed</option>
                          <option value="declined">Declined</option>
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {!loading && tab === 'polls' && (
        <div className="space-y-4">
          {isStaff && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowPollForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF]"
              >
                <Plus className="w-3.5 h-3.5" />
                {showPollForm ? 'Hide Poll Form' : 'Create Public Poll'}
              </button>
            </div>
          )}

          {showPollForm && (
            <form
              onSubmit={createPoll}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid sm:grid-cols-2 gap-3"
            >
              <input
                required
                placeholder="Poll question..."
                value={pollForm.question}
                onChange={(e) => setPollForm({ ...pollForm, question: e.target.value })}
                className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
              />
              <input
                placeholder="Short description / context"
                value={pollForm.description}
                onChange={(e) => setPollForm({ ...pollForm, description: e.target.value })}
                className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
              />
              <select
                value={pollForm.ward}
                onChange={(e) => setPollForm({ ...pollForm, ward: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
              >
                <option value="All Wards">All Wards</option>
                {WARDS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
              <input
                type="date"
                required
                value={pollForm.closesDate}
                onChange={(e) => setPollForm({ ...pollForm, closesDate: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
              />
              <textarea
                required
                rows={3}
                placeholder="One poll option per line (2-6 options)"
                value={pollForm.optionText}
                onChange={(e) => setPollForm({ ...pollForm, optionText: e.target.value })}
                className="sm:col-span-2 px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
              />
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowPollForm(false)} className="px-3 py-1.5 text-xs text-slate-500">Cancel</button>
                <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-[#0B192C] dark:bg-blue-600 text-white rounded-lg">Publish Poll</button>
              </div>
            </form>
          )}

          <div className="grid md:grid-cols-2 gap-5">
            {polls.map((poll) => {
              const totalVotes = poll.votes.reduce((acc, v) => acc + v, 0);
              const hasVoted = votedPollIds.includes(poll.id);
              return (
                <div
                  key={poll.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
                >
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Vote className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
                      {poll.category} · {poll.ward} · Closes {poll.closesDate}
                    </p>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white mt-1">{poll.question}</h4>
                    {poll.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{poll.description}</p>
                    )}
                  </div>
                  <div className="space-y-2.5">
                    {poll.options.map((opt, idx) => {
                      const count = poll.votes[idx] ?? 0;
                      const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                      return (
                        <button
                          key={`${poll.id}-${idx}`}
                          type="button"
                          onClick={() => castVote(poll.id, idx)}
                          className="w-full text-left space-y-1 group"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-800 dark:text-slate-200 group-hover:text-[#1D4ED8] dark:group-hover:text-blue-400">
                              {opt}
                            </span>
                            <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                              {pct}% ({count})
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-[#1D4ED8] dark:bg-blue-500 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-2.5">
                    <span>Total votes: <strong className="font-mono tabular-nums">{totalVotes}</strong></span>
                    {hasVoted ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Vote recorded
                      </span>
                    ) : (
                      <span>Click an option to vote</span>
                    )}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!loading && tab === 'eco' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form
            onSubmit={submitEcoPledge}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5 h-fit"
          >
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Leaf className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Log Environmental Participation
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Record green actions in your ward. Include an email to earn <strong>+40 civic reward pts</strong> in the city leaderboard.
            </p>
            <select
              value={ecoForm.actionType}
              onChange={(e) =>
                setEcoForm({
                  ...ecoForm,
                  actionType: e.target.value as (typeof ECO_ACTIONS)[number]['id'],
                })
              }
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
            >
              {ECO_ACTIONS.map((a) => (
                <option key={a.id} value={a.id}>{a.label}</option>
              ))}
            </select>
            <select
              value={ecoForm.ward}
              onChange={(e) => setEcoForm({ ...ecoForm, ward: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
            >
              {WARDS.map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
            <input
              placeholder="Impact metric (e.g., 12 saplings, 30 kg segregated)"
              value={ecoForm.impactMetric}
              onChange={(e) => setEcoForm({ ...ecoForm, impactMetric: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
            />
            <textarea
              required
              minLength={8}
              rows={3}
              placeholder="Describe your participation or community drive..."
              value={ecoForm.description}
              onChange={(e) => setEcoForm({ ...ecoForm, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Participant name"
                value={ecoForm.participantName}
                onChange={(e) => setEcoForm({ ...ecoForm, participantName: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
              />
              <input
                type="email"
                placeholder="Email (+40 pts)"
                value={ecoForm.participantEmail}
                onChange={(e) => setEcoForm({ ...ecoForm, participantEmail: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={ecoSubmitting}
              className="w-full py-2 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
            >
              {ecoSubmitting ? 'Recording...' : 'Record Eco Pledge (+40 pts)'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {pledges.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
                No environmental pledges recorded yet.
              </div>
            ) : (
              pledges.map((p) => (
                <div
                  key={p.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-start justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      {humanizeLabel(p.actionType)} · {p.ward}
                    </p>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {p.participantName}
                      {p.impactMetric ? <span className="font-normal text-slate-500 dark:text-slate-400"> · {p.impactMetric}</span> : null}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{p.description}</p>
                    <p className="text-[10px] text-slate-400">{new Date(p.createdAt).toLocaleDateString()}</p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 px-2.5 py-1 rounded-md">
                    +{p.pointsAwarded} pts
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
