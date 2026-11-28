import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  AudioLines,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import { ActiveSection, Header } from './components/Header';
import { TakesLibrary } from './components/TakesLibrary';
import { VoiceInspector } from './components/VoiceInspector';
import { WaveformPlayer } from './components/WaveformPlayer';
import {
  DIALOGUE_PRESETS,
  SINGLE_PRESETS,
  VOCAL_CUES,
} from './data/presets';
import {
  DialogueTurn,
  SavedTake,
  SingleTtsModel,
  SpeakerSetup,
  TtsMode,
  VoiceName,
} from './types/tts';
import {
  base64ToAudioBlob,
  loadSavedTakes,
  persistTake,
  removeTake,
} from './utils/audioStorage';

function createId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('studio');
  const [ttsMode, setTtsMode] = useState<TtsMode>('single');

  // Single speaker editor state
  const [takeTitle, setTakeTitle] = useState(SINGLE_PRESETS[0].label);
  const [singleText, setSingleText] = useState(SINGLE_PRESETS[0].text);
  const [selectedVoice, setSelectedVoice] = useState<VoiceName>(SINGLE_PRESETS[0].voiceName);
  const [singleModel, setSingleModel] = useState<SingleTtsModel>(SINGLE_PRESETS[0].model);
  const [singleStyle, setSingleStyle] = useState(SINGLE_PRESETS[0].style);

  // Dialogue editor state
  const [speakers, setSpeakers] = useState<{ A: SpeakerSetup; B: SpeakerSetup }>(
    DIALOGUE_PRESETS[0].speakers
  );
  const [turns, setTurns] = useState<DialogueTurn[]>(() =>
    DIALOGUE_PRESETS[0].turns.map((t) => ({ ...t, id: createId() }))
  );
  const [focusedTurnId, setFocusedTurnId] = useState<string | null>(null);

  // Generation & player state
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [autoPlay, setAutoPlay] = useState(true);
  const [autoPlaySignal, setAutoPlaySignal] = useState(0);

  const [currentAudio, setCurrentAudio] = useState<{
    id: string;
    audioBase64: string;
    mimeType: string;
    title: string;
    voiceSummary: string;
    model: string;
  } | null>(null);

  const [savedTakes, setSavedTakes] = useState<SavedTake[]>([]);

  // Voice audition audio state
  const auditionAudioRef = useRef<HTMLAudioElement | null>(null);
  const auditionUrlRef = useRef<string | null>(null);
  const [auditioningVoice, setAuditioningVoice] = useState<VoiceName | null>(null);
  const [playingAuditionVoice, setPlayingAuditionVoice] = useState<VoiceName | null>(null);

  const singleTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const turnInputRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  useEffect(() => {
    void loadSavedTakes().then((items) => setSavedTakes(items));
    return () => {
      if (auditionAudioRef.current) {
        auditionAudioRef.current.pause();
      }
      if (auditionUrlRef.current) {
        URL.revokeObjectURL(auditionUrlRef.current);
      }
    };
  }, []);

  const wordCount = useMemo(() => {
    const source =
      ttsMode === 'single'
        ? singleText
        : turns.map((t) => t.text).join(' ');
    const trimmed = source.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }, [ttsMode, singleText, turns]);

  const charCount = useMemo(() => {
    if (ttsMode === 'single') return singleText.length;
    return turns.reduce((sum, t) => sum + t.text.length, 0);
  }, [ttsMode, singleText, turns]);

  const estimatedSeconds = useMemo(() => {
    if (wordCount === 0) return 0;
    return Math.max(1, Math.round((wordCount / 150) * 60));
  }, [wordCount]);

  const stopAudition = () => {
    if (auditionAudioRef.current) {
      auditionAudioRef.current.pause();
      auditionAudioRef.current = null;
    }
    if (auditionUrlRef.current) {
      URL.revokeObjectURL(auditionUrlRef.current);
      auditionUrlRef.current = null;
    }
    setPlayingAuditionVoice(null);
  };

  const handleAuditionVoice = async (voice: VoiceName) => {
    if (playingAuditionVoice === voice) {
      stopAudition();
      return;
    }

    stopAudition();
    setAuditioningVoice(voice);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/tts/audition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voiceName: voice }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load voice sample.');
      }

      const blob = base64ToAudioBlob(data.audioBase64, data.mimeType || 'audio/wav');
      const url = URL.createObjectURL(blob);
      auditionUrlRef.current = url;
      const audio = new Audio(url);
      auditionAudioRef.current = audio;

      audio.onended = () => {
        setPlayingAuditionVoice(null);
      };
      audio.onerror = () => {
        setPlayingAuditionVoice(null);
      };

      await audio.play();
      setPlayingAuditionVoice(voice);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to play voice audition.');
    } finally {
      setAuditioningVoice(null);
    }
  };

  const insertCueIntoSingle = (token: string) => {
    const el = singleTextareaRef.current;
    if (singleModel !== 'gemini-3.8-flash-tts') {
      setSingleModel('gemini-3.8-flash-tts');
    }
    if (!el) {
      setSingleText((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${token} `);
      return;
    }
    const start = el.selectionStart ?? singleText.length;
    const end = el.selectionEnd ?? singleText.length;
    const before = singleText.slice(0, start);
    const after = singleText.slice(end);
    const prefixSpace = before && !before.endsWith(' ') && !before.endsWith('\n') ? ' ' : '';
    const suffixSpace = after && !after.startsWith(' ') && !after.startsWith('\n') ? ' ' : '';
    const next = `${before}${prefixSpace}${token}${suffixSpace}${after}`;
    setSingleText(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = before.length + prefixSpace.length + token.length + suffixSpace.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const insertCueIntoDialogue = (token: string) => {
    const targetId = focusedTurnId || turns[turns.length - 1]?.id;
    if (!targetId) return;
    const targetTurn = turns.find((t) => t.id === targetId);
    if (!targetTurn) return;

    const el = turnInputRefs.current[targetId];
    if (!el) {
      setTurns((prev) =>
        prev.map((t) =>
          t.id === targetId
            ? { ...t, text: `${t.text}${t.text.endsWith(' ') || !t.text ? '' : ' '}${token} ` }
            : t
        )
      );
      return;
    }

    const start = el.selectionStart ?? targetTurn.text.length;
    const end = el.selectionEnd ?? targetTurn.text.length;
    const before = targetTurn.text.slice(0, start);
    const after = targetTurn.text.slice(end);
    const prefixSpace = before && !before.endsWith(' ') ? ' ' : '';
    const suffixSpace = after && !after.startsWith(' ') ? ' ' : '';
    const nextText = `${before}${prefixSpace}${token}${suffixSpace}${after}`;

    setTurns((prev) =>
      prev.map((t) => (t.id === targetId ? { ...t, text: nextText } : t))
    );
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = before.length + prefixSpace.length + token.length + suffixSpace.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const handleGenerate = async () => {
    setErrorMessage(null);
    stopAudition();

    if (ttsMode === 'single' && !singleText.trim()) {
      setErrorMessage('Enter a script before generating speech.');
      return;
    }

    const nonEmptyTurns = turns.filter((t) => t.text.trim().length > 0);
    if (ttsMode === 'dialogue' && nonEmptyTurns.length === 0) {
      setErrorMessage('Add at least one spoken line in the dialogue script.');
      return;
    }

    setIsGenerating(true);
    try {
      const payload =
        ttsMode === 'single'
          ? {
              mode: 'single',
              text: singleText.trim(),
              voiceName: selectedVoice,
              style: singleStyle.trim(),
              model: singleModel,
            }
          : {
              mode: 'dialogue',
              speakers,
              turns: nonEmptyTurns.map((t) => ({
                speaker: t.speaker,
                text: t.text.trim(),
              })),
            };

      const res = await fetch('/api/tts/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Speech generation failed.');
      }

      const takeId = createId();
      const resolvedTitle =
        takeTitle.trim() ||
        (ttsMode === 'single'
          ? singleText.trim().slice(0, 42)
          : `${speakers.A.name || 'Alex'} & ${speakers.B.name || 'Sam'} Dialogue`);
      const voiceSummary =
        ttsMode === 'single'
          ? selectedVoice
          : `${speakers.A.name || 'Alex'} (${speakers.A.voiceName}) · ${speakers.B.name || 'Sam'} (${speakers.B.voiceName})`;

      const scriptPreview =
        ttsMode === 'single'
          ? singleText.trim().slice(0, 140)
          : nonEmptyTurns
              .map(
                (t) =>
                  `${t.speaker === 'A' ? speakers.A.name : speakers.B.name}: ${t.text.trim()}`
              )
              .join(' ')
              .slice(0, 140);

      setCurrentAudio({
        id: takeId,
        audioBase64: data.audioBase64,
        mimeType: data.mimeType || 'audio/wav',
        title: resolvedTitle,
        voiceSummary,
        model: data.model,
      });

      if (autoPlay) {
        setAutoPlaySignal((n) => n + 1);
      }

      const newTake: SavedTake = {
        id: takeId,
        title: resolvedTitle,
        mode: ttsMode,
        model: data.model,
        voiceSummary,
        styleSummary:
          ttsMode === 'single'
            ? singleStyle.trim()
            : `${speakers.A.style} / ${speakers.B.style}`,
        scriptPreview,
        singlePayload:
          ttsMode === 'single'
            ? {
                text: singleText.trim(),
                voiceName: selectedVoice,
                style: singleStyle.trim(),
                model: singleModel,
              }
            : undefined,
        dialoguePayload:
          ttsMode === 'dialogue'
            ? {
                speakers,
                turns: nonEmptyTurns,
              }
            : undefined,
        audioBase64: data.audioBase64,
        mimeType: data.mimeType || 'audio/wav',
        durationSec: 0,
        wordCount,
        createdAt: Date.now(),
      };

      setSavedTakes((prev) => [newTake, ...prev]);
      await persistTake(newTake);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to complete speech generation.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDurationDetected = (durationSec: number) => {
    if (!currentAudio) return;
    setSavedTakes((prev) =>
      prev.map((item) => {
        if (item.id === currentAudio.id && item.durationSec !== durationSec) {
          const updated = { ...item, durationSec };
          void persistTake(updated);
          return updated;
        }
        return item;
      })
    );
  };

  const handleApplySinglePreset = (presetId: string) => {
    const preset = SINGLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setTtsMode('single');
    setTakeTitle(preset.label);
    setSingleText(preset.text);
    setSelectedVoice(preset.voiceName);
    setSingleModel(preset.model);
    setSingleStyle(preset.style);
    setErrorMessage(null);
  };

  const handleApplyDialoguePreset = (presetId: string) => {
    const preset = DIALOGUE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setTtsMode('dialogue');
    setTakeTitle(preset.label);
    setSpeakers(preset.speakers);
    setTurns(preset.turns.map((t) => ({ ...t, id: createId() })));
    setErrorMessage(null);
  };

  const handleNewScript = () => {
    setActiveSection('studio');
    setErrorMessage(null);
    if (ttsMode === 'single') {
      setTakeTitle('Untitled Narration');
      setSingleText('');
      setSingleStyle('');
      requestAnimationFrame(() => singleTextareaRef.current?.focus());
    } else {
      setTakeTitle('Untitled Dialogue');
      const freshId = createId();
      setTurns([{ id: freshId, speaker: 'A', text: '' }]);
      setFocusedTurnId(freshId);
    }
  };

  const handlePlayTakeFromLibrary = (take: SavedTake) => {
    setCurrentAudio({
      id: take.id,
      audioBase64: take.audioBase64,
      mimeType: take.mimeType,
      title: take.title,
      voiceSummary: take.voiceSummary,
      model: take.model,
    });
    setAutoPlaySignal((n) => n + 1);
    setActiveSection('studio');
    setTtsMode(take.mode);
  };

  const handleLoadTakeIntoEditor = (take: SavedTake) => {
    setErrorMessage(null);
    setTakeTitle(take.title);
    if (take.mode === 'single' && take.singlePayload) {
      setTtsMode('single');
      setSingleText(take.singlePayload.text);
      setSelectedVoice(take.singlePayload.voiceName);
      setSingleStyle(take.singlePayload.style);
      setSingleModel(take.singlePayload.model);
    } else if (take.mode === 'dialogue' && take.dialoguePayload) {
      setTtsMode('dialogue');
      setSpeakers(take.dialoguePayload.speakers);
      setTurns(take.dialoguePayload.turns.map((t) => ({ ...t, id: createId() })));
    }
    setCurrentAudio({
      id: take.id,
      audioBase64: take.audioBase64,
      mimeType: take.mimeType,
      title: take.title,
      voiceSummary: take.voiceSummary,
      model: take.model,
    });
    setActiveSection('studio');
  };

  const handleDeleteTake = (id: string) => {
    setSavedTakes((prev) => prev.filter((t) => t.id !== id));
    void removeTake(id);
  };

  const addDialogueTurn = () => {
    const lastSpeaker = turns[turns.length - 1]?.speaker;
    const nextSpeaker: 'A' | 'B' = lastSpeaker === 'A' ? 'B' : 'A';
    const nextId = createId();
    setTurns((prev) => [...prev, { id: nextId, speaker: nextSpeaker, text: '' }]);
    setFocusedTurnId(nextId);
    requestAnimationFrame(() => {
      turnInputRefs.current[nextId]?.focus();
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Header
        activeSection={activeSection}
        ttsMode={ttsMode}
        takesCount={savedTakes.length}
        onSelectSingle={() => {
          setActiveSection('studio');
          setTtsMode('single');
        }}
        onSelectDialogue={() => {
          setActiveSection('studio');
          setTtsMode('dialogue');
        }}
        onSelectLibrary={() => setActiveSection('library')}
        onToggleCues={() =>
          setActiveSection((prev) => (prev === 'cues' ? 'studio' : 'cues'))
        }
        onNewScript={handleNewScript}
      />

      <main className="mx-auto w-full max-w-[1360px] flex-1 px-6 py-8">
        {activeSection === 'library' ? (
          <TakesLibrary
            takes={savedTakes}
            activeTakeId={currentAudio?.id || null}
            onPlayTake={handlePlayTakeFromLibrary}
            onLoadIntoEditor={handleLoadTakeIntoEditor}
            onDeleteTake={handleDeleteTake}
            onReturnToStudio={() => setActiveSection('studio')}
          />
        ) : activeSection === 'cues' ? (
          <section aria-label="Vocal cues and direction guide" className="max-w-4xl space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                  Vocal Cues & Delivery Direction
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Direct pacing, backchanneling, and natural vocal breaths using inline markers with Flash TTS.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('studio')}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-blue-700 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                <span>Back to Studio</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-5 py-3">Token</th>
                    <th className="px-5 py-3">Cue</th>
                    <th className="px-5 py-3">Performance Effect</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {VOCAL_CUES.map((cue) => (
                    <tr key={cue.token} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-blue-700 whitespace-nowrap">
                        {cue.token}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                        {cue.label}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {cue.description}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSection('studio');
                            if (ttsMode === 'single') {
                              insertCueIntoSingle(cue.token);
                            } else {
                              insertCueIntoDialogue(cue.token);
                            }
                          }}
                          className="inline-flex min-h-[36px] items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                        >
                          Insert into Script
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Single-Speaker Expressive Example
                </h2>
                <p className="mt-2 font-mono text-xs leading-relaxed text-slate-700 bg-slate-50 p-3.5 rounded-lg border border-slate-200/80">
                  She paused at the doorway. &lt;breath&gt; For ten years the piano had sat untouched under linen, yet the moment she lifted the lid, the room felt awake again.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Two-Speaker Backchanneling Example
                </h2>
                <p className="mt-2 font-mono text-xs leading-relaxed text-slate-700 bg-slate-50 p-3.5 rounded-lg border border-slate-200/80">
                  Julian: |yeah| Within thirty seconds, half the room stopped looking at the screen. &lt;laugh&gt; They leaned right toward the studio monitors.
                </p>
              </div>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            {/* Primary Workspace: Script Editor & Waveform Player */}
            <div className="space-y-6 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                    {ttsMode === 'single' ? 'Voice Studio' : 'Two-Speaker Dialogue'}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    {ttsMode === 'single'
                      ? 'Compose narration, direct the delivery tone, and export clean 24 kHz WAV audio.'
                      : 'Script natural exchanges between two distinct voices with conversational cues.'}
                  </p>
                </div>

                {/* Workspace Mode Switcher */}
                <div className="inline-flex rounded-lg bg-slate-200/70 p-1">
                  <button
                    type="button"
                    onClick={() => setTtsMode('single')}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
                      ttsMode === 'single'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Single Voice
                  </button>
                  <button
                    type="button"
                    onClick={() => setTtsMode('dialogue')}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
                      ttsMode === 'dialogue'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Dialogue
                  </button>
                </div>
              </div>

              {/* Preset Samples Toolbar */}
              <div className="flex flex-wrap items-center gap-2 border-y border-slate-200 py-3">
                <span className="text-xs font-medium text-slate-500 mr-1">
                  Sample scripts:
                </span>
                {ttsMode === 'single'
                  ? SINGLE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplySinglePreset(preset.id)}
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors duration-150 hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600"
                      >
                        {preset.label}
                      </button>
                    ))
                  : DIALOGUE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyDialoguePreset(preset.id)}
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors duration-150 hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600"
                      >
                        {preset.label}
                      </button>
                    ))}
              </div>

              {/* Script Editor Surface */}
              <section
                aria-label="Script editor"
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="text"
                    value={takeTitle}
                    onChange={(e) => setTakeTitle(e.target.value)}
                    aria-label="Take title"
                    placeholder="Take title..."
                    maxLength={80}
                    className="min-w-0 flex-1 font-display text-base font-semibold text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
                  />
                  <div className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                    {wordCount} words · {charCount}/6,000 chars · ~{estimatedSeconds}s
                  </div>
                </div>

                {ttsMode === 'single' ? (
                  <div>
                    <textarea
                      ref={singleTextareaRef}
                      rows={8}
                      value={singleText}
                      onChange={(e) => setSingleText(e.target.value)}
                      maxLength={6000}
                      aria-label="Narration script"
                      placeholder="Write or paste the script you want spoken aloud..."
                      className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50/50 p-4 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                ) : (
                  <div className="space-y-3">
                    {turns.map((turn, idx) => {
                      const speakerObj = speakers[turn.speaker];
                      return (
                        <div
                          key={turn.id}
                          className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs text-slate-400 tabular-nums">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setTurns((prev) =>
                                    prev.map((t) =>
                                      t.id === turn.id
                                        ? { ...t, speaker: t.speaker === 'A' ? 'B' : 'A' }
                                        : t
                                    )
                                  )
                                }
                                title="Click to switch speaker"
                                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
                                  turn.speaker === 'A'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-slate-800 text-white'
                                }`}
                              >
                                {speakerObj.name || `Speaker ${turn.speaker}`} ({speakerObj.voiceName})
                              </button>
                            </div>

                            {turns.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setTurns((prev) => prev.filter((t) => t.id !== turn.id))
                                }
                                aria-label={`Remove line ${idx + 1}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/70 hover:text-red-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>

                          <textarea
                            ref={(el) => {
                              turnInputRefs.current[turn.id] = el;
                            }}
                            rows={2}
                            value={turn.text}
                            onFocus={() => setFocusedTurnId(turn.id)}
                            onChange={(e) =>
                              setTurns((prev) =>
                                prev.map((t) =>
                                  t.id === turn.id ? { ...t, text: e.target.value } : t
                                )
                              )
                            }
                            placeholder={`Line for ${speakerObj.name || `Speaker ${turn.speaker}`}...`}
                            className="w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                          />
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      onClick={addDialogueTurn}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors duration-150 hover:border-slate-400 hover:bg-slate-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Dialogue Line</span>
                    </button>
                  </div>
                )}

                {/* Vocal cue insertion strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-slate-500 mr-1">
                      Insert cue:
                    </span>
                    {VOCAL_CUES.map((cue) => (
                      <button
                        key={cue.token}
                        type="button"
                        title={cue.description}
                        onClick={() =>
                          ttsMode === 'single'
                            ? insertCueIntoSingle(cue.token)
                            : insertCueIntoDialogue(cue.token)
                        }
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] font-medium text-slate-700 transition-colors duration-150 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 whitespace-nowrap"
                      >
                        {cue.token}
                      </button>
                    ))}
                  </div>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoPlay}
                      onChange={(e) => setAutoPlay(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                    />
                    <span>Play automatically when ready</span>
                  </label>

                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => void handleGenerate()}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-400 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Generating Audio...</span>
                      </>
                    ) : (
                      <>
                        <AudioLines className="h-4 w-4" />
                        <span>Generate Speech</span>
                      </>
                    )}
                  </button>
                </div>
              </section>

              {/* Waveform Player Dock */}
              <WaveformPlayer
                audioBase64={currentAudio?.audioBase64 || null}
                mimeType={currentAudio?.mimeType || 'audio/wav'}
                title={currentAudio?.title || takeTitle}
                voiceSummary={
                  currentAudio?.voiceSummary ||
                  (ttsMode === 'single'
                    ? selectedVoice
                    : `${speakers.A.name} & ${speakers.B.name}`)
                }
                model={
                  currentAudio?.model ||
                  (ttsMode === 'single' ? singleModel : 'gemini-3.8-flash-tts')
                }
                isGenerating={isGenerating}
                autoPlaySignal={autoPlaySignal}
                onDurationDetected={handleDurationDetected}
              />
            </div>

            {/* Right Inspector Column: Voice Selection & Direction */}
            <div className="lg:col-span-5">
              <VoiceInspector
                mode={ttsMode}
                selectedVoice={selectedVoice}
                onSelectVoice={setSelectedVoice}
                singleModel={singleModel}
                onSelectSingleModel={setSingleModel}
                singleStyle={singleStyle}
                onChangeSingleStyle={setSingleStyle}
                speakers={speakers}
                onChangeSpeaker={(key, updated) =>
                  setSpeakers((prev) => ({ ...prev, [key]: updated }))
                }
                auditioningVoice={auditioningVoice}
                playingAuditionVoice={playingAuditionVoice}
                onAuditionVoice={(voice) => void handleAuditionVoice(voice)}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
