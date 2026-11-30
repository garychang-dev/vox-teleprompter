import React from 'react';
import {
  ArrowLeft,
  FlipHorizontal2,
  Maximize2,
  Minimize2,
  Mic,
  MicOff,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings,
} from 'lucide-react';
import type { PrompterSettings } from '../types';
import type { VoiceEngineStatus } from '../engine/voiceEngine';

interface PrompterHudProps {
  visible: boolean;
  settings: PrompterSettings;
  isPlaying: boolean;
  voiceStatus: VoiceEngineStatus;
  voiceMessage: string | null;
  isFullscreen: boolean;
  canFullscreen: boolean;
  progressPercent: number;
  onBack: () => void;
  onTogglePrimary: () => void;
  onReset: () => void;
  onToggleMode: () => void;
  onToggleMirrorH: () => void;
  onAdjustSpeed: (delta: number) => void;
  onToggleFullscreen: () => void;
  onOpenSettings: () => void;
}

export const PrompterHud: React.FC<PrompterHudProps> = ({
  visible,
  settings,
  isPlaying,
  voiceStatus,
  voiceMessage,
  isFullscreen,
  canFullscreen,
  progressPercent,
  onBack,
  onTogglePrimary,
  onReset,
  onToggleMode,
  onToggleMirrorH,
  onAdjustSpeed,
  onToggleFullscreen,
  onOpenSettings,
}) => {
  const isVoiceMode = settings.scrollMode === 'voice';
  const isListening = voiceStatus === 'listening' || voiceStatus === 'starting';

  return (
    <>
      {/* Status Banner for Voice Errors / Unsupported Browser */}
      {voiceMessage && (
        <div className="safe-top pointer-events-auto fixed inset-x-4 top-3 z-40 mx-auto max-w-lg rounded-xl border border-amber-500/40 bg-zinc-900/95 px-4 py-2.5 text-center text-xs text-amber-200 shadow-lg backdrop-blur">
          {voiceMessage}
        </div>
      )}

      {/* Floating Bottom Control Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center px-3 pb-3 transition-all duration-300 ${
          visible ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
        }`}
      >
        <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-2 shadow-2xl backdrop-blur-md sm:gap-2 sm:px-3">
          {/* Back */}
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
            title="Back to editor (Esc)"
            aria-label="Back to editor"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          {/* Primary Play / Mic Button */}
          <button
            type="button"
            onClick={onTogglePrimary}
            className={`inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white transition active:scale-[0.98] ${
              isVoiceMode
                ? isListening
                  ? 'bg-rose-600 shadow-lg shadow-rose-600/30 hover:bg-rose-500'
                  : 'bg-indigo-600 shadow-lg shadow-indigo-600/30 hover:bg-indigo-500'
                : isPlaying
                  ? 'bg-amber-600 hover:bg-amber-500'
                  : 'bg-indigo-600 hover:bg-indigo-500'
            }`}
            title="Start / Stop (Space)"
          >
            {isVoiceMode ? (
              isListening ? (
                <>
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white" />
                  </span>
                  <MicOff className="h-4 w-4" />
                  <span className="hidden sm:inline">Stop Mic</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" />
                  <span className="hidden sm:inline">Start Voice</span>
                </>
              )
            ) : isPlaying ? (
              <>
                <Pause className="h-4 w-4 fill-current" />
                <span className="hidden sm:inline">Pause</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                <span className="hidden sm:inline">Play</span>
              </>
            )}
          </button>

          {/* Mode Quick Switch */}
          <button
            type="button"
            onClick={onToggleMode}
            className="inline-flex h-11 items-center rounded-xl border border-zinc-800 bg-zinc-900 px-3 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
            title="Switch between Voice and Auto-Scroll (V)"
          >
            {isVoiceMode ? 'Voice' : 'Auto'}
          </button>

          {/* Auto-Scroll Speed Controls */}
          {!isVoiceMode && (
            <div className="flex items-center gap-0.5 rounded-xl border border-zinc-800 bg-zinc-900 px-1">
              <button
                type="button"
                onClick={() => onAdjustSpeed(-10)}
                className="inline-flex h-9 w-8 items-center justify-center rounded-lg text-zinc-300 hover:bg-zinc-800 hover:text-white"
                title="Slower (Down Arrow)"
                aria-label="Decrease scroll speed"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-9 text-center font-mono text-xs text-zinc-300">
                {settings.scrollSpeed}
              </span>
              <button
                type="button"
                onClick={() => onAdjustSpeed(10)}
                className="inline-flex h-9 w-8 items-center justify-center rounded-lg text-zinc-300 hover:bg-zinc-800 hover:text-white"
                title="Faster (Up Arrow)"
                aria-label="Increase scroll speed"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Reset */}
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
            title="Reset to top (R)"
            aria-label="Reset to top"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          {/* Mirror H */}
          <button
            type="button"
            onClick={onToggleMirrorH}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-xl transition ${
              settings.mirrorHorizontal
                ? 'bg-indigo-600/25 text-indigo-300 ring-1 ring-indigo-500/50'
                : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
            }`}
            title="Mirror horizontally (M)"
            aria-label="Toggle horizontal mirror"
          >
            <FlipHorizontal2 className="h-4 w-4" />
          </button>

          {/* Fullscreen (hidden on unsupported devices like iOS iPhone) */}
          {canFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="hidden h-11 w-11 items-center justify-center rounded-xl text-zinc-300 transition hover:bg-zinc-800 hover:text-white sm:inline-flex"
              title="Toggle fullscreen (F)"
              aria-label="Toggle fullscreen"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
          )}

          {/* Settings */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
            title="Prompter settings"
            aria-label="Open settings"
          >
            <Settings className="h-5 w-5" />
          </button>

          {/* Progress pill on voice mode */}
          {isVoiceMode && (
            <span className="hidden pl-1 font-mono text-xs text-zinc-400 md:inline">
              {progressPercent}%
            </span>
          )}
        </div>
      </div>
    </>
  );
};
