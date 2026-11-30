import React, { useMemo, useRef, useState } from 'react';
import {
  FileText,
  FlipHorizontal2,
  FlipVertical2,
  FolderOpen,
  Mic,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { PrompterSettings, ScriptItem } from '../types';
import { SUPPORTED_LANGUAGES } from '../types';
import { detectScriptLanguage, getLanguageInfo } from '../engine/languageDetector';
import { tokenizeScript } from '../engine/wordTokenizer';

interface EditorViewProps {
  scripts: ScriptItem[];
  activeScriptId: string;
  settings: PrompterSettings;
  onSelectScript: (id: string) => void;
  onUpdateScript: (id: string, patch: Partial<Pick<ScriptItem, 'title' | 'content'>>) => void;
  onCreateScript: () => void;
  onDeleteScript: (id: string) => void;
  onUpdateSettings: (patch: Partial<PrompterSettings>) => void;
  onLaunchPrompter: () => void;
}

export const EditorView: React.FC<EditorViewProps> = ({
  scripts,
  activeScriptId,
  settings,
  onSelectScript,
  onUpdateScript,
  onCreateScript,
  onDeleteScript,
  onUpdateSettings,
  onLaunchPrompter,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeScript = useMemo(
    () => scripts.find((s) => s.id === activeScriptId) ?? scripts[0],
    [scripts, activeScriptId],
  );

  const detectedLang = useMemo(
    () => detectScriptLanguage(activeScript?.content ?? ''),
    [activeScript?.content],
  );

  const effectiveLangLabel = useMemo(() => {
    if (settings.language === 'auto') {
      return `Auto (${detectedLang.label})`;
    }
    return getLanguageInfo(settings.language).label;
  }, [settings.language, detectedLang]);

  const stats = useMemo(() => {
    const content = activeScript?.content ?? '';
    const langCode = settings.language === 'auto' ? detectedLang.code : settings.language;
    const { speakableWords } = tokenizeScript(content, langCode);
    const words = speakableWords.length;
    const totalSeconds = Math.round((words / 140) * 60);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const timeLabel =
      words === 0 ? '0s' : minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
    return { words, chars: content.length, timeLabel };
  }, [activeScript?.content, settings.language, detectedLang.code]);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeScript) return;
    try {
      const text = await file.text();
      const baseTitle = file.name.replace(/\.(txt|md)$/i, '');
      onUpdateScript(activeScript.id, {
        title: baseTitle || activeScript.title,
        content: text,
      });
    } finally {
      e.target.value = '';
    }
  };

  if (!activeScript) return null;

  return (
    <div className="flex h-[100dvh] flex-col bg-zinc-950 text-zinc-100">
      {/* Header */}
      <header className="safe-top safe-x flex shrink-0 items-center justify-between gap-3 border-b border-zinc-800/80 bg-zinc-950/90 px-4 py-3 backdrop-blur">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-300 transition hover:bg-zinc-800 hover:text-white lg:hidden"
            aria-label="Open saved scripts"
          >
            <FolderOpen className="h-5 w-5" />
          </button>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-400 ring-1 ring-indigo-500/30">
            <Mic className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold tracking-tight text-white sm:text-lg">
              Vox Teleprompter
            </h1>
            <p className="hidden text-xs text-zinc-400 sm:block">
              Voice-activated &amp; mirror-ready browser prompter
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800 hover:text-white sm:text-sm"
            title="Import .txt or .md script"
          >
            <Upload className="h-4 w-4" />
            <span className="hidden sm:inline">Import</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,text/plain,text/markdown"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={onLaunchPrompter}
            disabled={stats.words === 0}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-indigo-600 px-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:gap-2 sm:px-4"
          >
            <Play className="h-4 w-4 fill-current" />
            <span className="sm:hidden">Start</span>
            <span className="hidden sm:inline">Start Prompter</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Mobile Sidebar Backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Saved Scripts Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-zinc-800/80 bg-zinc-900/95 backdrop-blur transition-transform duration-200 lg:static lg:z-auto lg:w-64 lg:translate-x-0 lg:bg-zinc-950 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="safe-top flex items-center justify-between border-b border-zinc-800/80 px-4 py-3">
            <span className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
              Saved Scripts ({scripts.length})
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onCreateScript}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-800 text-zinc-200 transition hover:bg-indigo-600 hover:text-white"
                title="New script"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-white lg:hidden"
                aria-label="Close sidebar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="prompter-scroll flex-1 space-y-1 overflow-y-auto p-2.5">
            {scripts.map((script) => {
              const isSelected = script.id === activeScript.id;
              return (
                <div
                  key={script.id}
                  onClick={() => {
                    onSelectScript(script.id);
                    setSidebarOpen(false);
                  }}
                  className={`group flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm transition ${
                    isSelected
                      ? 'bg-indigo-600/20 text-white ring-1 ring-indigo-500/40'
                      : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText className="h-4 w-4 shrink-0 opacity-70" />
                    <span className="truncate font-medium">
                      {script.title || 'Untitled Script'}
                    </span>
                  </div>
                  {scripts.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteScript(script.id);
                      }}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-500 opacity-100 transition hover:bg-red-500/15 hover:text-red-400 sm:opacity-0 sm:group-hover:opacity-100"
                      title="Delete script"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Editor Area */}
        <main className="flex min-w-0 flex-1 flex-col">
          {/* Quick Setup Bar */}
          <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800/80 bg-zinc-900/40 px-4 py-2.5">
            <input
              type="text"
              value={activeScript.title}
              onChange={(e) => onUpdateScript(activeScript.id, { title: e.target.value })}
              placeholder="Script title..."
              className="min-w-[140px] flex-1 rounded-lg bg-transparent px-2 py-1 text-sm font-semibold text-white placeholder-zinc-500 focus:bg-zinc-900 focus:outline-none focus:ring-1 focus:ring-indigo-500/60"
            />

            <div className="flex flex-wrap items-center gap-1.5">
              {/* Mode Toggle */}
              <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ scrollMode: 'voice' })}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                    settings.scrollMode === 'voice'
                      ? 'bg-indigo-600 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Mic className="h-3.5 w-3.5" />
                  Voice
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ scrollMode: 'auto' })}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                    settings.scrollMode === 'auto'
                      ? 'bg-indigo-600 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Play className="h-3.5 w-3.5" />
                  Auto
                </button>
              </div>

              {/* Language Selector */}
              <select
                value={settings.language}
                onChange={(e) => onUpdateSettings({ language: e.target.value })}
                aria-label="Speech recognition language"
                className="h-8 rounded-lg border border-zinc-800 bg-zinc-900 px-2 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.code === 'auto' ? effectiveLangLabel : lang.label}
                  </option>
                ))}
              </select>

              {/* Mirror H/V Quick Toggles */}
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ mirrorHorizontal: !settings.mirrorHorizontal })
                }
                className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-medium transition ${
                  settings.mirrorHorizontal
                    ? 'border-indigo-500/60 bg-indigo-600/20 text-indigo-300'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                }`}
                title="Mirror horizontally (beam-splitter glass)"
              >
                <FlipHorizontal2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Mirror H</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ mirrorVertical: !settings.mirrorVertical })
                }
                className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-medium transition ${
                  settings.mirrorVertical
                    ? 'border-indigo-500/60 bg-indigo-600/20 text-indigo-300'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                }`}
                title="Mirror vertically"
              >
                <FlipVertical2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Mirror V</span>
              </button>
            </div>
          </div>

          {/* Script Textarea */}
          <div className="relative flex-1 overflow-hidden">
            <textarea
              value={activeScript.content}
              onChange={(e) => onUpdateScript(activeScript.id, { content: e.target.value })}
              placeholder="Paste or type your script here...&#10;&#10;Tip: Use [PAUSE] or [SMILE] for visual cues that voice tracking will skip automatically."
              spellCheck
              className="prompter-scroll h-full w-full resize-none bg-transparent px-5 py-5 text-base leading-relaxed text-zinc-100 placeholder-zinc-600 focus:outline-none sm:px-8 sm:py-6 sm:text-lg"
            />
          </div>

          {/* Bottom Stats Bar */}
          <footer className="safe-bottom flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 bg-zinc-950 px-4 py-2.5 text-xs text-zinc-400 sm:px-6">
            <div className="flex items-center gap-4">
              <span>
                <strong className="text-zinc-200">{stats.words.toLocaleString()}</strong> words
              </span>
              <span>
                Est. <strong className="text-zinc-200">{stats.timeLabel}</strong>
              </span>
              <span className="hidden items-center gap-1 text-zinc-500 md:inline-flex">
                <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
                Tip: Wrap cues in <code className="rounded bg-zinc-900 px-1 text-zinc-300">[BRACKETS]</code>
              </span>
            </div>

            {activeScript.content.length > 0 && (
              <button
                type="button"
                onClick={() => onUpdateScript(activeScript.id, { content: '' })}
                className="text-zinc-500 transition hover:text-red-400"
              >
                Clear text
              </button>
            )}
          </footer>
        </main>
      </div>
    </div>
  );
};
