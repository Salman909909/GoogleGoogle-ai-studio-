import React, { useMemo, useState } from 'react';
import { Download, Play, Search, Trash2, ArrowUpRight } from 'lucide-react';
import { SavedTake, TtsMode } from '../types/tts';
import { downloadWavFile, formatTimecode, slugifyFilename } from '../utils/audioStorage';

interface TakesLibraryProps {
  takes: SavedTake[];
  activeTakeId: string | null;
  onPlayTake: (take: SavedTake) => void;
  onLoadIntoEditor: (take: SavedTake) => void;
  onDeleteTake: (id: string) => void;
  onReturnToStudio: () => void;
}

export const TakesLibrary: React.FC<TakesLibraryProps> = ({
  takes,
  activeTakeId,
  onPlayTake,
  onLoadIntoEditor,
  onDeleteTake,
  onReturnToStudio,
}) => {
  const [query, setQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | TtsMode>('all');

  const filteredTakes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return takes.filter((take) => {
      if (modeFilter !== 'all' && take.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        take.title.toLowerCase().includes(q) ||
        take.scriptPreview.toLowerCase().includes(q) ||
        take.voiceSummary.toLowerCase().includes(q)
      );
    });
  }, [takes, query, modeFilter]);

  const formatDate = (ts: number) => {
    try {
      return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(ts));
    } catch {
      return '';
    }
  };

  return (
    <section aria-label="Saved audio takes" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Saved Takes
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Rendered WAV recordings stored locally in your browser for replay, editing, and export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter takes or voices..."
              aria-label="Filter saved takes"
              className="min-h-[40px] w-60 rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            {(['all', 'single', 'dialogue'] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setModeFilter(filter)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
                  modeFilter === filter
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {filter === 'all' ? 'All Takes' : filter === 'single' ? 'Single Voice' : 'Dialogue'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {takes.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <h2 className="font-display text-base font-semibold text-slate-900">
            No saved takes yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
            Every speech render you generate in Voice Studio or Dialogue is saved here automatically for instant replay and WAV download.
          </p>
          <button
            type="button"
            onClick={onReturnToStudio}
            className="mt-5 inline-flex min-h-[40px] items-center justify-center rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-blue-700 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            Open Voice Studio
          </button>
        </div>
      ) : filteredTakes.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center">
          <p className="text-sm text-slate-600">
            No takes match your current search or filter.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Take & Excerpt</th>
                  <th className="px-4 py-3">Voice & Mode</th>
                  <th className="px-4 py-3 text-right">Words</th>
                  <th className="px-4 py-3 text-right">Duration</th>
                  <th className="px-4 py-3">Recorded</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredTakes.map((take) => {
                  const isActive = take.id === activeTakeId;
                  return (
                    <tr
                      key={take.id}
                      className={`transition-colors duration-150 ${
                        isActive ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="max-w-md px-4 py-3.5">
                        <div className="font-display font-semibold text-slate-900 truncate">
                          {take.title}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 truncate">
                          {take.scriptPreview}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="text-xs font-medium text-slate-800">
                          {take.voiceSummary}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {take.mode === 'dialogue' ? 'Two-Speaker Dialogue' : 'Single Voice'}
                          {' · '}
                          <span className="font-mono">{take.model}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {take.wordCount}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {take.durationSec > 0 ? formatTimecode(take.durationSec) : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {formatDate(take.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onPlayTake(take)}
                            aria-label={`Play ${take.title}`}
                            title="Play in audio monitor"
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600"
                          >
                            <Play className="h-3.5 w-3.5" />
                            <span>Listen</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onLoadIntoEditor(take)}
                            aria-label={`Load ${take.title} into editor`}
                            title="Load script into editor"
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              downloadWavFile(
                                take.audioBase64,
                                slugifyFilename(take.title),
                                take.mimeType
                              )
                            }
                            aria-label={`Download ${take.title} as WAV`}
                            title="Download WAV"
                            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTake(take.id)}
                            aria-label={`Delete ${take.title}`}
                            title="Delete take"
                            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
