import React, { useMemo, useState } from 'react';
import type { BotLanguage } from '../../core/autoReadStoryTypes';
import { computeNextFlashcardReview } from '../../core/studentTools';
import type {
  FlashcardItem,
  SmartNote,
  StudentWorkspaceClientSnapshot,
} from '../../core/studentTypes';
import {
  BookOpen,
  Layers,
  Pin,
  Plus,
  RotateCw,
  Search,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';

interface Props {
  mode: 'flashcards' | 'notes';
  language: BotLanguage;
  snapshot: StudentWorkspaceClientSnapshot;
  busy: boolean;
  onUpsertDeck: (d: { id?: string; title: string; subject?: string; description?: string }) => Promise<void>;
  onDeleteDeck: (id: string) => Promise<void>;
  onUpsertCard: (c: { id?: string; deckId: string; front: string; back: string; hint?: string }) => Promise<void>;
  onDeleteCard: (id: string) => Promise<void>;
  onReviewCard: (id: string, quality: 0 | 1 | 2 | 3 | 4 | 5) => Promise<void>;
  onUpsertNote: (n: Partial<SmartNote> & { title: string; content: string }) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
  onRunNoteAiAssist: (
    content: string,
    action: 'SUMMARIZE' | 'CLEANUP' | 'FLASHCARDS'
  ) => Promise<{ configured: boolean; output: string; provider?: string; note: string }>;
}

export const StudentNotesFlashcardsPanel: React.FC<Props> = ({
  mode,
  language,
  snapshot,
  busy,
  onUpsertDeck,
  onDeleteDeck,
  onUpsertCard,
  onDeleteCard,
  onReviewCard,
  onUpsertNote,
  onDeleteNote,
  onRunNoteAiAssist,
}) => {
  const isId = language === 'id';

  // Flashcard state
  const [selectedDeckId, setSelectedDeckId] = useState<string>(
    () => snapshot.flashcards.decks[0]?.id ?? ''
  );
  const [deckTitle, setDeckTitle] = useState('');
  const [deckSubject, setDeckSubject] = useState('');
  const [cardFront, setCardFront] = useState('');
  const [cardBack, setCardBack] = useState('');
  const [cardHint, setCardHint] = useState('');
  const [cardSearch, setCardSearch] = useState('');
  const [studyMode, setStudyMode] = useState(false);
  const [showBack, setShowBack] = useState(false);

  // Notes state
  const [editingNoteId, setEditingNoteId] = useState<string | undefined>(undefined);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteSubject, setNoteSubject] = useState('Umum');
  const [noteTags, setNoteTags] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [notePinned, setNotePinned] = useState(false);
  const [noteFav, setNoteFav] = useState(false);
  const [noteSearch, setNoteSearch] = useState('');
  const [noteSubjectFilter, setNoteSubjectFilter] = useState('ALL');
  const [aiPreview, setAiPreview] = useState<{
    output: string;
    note: string;
    configured: boolean;
  } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  const activeDeckId =
    snapshot.flashcards.decks.some((d) => d.id === selectedDeckId)
      ? selectedDeckId
      : snapshot.flashcards.decks[0]?.id ?? '';

  const deckCards = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    return snapshot.flashcards.cards.filter((c) => {
      if (activeDeckId && c.deckId !== activeDeckId) return false;
      if (!q) return true;
      return c.front.toLowerCase().includes(q) || c.back.toLowerCase().includes(q);
    });
  }, [snapshot.flashcards.cards, activeDeckId, cardSearch]);

  const dueCards: FlashcardItem[] = useMemo(() => {
    const now = Date.now();
    return deckCards.filter((c) => c.dueAtMs <= now);
  }, [deckCards]);

  if (mode === 'flashcards') {
    const currentStudyCard = dueCards[0] ?? deckCards[0] ?? null;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-[var(--md-primary)]" />
            <div>
              <h3 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                {isId ? 'Flashcard & Spaced Repetition (SM-2)' : 'Flashcards & SM-2 Spaced Repetition'}
              </h3>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                {snapshot.flashcards.dueCount} {isId ? 'kartu jatuh tempo hari ini' : 'cards due for review'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={!currentStudyCard}
            onClick={() => {
              setStudyMode((v) => !v);
              setShowBack(false);
            }}
            className="rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-40"
          >
            {studyMode
              ? isId
                ? 'Keluar Mode Belajar'
                : 'Exit Study Mode'
              : isId
                ? `Mulai Belajar (${dueCards.length} Due)`
                : `Start Study (${dueCards.length} Due)`}
          </button>
        </div>

        {studyMode && currentStudyCard ? (
          <div className="mx-auto max-w-xl space-y-4 rounded-2xl border border-[var(--md-primary)]/45 bg-[var(--md-surface-container)] p-6">
            <div className="flex items-center justify-between text-xs text-[var(--md-on-surface-variant)]">
              <span>
                {isId ? 'Repetisi:' : 'Reps:'} {currentStudyCard.repetitions} · EF:{' '}
                {currentStudyCard.easeFactor} · Interval: {currentStudyCard.intervalDays}h
              </span>
              <span>
                {dueCards.length} {isId ? 'due tersisa' : 'due left'}
              </span>
            </div>

            <div className="min-h-[180px] flex flex-col items-center justify-center rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-6 text-center">
              <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--md-primary)] mb-2">
                {showBack ? (isId ? 'JAWABAN' : 'ANSWER') : isId ? 'PERTANYAAN' : 'QUESTION'}
              </p>
              <p className="whitespace-pre-wrap text-base font-semibold text-[var(--md-on-surface)]">
                {showBack ? currentStudyCard.back : currentStudyCard.front}
              </p>
              {!showBack && currentStudyCard.hint && (
                <p className="mt-3 text-xs text-[var(--md-on-surface-variant)]">Hint: {currentStudyCard.hint}</p>
              )}
            </div>

            {!showBack ? (
              <button
                type="button"
                onClick={() => setShowBack(true)}
                className="w-full rounded-lg border border-[var(--md-primary)]/60 bg-[var(--md-primary-container)]/20 py-2.5 text-xs font-bold text-[var(--md-on-surface)]"
              >
                {isId ? 'Balik Kartu (Lihat Jawaban)' : 'Flip Card (Show Answer)'}
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    { q: 1 as const, label: isId ? 'Lupa' : 'Again', color: 'border-[#FB7185]/50 text-[#BE123C] dark:text-[#FB7185]' },
                    { q: 3 as const, label: isId ? 'Sulit' : 'Hard', color: 'border-[#FBBF24]/50 text-[#B45309] dark:text-[#FBBF24]' },
                    { q: 4 as const, label: isId ? 'Baik' : 'Good', color: 'border-[var(--md-primary)]/50 text-[var(--md-primary)]' },
                    { q: 5 as const, label: isId ? 'Mudah' : 'Easy', color: 'border-[var(--md-primary)]/50 text-[var(--md-primary)]' },
                  ] as const
                ).map((btn) => {
                  const preview = computeNextFlashcardReview(currentStudyCard, btn.q);
                  return (
                    <button
                      key={btn.q}
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        await onReviewCard(currentStudyCard.id, btn.q);
                        setShowBack(false);
                      }}
                      className={`rounded-lg border bg-[var(--md-surface-dim)] px-3 py-2 text-xs font-semibold ${btn.color}`}
                    >
                      <div>{btn.label}</div>
                      <div className="text-[11px] opacity-80">+{preview.intervalDays}d</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Decks Column */}
            <div className="space-y-4 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-5">
              <h4 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                {isId ? 'Deck Flashcard' : 'Flashcard Decks'}
              </h4>
              <div className="space-y-2 text-xs">
                <input
                  type="text"
                  value={deckTitle}
                  onChange={(e) => setDeckTitle(e.target.value)}
                  placeholder={isId ? 'Nama deck (mis: Basis Data)' : 'Deck title'}
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={deckSubject}
                    onChange={(e) => setDeckSubject(e.target.value)}
                    placeholder={isId ? 'Mata kuliah' : 'Subject'}
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
                  />
                  <button
                    type="button"
                    disabled={busy || !deckTitle.trim()}
                    onClick={async () => {
                      await onUpsertDeck({ title: deckTitle, subject: deckSubject });
                      setDeckTitle('');
                      setDeckSubject('');
                    }}
                    className="shrink-0 rounded-lg bg-[var(--md-primary-container)] px-3 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
                  >
                    + Deck
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {snapshot.flashcards.decks.map((d) => {
                  const selected = d.id === activeDeckId;
                  const count = snapshot.flashcards.cards.filter((c) => c.deckId === d.id).length;
                  return (
                    <div
                      key={d.id}
                      onClick={() => setSelectedDeckId(d.id)}
                      className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-xs ${
                        selected
                          ? 'border-[var(--md-primary)]/60 bg-[var(--md-primary-container)]/15 text-[var(--md-on-surface)]'
                          : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[var(--md-on-surface)]">{d.title}</p>
                        <p className="text-[11px]">
                          {d.subject || '-'} · {count} kartu
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onDeleteDeck(d.id);
                        }}
                        className="p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cards Column */}
            <div className="space-y-4 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                  {isId ? `Kartu dalam Deck (${deckCards.length})` : `Cards (${deckCards.length})`}
                </h4>
                <div className="relative">
                  <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--md-on-surface-variant)]" />
                  <input
                    type="text"
                    value={cardSearch}
                    onChange={(e) => setCardSearch(e.target.value)}
                    placeholder={isId ? 'Cari kartu...' : 'Search cards...'}
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] pl-8 pr-3 py-1.5 text-xs text-[var(--md-on-surface)]"
                  />
                </div>
              </div>

              {activeDeckId ? (
                <div className="grid gap-2 text-xs">
                  <input
                    type="text"
                    value={cardFront}
                    onChange={(e) => setCardFront(e.target.value)}
                    placeholder={isId ? 'Pertanyaan / Istilah (Front)' : 'Front (Question)'}
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
                  />
                  <textarea
                    rows={2}
                    value={cardBack}
                    onChange={(e) => setCardBack(e.target.value)}
                    placeholder={isId ? 'Jawaban / Penjelasan (Back)' : 'Back (Answer)'}
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={cardHint}
                      onChange={(e) => setCardHint(e.target.value)}
                      placeholder={isId ? 'Petunjuk / Hint (opsional)' : 'Hint (optional)'}
                      className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
                    />
                    <button
                      type="button"
                      disabled={busy || !cardFront.trim() || !cardBack.trim()}
                      onClick={async () => {
                        await onUpsertCard({
                          deckId: activeDeckId,
                          front: cardFront,
                          back: cardBack,
                          hint: cardHint,
                        });
                        setCardFront('');
                        setCardBack('');
                        setCardHint('');
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--md-primary-container)] px-3 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{isId ? 'Tambah Kartu' : 'Add Card'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#B45309] dark:text-[#FBBF24]">
                  {isId ? 'Buat deck terlebih dahulu di panel kiri.' : 'Create a deck first on the left.'}
                </p>
              )}

              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {deckCards.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-start justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-xs"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="font-semibold text-[var(--md-on-surface)]">{c.front}</p>
                      <p className="text-[var(--md-on-surface-variant)]">{c.back}</p>
                      <p className="font-mono text-[11px] text-[var(--md-primary)]">
                        EF {c.easeFactor} · Interval {c.intervalDays}d · {c.dueAtMs <= Date.now() ? 'DUE NOW' : 'Scheduled'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteCard(c.id)}
                      className="p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // SMART NOTES MODE
  const subjects = Array.from(new Set(snapshot.notes.notes.map((n) => n.subject).filter(Boolean)));
  const filteredNotes = snapshot.notes.notes.filter((n) => {
    if (noteSubjectFilter !== 'ALL' && n.subject !== noteSubjectFilter) return false;
    const q = noteSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      n.title.toLowerCase().includes(q) ||
      n.content.toLowerCase().includes(q) ||
      n.subject.toLowerCase().includes(q) ||
      n.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  const resetNoteForm = () => {
    setEditingNoteId(undefined);
    setNoteTitle('');
    setNoteSubject('Umum');
    setNoteTags('');
    setNoteContent('');
    setNotePinned(false);
    setNoteFav(false);
    setAiPreview(null);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Notes List */}
      <div className="space-y-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-5">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[var(--md-on-surface)]">
            <BookOpen className="h-4 w-4 text-[var(--md-primary)]" />
            <span>{isId ? `Smart Notes (${filteredNotes.length})` : `Smart Notes (${filteredNotes.length})`}</span>
          </h3>
          <button
            type="button"
            onClick={resetNoteForm}
            className="rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 px-2.5 py-1 text-xs font-semibold text-[var(--md-on-surface)]"
          >
            + {isId ? 'Catatan Baru' : 'New Note'}
          </button>
        </div>

        <div className="flex gap-2 text-xs">
          <input
            type="text"
            value={noteSearch}
            onChange={(e) => setNoteSearch(e.target.value)}
            placeholder={isId ? 'Cari judul, isi, atau tag...' : 'Search notes...'}
            className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-[var(--md-on-surface)]"
          />
          <select
            value={noteSubjectFilter}
            onChange={(e) => setNoteSubjectFilter(e.target.value)}
            className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 text-[var(--md-on-surface)]"
          >
            <option value="ALL">All</option>
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
          {filteredNotes.map((n) => (
            <div
              key={n.id}
              onClick={() => {
                setEditingNoteId(n.id);
                setNoteTitle(n.title);
                setNoteSubject(n.subject);
                setNoteTags(n.tags.join(', '));
                setNoteContent(n.content);
                setNotePinned(n.pinned);
                setNoteFav(n.favorite);
                setAiPreview(null);
              }}
              className={`cursor-pointer rounded-lg border p-3 text-xs transition ${
                editingNoteId === n.id
                  ? 'border-[var(--md-primary)]/60 bg-[var(--md-primary-container)]/15'
                  : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] hover:border-black/[0.064] dark:hover:border-white/[0.064]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[var(--md-on-surface)]">
                    {n.pinned ? '📌 ' : ''}
                    {n.favorite ? '⭐ ' : ''}
                    {n.title}
                  </p>
                  <p className="text-[11px] text-[var(--md-primary)]">
                    {n.subject} · {n.source}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void onDeleteNote(n.id);
                    if (editingNoteId === n.id) resetNoteForm();
                  }}
                  className="p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1.5 line-clamp-2 text-[var(--md-on-surface-variant)]">{n.content}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Note Editor + Non-Destructive Optional Gemini Assist */}
      <div className="space-y-4 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-7">
        <div className="grid gap-2 sm:grid-cols-3 text-xs">
          <input
            type="text"
            value={noteTitle}
            onChange={(e) => setNoteTitle(e.target.value)}
            placeholder={isId ? 'Judul catatan kuliah' : 'Note title'}
            className="sm:col-span-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-semibold text-[var(--md-on-surface)]"
          />
          <input
            type="text"
            value={noteSubject}
            onChange={(e) => setNoteSubject(e.target.value)}
            placeholder={isId ? 'Mata kuliah' : 'Subject'}
            className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="text"
            value={noteTags}
            onChange={(e) => setNoteTags(e.target.value)}
            placeholder={isId ? 'Tag (pisah koma, mis: uts, bab1)' : 'Tags (comma-separated)'}
            className="flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-[var(--md-on-surface)]"
          />
          <button
            type="button"
            onClick={() => setNotePinned((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 ${
              notePinned ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]/20 text-[var(--md-on-surface)]' : 'border-black/[0.08] dark:border-white/[0.08] text-[var(--md-on-surface-variant)]'
            }`}
          >
            <Pin className="h-3.5 w-3.5" /> Pin
          </button>
          <button
            type="button"
            onClick={() => setNoteFav((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 ${
              noteFav ? 'border-[#FBBF24] bg-[#FBBF24]/20 text-[#B45309] dark:text-[#FBBF24]' : 'border-black/[0.08] dark:border-white/[0.08] text-[var(--md-on-surface-variant)]'
            }`}
          >
            <Star className="h-3.5 w-3.5" /> Fav
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => setNoteContent((c) => `${c}${c ? '\n' : ''}• `)}
            className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
          >
            + Bullet
          </button>
          <button
            type="button"
            onClick={() => setNoteContent((c) => `${c}${c ? '\n' : ''}## Subjudul\n`)}
            className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
          >
            + Heading
          </button>
          <button
            type="button"
            onClick={() => setNoteContent((c) => `${c}${c ? '\n' : ''}[ ] `)}
            className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
          >
            + Checklist
          </button>
        </div>

        <textarea
          rows={10}
          value={noteContent}
          onChange={(e) => setNoteContent(e.target.value)}
          placeholder={isId ? 'Tulis catatan belajar offline di sini...' : 'Write offline study notes here...'}
          className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-xs leading-relaxed text-[var(--md-on-surface)]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !noteContent.trim()}
              onClick={async () => {
                await onUpsertNote({
                  id: editingNoteId,
                  title: noteTitle || noteContent.slice(0, 48) || 'Catatan Kuliah',
                  subject: noteSubject,
                  tags: noteTags
                    .split(',')
                    .map((t) => t.trim())
                    .filter(Boolean),
                  content: noteContent,
                  pinned: notePinned,
                  favorite: noteFav,
                });
              }}
              className="rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-bold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
            >
              {editingNoteId
                ? isId
                  ? 'Perbarui Catatan'
                  : 'Update Note'
                : isId
                  ? 'Simpan Catatan Offline'
                  : 'Save Note Offline'}
            </button>
          </div>

          {/* Optional Non-Destructive Gemini Assist */}
          <div className="flex flex-wrap gap-1.5">
            {(['SUMMARIZE', 'CLEANUP', 'FLASHCARDS'] as const).map((act) => (
              <button
                key={act}
                type="button"
                disabled={aiBusy || !noteContent.trim()}
                onClick={async () => {
                  setAiBusy(true);
                  try {
                    const res = await onRunNoteAiAssist(noteContent, act);
                    setAiPreview({
                      output: res.output,
                      note: res.note,
                      configured: res.configured,
                    });
                  } finally {
                    setAiBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-45"
              >
                {aiBusy ? <RotateCw className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3 text-[var(--md-primary)]" />}
                <span>
                  {act === 'SUMMARIZE'
                    ? isId
                      ? 'Ringkas AI'
                      : 'AI Summary'
                    : act === 'CLEANUP'
                      ? isId
                        ? 'Rapikan AI'
                        : 'AI Cleanup'
                      : 'AI Q/A'}
                </span>
              </button>
            ))}
          </div>
        </div>

        {aiPreview && (
          <div className="space-y-2 rounded-xl border border-[var(--md-primary)]/40 bg-[var(--md-surface-dim)] p-4 text-xs">
            <p className="font-semibold text-[var(--md-primary)]">
              ✨ Preview Bantuan AI (Non-Destruktif — catatan asli aman)
            </p>
            <p className="text-[11px] text-[var(--md-on-surface-variant)]">{aiPreview.note}</p>
            {aiPreview.output && (
              <>
                <pre className="whitespace-pre-wrap rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 text-xs text-[var(--md-on-surface)]">
                  {aiPreview.output}
                </pre>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setNoteContent((c) => `${c}\n\n--- Ringkasan AI ---\n${aiPreview.output}`)
                    }
                    className="rounded-md border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 px-2.5 py-1 font-semibold text-[var(--md-primary)]"
                  >
                    {isId ? 'Sisipkan ke Catatan' : 'Append to Note'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void onUpsertNote({
                        title: `[AI] ${noteTitle || 'Catatan Ringkasan'}`,
                        subject: noteSubject,
                        content: aiPreview.output,
                        tags: ['ai-assist'],
                      })
                    }
                    className="rounded-md border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 px-2.5 py-1 font-semibold text-[var(--md-on-surface)]"
                  >
                    {isId ? 'Simpan sebagai Catatan Baru' : 'Save as New Note'}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
