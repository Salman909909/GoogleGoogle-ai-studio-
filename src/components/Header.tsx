import React from 'react';
import { TtsMode } from '../types/tts';

export type ActiveSection = 'studio' | 'library' | 'cues';

interface HeaderProps {
  activeSection: ActiveSection;
  ttsMode: TtsMode;
  takesCount: number;
  onSelectSingle: () => void;
  onSelectDialogue: () => void;
  onSelectLibrary: () => void;
  onToggleCues: () => void;
  onNewScript: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeSection,
  ttsMode,
  takesCount,
  onSelectSingle,
  onSelectDialogue,
  onSelectLibrary,
  onToggleCues,
  onNewScript,
}) => {
  const isSingleActive = activeSection === 'studio' && ttsMode === 'single';
  const isDialogueActive = activeSection === 'studio' && ttsMode === 'dialogue';
  const isLibraryActive = activeSection === 'library';
  const isCuesActive = activeSection === 'cues';

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 px-6 py-4">
        <button
          type="button"
          onClick={onSelectSingle}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
        >
          Cadence
        </button>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-sm font-medium">
          <button
            type="button"
            onClick={onSelectSingle}
            className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 ${
              isSingleActive
                ? 'border-b-2 border-blue-600 text-slate-900'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Voice Studio
          </button>
          <button
            type="button"
            onClick={onSelectDialogue}
            className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 ${
              isDialogueActive
                ? 'border-b-2 border-blue-600 text-slate-900'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Dialogue
          </button>
          <button
            type="button"
            onClick={onSelectLibrary}
            className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 ${
              isLibraryActive
                ? 'border-b-2 border-blue-600 text-slate-900'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Saved Takes{takesCount > 0 ? ` (${takesCount})` : ''}
          </button>
          <button
            type="button"
            onClick={onToggleCues}
            className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 ${
              isCuesActive
                ? 'border-b-2 border-blue-600 text-slate-900'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Vocal Cues
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onNewScript}
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-950 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            New Script
          </button>
        </div>
      </div>

      {/* Compact single-row mobile nav */}
      <nav aria-label="Mobile" className="flex md:hidden items-center gap-5 overflow-x-auto border-t border-slate-100 px-6 py-2.5 text-sm font-medium">
        <button
          type="button"
          onClick={onSelectSingle}
          className={`whitespace-nowrap shrink-0 ${isSingleActive ? 'text-blue-600 font-semibold' : 'text-slate-600'}`}
        >
          Voice Studio
        </button>
        <button
          type="button"
          onClick={onSelectDialogue}
          className={`whitespace-nowrap shrink-0 ${isDialogueActive ? 'text-blue-600 font-semibold' : 'text-slate-600'}`}
        >
          Dialogue
        </button>
        <button
          type="button"
          onClick={onSelectLibrary}
          className={`whitespace-nowrap shrink-0 ${isLibraryActive ? 'text-blue-600 font-semibold' : 'text-slate-600'}`}
        >
          Saved Takes{takesCount > 0 ? ` (${takesCount})` : ''}
        </button>
        <button
          type="button"
          onClick={onToggleCues}
          className={`whitespace-nowrap shrink-0 ${isCuesActive ? 'text-blue-600 font-semibold' : 'text-slate-600'}`}
        >
          Vocal Cues
        </button>
      </nav>
    </header>
  );
};
