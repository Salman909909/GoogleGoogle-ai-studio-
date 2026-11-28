import React, { useState } from 'react';
import { Volume2, Loader2, Square } from 'lucide-react';
import { STYLE_SUGGESTIONS, VOICE_PROFILES } from '../data/presets';
import { SingleTtsModel, SpeakerSetup, TtsMode, VoiceName } from '../types/tts';

interface VoiceInspectorProps {
  mode: TtsMode;
  // Single mode state
  selectedVoice: VoiceName;
  onSelectVoice: (voice: VoiceName) => void;
  singleModel: SingleTtsModel;
  onSelectSingleModel: (model: SingleTtsModel) => void;
  singleStyle: string;
  onChangeSingleStyle: (style: string) => void;
  // Dialogue mode state
  speakers: { A: SpeakerSetup; B: SpeakerSetup };
  onChangeSpeaker: (key: 'A' | 'B', updated: SpeakerSetup) => void;
  // Audition handler
  auditioningVoice: VoiceName | null;
  playingAuditionVoice: VoiceName | null;
  onAuditionVoice: (voice: VoiceName) => void;
}

export const VoiceInspector: React.FC<VoiceInspectorProps> = ({
  mode,
  selectedVoice,
  onSelectVoice,
  singleModel,
  onSelectSingleModel,
  singleStyle,
  onChangeSingleStyle,
  speakers,
  onChangeSpeaker,
  auditioningVoice,
  playingAuditionVoice,
  onAuditionVoice,
}) => {
  const [activeSpeakerTab, setActiveSpeakerTab] = useState<'A' | 'B'>('A');

  const activeDialogueSpeaker = speakers[activeSpeakerTab];

  const renderVoiceList = (
    currentVoice: VoiceName,
    onPick: (voice: VoiceName) => void
  ) => (
    <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white overflow-hidden">
      {VOICE_PROFILES.map((voice) => {
        const isSelected = currentVoice === voice.name;
        const isLoading = auditioningVoice === voice.name;
        const isPlaying = playingAuditionVoice === voice.name;

        return (
          <div
            key={voice.name}
            className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors duration-150 ${
              isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
            }`}
          >
            <button
              type="button"
              onClick={() => onPick(voice.name)}
              className="flex min-w-0 flex-1 flex-col items-start text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <div className="flex items-center gap-2 text-sm">
                <span
                  className={`font-display font-semibold ${
                    isSelected ? 'text-blue-700' : 'text-slate-900'
                  }`}
                >
                  {voice.name}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs font-medium text-slate-600">
                  {voice.timbre}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs text-slate-500">{voice.register}</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 truncate w-full">
                {voice.idealFor}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onAuditionVoice(voice.name)}
              aria-label={
                isPlaying
                  ? `Stop ${voice.name} audition`
                  : `Audition ${voice.name} voice`
              }
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                isPlaying
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {isLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : isPlaying ? (
                <Square className="h-3 w-3 fill-current" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
              <span>{isLoading ? 'Loading' : isPlaying ? 'Stop' : 'Sample'}</span>
            </button>
          </div>
        );
      })}
    </div>
  );

  if (mode === 'dialogue') {
    return (
      <aside aria-label="Dialogue cast settings" className="space-y-6">
        <div>
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Speaker Cast
            </h2>
            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              {(['A', 'B'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveSpeakerTab(key)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
                    activeSpeakerTab === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Speaker {key}: {speakers[key].name || `Speaker ${key}`}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <label
                htmlFor="speaker-name-input"
                className="block text-xs font-medium text-slate-700"
              >
                Speaker {activeSpeakerTab} Name
              </label>
              <input
                id="speaker-name-input"
                type="text"
                maxLength={40}
                value={activeDialogueSpeaker.name}
                onChange={(e) =>
                  onChangeSpeaker(activeSpeakerTab, {
                    ...activeDialogueSpeaker,
                    name: e.target.value,
                  })
                }
                placeholder={activeSpeakerTab === 'A' ? 'Maya' : 'Julian'}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="speaker-style-input"
                className="block text-xs font-medium text-slate-700"
              >
                Delivery Direction
              </label>
              <input
                id="speaker-style-input"
                type="text"
                maxLength={200}
                value={activeDialogueSpeaker.style}
                onChange={(e) =>
                  onChangeSpeaker(activeSpeakerTab, {
                    ...activeDialogueSpeaker,
                    style: e.target.value,
                  })
                }
                placeholder="e.g. Curious, articulate podcast host"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Voice for {activeDialogueSpeaker.name || `Speaker ${activeSpeakerTab}`}
            </h3>
            <span className="text-xs text-slate-500">
              Active: {activeDialogueSpeaker.voiceName}
            </span>
          </div>
          {renderVoiceList(activeDialogueSpeaker.voiceName, (voice) =>
            onChangeSpeaker(activeSpeakerTab, {
              ...activeDialogueSpeaker,
              voiceName: voice,
            })
          )}
        </div>

        <div className="border-t border-slate-200 pt-4 text-xs text-slate-600 leading-relaxed">
          <p className="font-medium text-slate-800">Dialogue Engine</p>
          <p className="mt-1">
            Dual-speaker takes use <span className="font-mono text-slate-800">gemini-3.8-flash-tts</span> to preserve speaker separation, conversational backchanneling, and vocal bursts.
          </p>
        </div>
      </aside>
    );
  }

  return (
    <aside aria-label="Voice and delivery controls" className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Voice Selection
          </h2>
          <span className="text-xs text-slate-500">
            Active: {selectedVoice}
          </span>
        </div>
        {renderVoiceList(selectedVoice, onSelectVoice)}
      </div>

      <div>
        <h3 className="font-display text-sm font-semibold text-slate-900 mb-2.5">
          Speech Model
        </h3>
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white p-1.5">
          <button
            type="button"
            onClick={() => onSelectSingleModel('gemini-3.8-flash-lite-tts')}
            className={`rounded-lg px-3 py-2 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
              singleModel === 'gemini-3.8-flash-lite-tts'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            <div className="text-xs font-semibold whitespace-nowrap">
              Flash Lite TTS
            </div>
            <div
              className={`mt-0.5 text-[11px] truncate ${
                singleModel === 'gemini-3.8-flash-lite-tts'
                  ? 'text-slate-300'
                  : 'text-slate-500'
              }`}
            >
              Low-latency narration
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectSingleModel('gemini-3.8-flash-tts')}
            className={`rounded-lg px-3 py-2 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
              singleModel === 'gemini-3.8-flash-tts'
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            <div className="text-xs font-semibold whitespace-nowrap">
              Flash TTS
            </div>
            <div
              className={`mt-0.5 text-[11px] truncate ${
                singleModel === 'gemini-3.8-flash-tts'
                  ? 'text-slate-300'
                  : 'text-slate-500'
              }`}
            >
              Expressive cues & design
            </div>
          </button>
        </div>
      </div>

      <div>
        <label
          htmlFor="delivery-style-input"
          className="block font-display text-sm font-semibold text-slate-900"
        >
          Delivery Style
        </label>
        <p className="mt-0.5 text-xs text-slate-500">
          Describe pacing, tone, or recording character for this take.
        </p>
        <input
          id="delivery-style-input"
          type="text"
          maxLength={240}
          value={singleStyle}
          onChange={(e) => onChangeSingleStyle(e.target.value)}
          placeholder="e.g. Warm, measured documentary narrator"
          className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
        />

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {STYLE_SUGGESTIONS.map((suggestion) => {
            const active = singleStyle.trim() === suggestion;
            return (
              <button
                key={suggestion}
                type="button"
                onClick={() => onChangeSingleStyle(suggestion)}
                className={`rounded-md border px-2.5 py-1 text-xs transition-colors duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
                  active
                    ? 'border-blue-600 bg-blue-50 text-blue-700 font-medium'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {suggestion}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
