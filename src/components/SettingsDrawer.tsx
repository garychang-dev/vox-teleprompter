import React from 'react';
import {
  FlipHorizontal2,
  FlipVertical2,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  SUPPORTED_LANGUAGES,
  type FontFamilyOption,
  type PrompterSettings,
  type ThemeMode,
} from '../types';

interface SettingsDrawerProps {
  open: boolean;
  settings: PrompterSettings;
  detectedLanguageLabel: string;
  onClose: () => void;
  onUpdate: (patch: Partial<PrompterSettings>) => void;
}

const FONT_OPTIONS: { id: FontFamilyOption; label: string }[] = [
  { id: 'sans', label: 'Sans' },
  { id: 'serif', label: 'Serif' },
  { id: 'mono', label: 'Mono' },
  { id: 'rounded', label: 'Rounded' },
];

const THEME_OPTIONS: { id: ThemeMode; label: string }[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'high-contrast', label: 'Pure Black' },
  { id: 'light', label: 'Light' },
];

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  settings,
  detectedLanguageLabel,
  onClose,
  onUpdate,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <aside className="safe-top safe-bottom relative z-10 flex h-full w-full max-w-sm flex-col border-l border-zinc-800 bg-zinc-950/95 text-zinc-100 shadow-2xl backdrop-blur">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <h2 className="text-base font-semibold text-white">Prompter Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
            aria-label="Close settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="prompter-scroll flex-1 space-y-6 overflow-y-auto px-5 py-5 text-sm">
          {/* Scroll Mode */}
          <section className="space-y-2">
            <label className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
              Scroll Mode
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdate({ scrollMode: 'voice' })}
                className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                  settings.scrollMode === 'voice'
                    ? 'border-indigo-500 bg-indigo-600/20 text-white'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                }`}
              >
                Voice-Activated
              </button>
              <button
                type="button"
                onClick={() => onUpdate({ scrollMode: 'auto' })}
                className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                  settings.scrollMode === 'auto'
                    ? 'border-indigo-500 bg-indigo-600/20 text-white'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                }`}
              >
                Auto-Scroll
              </button>
            </div>
          </section>

          {/* Voice Language */}
          <section className="space-y-2">
            <label
              htmlFor="settings-language"
              className="text-xs font-semibold tracking-wider text-zinc-400 uppercase"
            >
              Spoken Language
            </label>
            <select
              id="settings-language"
              value={settings.language}
              onChange={(e) => onUpdate({ language: e.target.value })}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.code === 'auto'
                    ? `Auto (${detectedLanguageLabel})`
                    : lang.label}
                </option>
              ))}
            </select>
          </section>

          {/* Mirroring */}
          <section className="space-y-2">
            <label className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
              Mirror Display
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdate({ mirrorHorizontal: !settings.mirrorHorizontal })
                }
                className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 font-medium transition ${
                  settings.mirrorHorizontal
                    ? 'border-indigo-500 bg-indigo-600/20 text-white'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                }`}
              >
                <FlipHorizontal2 className="h-4 w-4" />
                Horizontal
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdate({ mirrorVertical: !settings.mirrorVertical })
                }
                className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 font-medium transition ${
                  settings.mirrorVertical
                    ? 'border-indigo-500 bg-indigo-600/20 text-white'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                }`}
              >
                <FlipVertical2 className="h-4 w-4" />
                Vertical
              </button>
            </div>
          </section>

          {/* Typography */}
          <section className="space-y-4">
            <label className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
              Typography &amp; Layout
            </label>

            <div className="grid grid-cols-4 gap-1.5">
              {FONT_OPTIONS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onUpdate({ fontFamily: f.id })}
                  className={`rounded-lg border py-2 text-xs font-medium transition ${
                    settings.fontFamily === f.id
                      ? 'border-indigo-500 bg-indigo-600/20 text-white'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-zinc-300">
                <span>Font Size</span>
                <span className="font-mono text-zinc-400">{settings.fontSize}px</span>
              </div>
              <input
                type="range"
                min={20}
                max={120}
                step={2}
                value={settings.fontSize}
                onChange={(e) => onUpdate({ fontSize: Number(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-zinc-300">
                <span>Line Height</span>
                <span className="font-mono text-zinc-400">
                  {settings.lineHeight.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={1.1}
                max={2.2}
                step={0.05}
                value={settings.lineHeight}
                onChange={(e) => onUpdate({ lineHeight: Number(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-zinc-300">
                <span>Left &amp; Right Margins</span>
                <span className="font-mono text-zinc-400">{settings.marginPercent}%</span>
              </div>
              <input
                type="range"
                min={2}
                max={40}
                step={1}
                value={settings.marginPercent}
                onChange={(e) => onUpdate({ marginPercent: Number(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>
          </section>

          {/* Auto-Scroll & Countdown */}
          <section className="space-y-4">
            <label className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
              Scrolling &amp; Eyeline
            </label>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-zinc-300">
                <span>Auto-Scroll Speed</span>
                <span className="font-mono text-zinc-400">{settings.scrollSpeed} px/s</span>
              </div>
              <input
                type="range"
                min={10}
                max={260}
                step={5}
                value={settings.scrollSpeed}
                onChange={(e) => onUpdate({ scrollSpeed: Number(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-300">Eyeline Guide</span>
              <input
                type="checkbox"
                checked={settings.showEyeline}
                onChange={(e) => onUpdate({ showEyeline: e.target.checked })}
                className="h-4 w-4 accent-indigo-500"
              />
            </div>

            {settings.showEyeline && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-zinc-300">
                  <span>Eyeline Position</span>
                  <span className="font-mono text-zinc-400">{settings.eyelinePercent}%</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={50}
                  step={1}
                  value={settings.eyelinePercent}
                  onChange={(e) =>
                    onUpdate({ eyelinePercent: Number(e.target.value) })
                  }
                  className="w-full accent-indigo-500"
                />
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-300">3-2-1 Countdown</span>
              <input
                type="checkbox"
                checked={settings.countdownSeconds > 0}
                onChange={(e) =>
                  onUpdate({ countdownSeconds: e.target.checked ? 3 : 0 })
                }
                className="h-4 w-4 accent-indigo-500"
              />
            </div>
          </section>

          {/* Theme */}
          <section className="space-y-2">
            <label className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
              Color Theme
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onUpdate({ theme: t.id })}
                  className={`rounded-lg border py-2 text-xs font-medium transition ${
                    settings.theme === t.id
                      ? 'border-indigo-500 bg-indigo-600/20 text-white'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </section>
        </div>

        <div className="border-t border-zinc-800 px-5 py-3">
          <button
            type="button"
            onClick={() => onUpdate(DEFAULT_SETTINGS)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 py-2.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
        </div>
      </aside>
    </div>
  );
};
