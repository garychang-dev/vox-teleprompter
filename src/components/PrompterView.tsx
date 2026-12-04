import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FontFamilyOption, PrompterSettings, ThemeMode } from '../types';
import { tokenizeScript, tokenizeTranscript } from '../engine/wordTokenizer';
import { detectScriptLanguage } from '../engine/languageDetector';
import { VoiceCursorTracker } from '../engine/fuzzyMatcher';
import { WebSpeechVoiceEngine, type VoiceEngineStatus } from '../engine/voiceEngine';
import { useAutoScroll } from '../hooks/useAutoScroll';
import { useWakeLock } from '../hooks/useWakeLock';
import { PrompterHud } from './PrompterHud';
import { SettingsDrawer } from './SettingsDrawer';

interface PrompterViewProps {
  scriptContent: string;
  settings: PrompterSettings;
  onUpdateSettings: (patch: Partial<PrompterSettings>) => void;
  onBack: () => void;
}

const FONT_STACKS: Record<FontFamilyOption, string> = {
  sans: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  serif: 'Georgia, Cambria, "Times New Roman", Times, serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  rounded: '"SF Pro Rounded", "Segoe UI", ui-rounded, system-ui, sans-serif',
};

const THEME_CLASSES: Record<
  ThemeMode,
  { bg: string; read: string; unread: string; autoText: string; cue: string }
> = {
  dark: {
    bg: 'bg-zinc-950',
    read: 'text-white',
    unread: 'text-zinc-500',
    autoText: 'text-zinc-100',
    cue: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  'high-contrast': {
    bg: 'bg-black',
    read: 'text-white',
    unread: 'text-neutral-600',
    autoText: 'text-white',
    cue: 'bg-yellow-400/20 text-yellow-200 border-yellow-400/40',
  },
  light: {
    bg: 'bg-white',
    read: 'text-zinc-950',
    unread: 'text-zinc-400',
    autoText: 'text-zinc-950',
    cue: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  },
};

export const PrompterView: React.FC<PrompterViewProps> = ({
  scriptContent,
  settings,
  onUpdateSettings,
  onBack,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const voiceEngineRef = useRef<WebSpeechVoiceEngine | null>(null);
  const voiceTrackerRef = useRef<VoiceCursorTracker>(new VoiceCursorTracker());
  const targetScrollTopRef = useRef<number | null>(null);
  const hudTimerRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [readCursor, setReadCursor] = useState(-1);
  const [voiceStatus, setVoiceStatus] = useState<VoiceEngineStatus>('idle');
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hudVisible, setHudVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const readCursorRef = useRef(readCursor);
  readCursorRef.current = readCursor;

  const detectedLang = useMemo(
    () => detectScriptLanguage(scriptContent),
    [scriptContent],
  );

  const effectiveLangCode =
    settings.language === 'auto' ? detectedLang.code : settings.language;

  const { tokens, speakableWords } = useMemo(
    () => tokenizeScript(scriptContent, effectiveLangCode),
    [scriptContent, effectiveLangCode],
  );

  const speakableWordsRef = useRef(speakableWords);
  speakableWordsRef.current = speakableWords;

  const effectiveLangRef = useRef(effectiveLangCode);
  effectiveLangRef.current = effectiveLangCode;

  // Keep screen awake while in prompter view
  useWakeLock(true);

  // Fullscreen capability check (iOS iPhone Safari does not support requestFullscreen)
  const canFullscreen =
    typeof document !== 'undefined' &&
    Boolean(document.documentElement.requestFullscreen);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Initialize VoiceEngine instance once
  useEffect(() => {
    const engine = new WebSpeechVoiceEngine();
    voiceEngineRef.current = engine;
    return () => {
      engine.stop();
      voiceEngineRef.current = null;
    };
  }, []);

  const stopVoice = useCallback(() => {
    voiceEngineRef.current?.stop();
    setVoiceStatus('idle');
  }, []);

  const startVoice = useCallback(() => {
    const engine = voiceEngineRef.current;
    if (!engine) return;
    setVoiceMessage(null);
    voiceTrackerRef.current.reset();
    engine.start(effectiveLangRef.current, {
      onTranscript: ({ transcript, isFinal }) => {
        const spoken = tokenizeTranscript(transcript, effectiveLangRef.current);
        if (spoken.length === 0) return;
        const nextCursor = voiceTrackerRef.current.update(
          speakableWordsRef.current,
          readCursorRef.current,
          spoken,
          { isFinal },
        );
        if (nextCursor > readCursorRef.current) {
          readCursorRef.current = nextCursor;
          setReadCursor(nextCursor);
        }
      },
      onStatusChange: (status, message) => {
        setVoiceStatus(status);
        if (message) {
          setVoiceMessage(message);
        } else if (status === 'listening') {
          setVoiceMessage(null);
        }
      },
    });
  }, []);

  // Restart voice engine if language changes while listening
  useEffect(() => {
    if (voiceStatus === 'listening') {
      startVoice();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveLangCode]);

  // Stop active playback when switching modes
  useEffect(() => {
    setIsPlaying(false);
    setCountdown(null);
    stopVoice();
  }, [settings.scrollMode, stopVoice]);

  // Auto-scroll hook for fixed-speed mode
  useAutoScroll({
    containerRef: scrollRef,
    isPlaying: settings.scrollMode === 'auto' && isPlaying && countdown === null,
    speedPxPerSec: settings.scrollSpeed,
    onReachEnd: () => setIsPlaying(false),
  });

  // Smooth eased scrolling to keep the active spoken word aligned with the eyeline
  useEffect(() => {
    if (settings.scrollMode !== 'voice') {
      targetScrollTopRef.current = null;
      return;
    }

    const container = scrollRef.current;
    if (!container) return;

    const focusIdx =
      readCursor < 0
        ? 0
        : Math.min(readCursor + 1, Math.max(0, speakableWords.length - 1));
    const wordEl = container.querySelector<HTMLElement>(
      `[data-word-index="${focusIdx}"]`,
    );
    if (!wordEl) return;

    const containerRect = container.getBoundingClientRect();
    const wordRect = wordEl.getBoundingClientRect();

    // Calculate visual delta relative to eyeline position
    const eyelineOffsetPx = container.clientHeight * (settings.eyelinePercent / 100);
    let desiredScrollTop: number;

    if (settings.mirrorVertical) {
      // When vertically flipped, calculate from offsetTop directly
      desiredScrollTop = wordEl.offsetTop - eyelineOffsetPx;
    } else {
      const currentVisualY = wordRect.top - containerRect.top;
      desiredScrollTop = container.scrollTop + (currentVisualY - eyelineOffsetPx);
    }

    const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
    targetScrollTopRef.current = Math.max(0, Math.min(maxScroll, desiredScrollTop));
  }, [readCursor, settings.scrollMode, settings.eyelinePercent, settings.mirrorVertical, speakableWords.length]);

  // Smooth rAF interpolation loop for voice scroll target
  useEffect(() => {
    if (settings.scrollMode !== 'voice') return;

    const container = scrollRef.current;
    const cancelAutoScroll = () => {
      targetScrollTopRef.current = null;
    };

    // Let manual scrolling (mouse wheel, touch, or scrollbar drag) take over immediately
    container?.addEventListener('wheel', cancelAutoScroll, { passive: true });
    container?.addEventListener('touchstart', cancelAutoScroll, { passive: true });
    container?.addEventListener('pointerdown', cancelAutoScroll, { passive: true });

    let rafId = 0;
    const step = () => {
      const el = scrollRef.current;
      const target = targetScrollTopRef.current;
      if (el && target !== null) {
        const current = el.scrollTop;
        const diff = target - current;
        if (Math.abs(diff) <= 1.5) {
          el.scrollTop = target;
          targetScrollTopRef.current = null;
        } else {
          // Ensure at least a 1px step so sub-pixel rounding never stalls convergence
          const stepPx = Math.sign(diff) * Math.max(1, Math.abs(diff) * 0.14);
          el.scrollTop = current + stepPx;
          // If the browser clamped scrollTop (e.g. at bounds), stop trying to move
          if (el.scrollTop === current) {
            targetScrollTopRef.current = null;
          }
        }
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      container?.removeEventListener('wheel', cancelAutoScroll);
      container?.removeEventListener('touchstart', cancelAutoScroll);
      container?.removeEventListener('pointerdown', cancelAutoScroll);
    };
  }, [settings.scrollMode]);

  // Auto-hide HUD while actively reading
  const isActiveSession =
    (settings.scrollMode === 'auto' && isPlaying) ||
    (settings.scrollMode === 'voice' &&
      (voiceStatus === 'listening' || voiceStatus === 'starting'));

  const showHudTemporarily = useCallback(() => {
    setHudVisible(true);
    if (hudTimerRef.current !== null) {
      window.clearTimeout(hudTimerRef.current);
      hudTimerRef.current = null;
    }
    if (isActiveSession && !settingsOpen) {
      hudTimerRef.current = window.setTimeout(() => {
        setHudVisible(false);
      }, 3000);
    }
  }, [isActiveSession, settingsOpen]);

  useEffect(() => {
    if (!isActiveSession || settingsOpen) {
      setHudVisible(true);
      if (hudTimerRef.current !== null) {
        window.clearTimeout(hudTimerRef.current);
        hudTimerRef.current = null;
      }
      return;
    }

    hudTimerRef.current = window.setTimeout(() => {
      setHudVisible(false);
    }, 2800);

    return () => {
      if (hudTimerRef.current !== null) {
        window.clearTimeout(hudTimerRef.current);
        hudTimerRef.current = null;
      }
    };
  }, [isActiveSession, settingsOpen]);

  // Countdown timer handler
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      if (settings.scrollMode === 'auto') {
        setIsPlaying(true);
      } else {
        startVoice();
      }
      return;
    }
    const timer = window.setTimeout(() => setCountdown((c) => (c ?? 1) - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown, settings.scrollMode, startVoice]);

  const handleTogglePrimary = useCallback(() => {
    if (countdown !== null) {
      setCountdown(null);
      return;
    }

    if (settings.scrollMode === 'voice') {
      if (voiceStatus === 'listening' || voiceStatus === 'starting') {
        stopVoice();
      } else {
        // Start speech recognition immediately inside user gesture (required by iOS/mobile Safari)
        startVoice();
      }
      return;
    }

    // Auto-scroll mode
    if (isPlaying) {
      setIsPlaying(false);
    } else if (settings.countdownSeconds > 0) {
      setCountdown(settings.countdownSeconds);
    } else {
      setIsPlaying(true);
    }
  }, [
    countdown,
    settings.scrollMode,
    settings.countdownSeconds,
    voiceStatus,
    isPlaying,
    startVoice,
    stopVoice,
  ]);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setCountdown(null);
    setReadCursor(-1);
    readCursorRef.current = -1;
    voiceTrackerRef.current.reset();
    targetScrollTopRef.current = 0;
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    if (!canFullscreen) return;
    try {
      if (!document.fullscreenElement) {
        await rootRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen rejection
    }
  }, [canFullscreen]);

  const handleBack = useCallback(() => {
    stopVoice();
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    }
    onBack();
  }, [stopVoice, onBack]);

  // Keyboard shortcuts (works great with Bluetooth clickers & foot pedals too)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      switch (e.key) {
        case ' ':
          e.preventDefault();
          handleTogglePrimary();
          break;
        case 'ArrowUp':
          e.preventDefault();
          onUpdateSettings({
            scrollSpeed: Math.min(260, settings.scrollSpeed + 10),
          });
          showHudTemporarily();
          break;
        case 'ArrowDown':
          e.preventDefault();
          onUpdateSettings({
            scrollSpeed: Math.max(10, settings.scrollSpeed - 10),
          });
          showHudTemporarily();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          if (settings.scrollMode === 'voice') {
            voiceTrackerRef.current.reset();
            setReadCursor((c) => Math.max(-1, c - 5));
          } else if (scrollRef.current) {
            scrollRef.current.scrollBy({ top: -120, behavior: 'smooth' });
          }
          break;
        case 'ArrowRight':
          e.preventDefault();
          if (settings.scrollMode === 'voice') {
            voiceTrackerRef.current.reset();
            setReadCursor((c) =>
              Math.min(speakableWords.length - 1, c + 5),
            );
          } else if (scrollRef.current) {
            scrollRef.current.scrollBy({ top: 120, behavior: 'smooth' });
          }
          break;
        case 'r':
        case 'R':
          e.preventDefault();
          handleReset();
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          onUpdateSettings({ mirrorHorizontal: !settings.mirrorHorizontal });
          showHudTemporarily();
          break;
        case 'v':
        case 'V':
          e.preventDefault();
          onUpdateSettings({
            scrollMode: settings.scrollMode === 'voice' ? 'auto' : 'voice',
          });
          showHudTemporarily();
          break;
        case 'f':
        case 'F':
          e.preventDefault();
          void handleToggleFullscreen();
          break;
        case 'Escape':
          if (settingsOpen) {
            setSettingsOpen(false);
          } else if (!document.fullscreenElement) {
            handleBack();
          }
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleTogglePrimary,
    handleReset,
    handleToggleFullscreen,
    handleBack,
    onUpdateSettings,
    showHudTemporarily,
    settings.scrollSpeed,
    settings.mirrorHorizontal,
    settings.scrollMode,
    settingsOpen,
    speakableWords.length,
  ]);

  const mirrorClass =
    settings.mirrorHorizontal && settings.mirrorVertical
      ? 'mirror-hv'
      : settings.mirrorHorizontal
        ? 'mirror-h'
        : settings.mirrorVertical
          ? 'mirror-v'
          : '';

  const theme = THEME_CLASSES[settings.theme];
  const progressPercent =
    speakableWords.length > 0
      ? Math.round(((readCursor + 1) / speakableWords.length) * 100)
      : 0;

  return (
    <div
      ref={rootRef}
      onMouseMove={showHudTemporarily}
      onClick={() => {
        if (isActiveSession) {
          setHudVisible((v) => !v);
        } else {
          setHudVisible(true);
        }
      }}
      className={`relative h-[100dvh] w-full overflow-hidden select-none ${theme.bg}`}
    >
      {/* Eyeline Guide */}
      {settings.showEyeline && (
        <div
          className="pointer-events-none fixed inset-x-0 z-20 flex items-center"
          style={{ top: `${settings.eyelinePercent}%` }}
        >
          <div className="ml-1 h-0 w-0 border-y-[7px] border-l-[11px] border-y-transparent border-l-indigo-500/80 sm:ml-2" />
          <div className="h-px flex-1 bg-indigo-500/20" />
          <div className="mr-1 h-0 w-0 border-y-[7px] border-r-[11px] border-y-transparent border-r-indigo-500/80 sm:mr-2" />
        </div>
      )}

      {/* Countdown Overlay */}
      {countdown !== null && countdown > 0 && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-black/50 backdrop-blur-xs">
          <div className="flex h-36 w-36 items-center justify-center rounded-full border-2 border-indigo-400/60 bg-zinc-950/90 text-7xl font-bold text-white shadow-2xl">
            {countdown}
          </div>
        </div>
      )}

      {/* Scrollable Mirrored Script Viewport */}
      <div
        ref={scrollRef}
        className={`prompter-scroll h-full w-full overflow-y-auto ${mirrorClass}`}
        style={{
          paddingLeft: `${settings.marginPercent}%`,
          paddingRight: `${settings.marginPercent}%`,
        }}
      >
        <div
          style={{
            paddingTop: `${settings.eyelinePercent}dvh`,
            paddingBottom: '72dvh',
            fontSize: `${settings.fontSize}px`,
            lineHeight: settings.lineHeight,
            fontFamily: FONT_STACKS[settings.fontFamily],
          }}
          className="font-medium tracking-tight break-words"
        >
          {tokens.map((tok, idx) => {
            if (tok.isNewline) {
              return <br key={idx} />;
            }

            if (tok.isCue) {
              return (
                <span
                  key={idx}
                  className={`mx-1 inline-block rounded-lg border px-2 py-0.5 align-middle text-[0.55em] font-semibold tracking-wide uppercase ${theme.cue}`}
                >
                  {tok.text}
                </span>
              );
            }

            if (!tok.isWord) {
              return (
                <span
                  key={idx}
                  className={
                    settings.scrollMode === 'voice'
                      ? theme.unread
                      : theme.autoText
                  }
                >
                  {tok.text}
                </span>
              );
            }

            const isRead = tok.wordIndex <= readCursor;
            const colorClass =
              settings.scrollMode === 'voice'
                ? isRead
                  ? theme.read
                  : theme.unread
                : theme.autoText;

            return (
              <span
                key={idx}
                data-word-index={tok.wordIndex}
                onClick={(e) => {
                  e.stopPropagation();
                  // Clicking any word jumps the voice cursor right before it so you can read from that word
                  const nextCursor = tok.wordIndex - 1;
                  readCursorRef.current = nextCursor;
                  voiceTrackerRef.current.reset();
                  setReadCursor(nextCursor);
                }}
                className={`cursor-pointer rounded transition-colors duration-200 hover:underline hover:decoration-indigo-500/60 ${colorClass}`}
              >
                {tok.text}
              </span>
            );
          })}
        </div>
      </div>

      {/* Floating Auto-Hiding HUD */}
      <PrompterHud
        visible={hudVisible}
        settings={settings}
        isPlaying={isPlaying}
        voiceStatus={voiceStatus}
        voiceMessage={voiceMessage}
        isFullscreen={isFullscreen}
        canFullscreen={canFullscreen}
        progressPercent={progressPercent}
        onBack={handleBack}
        onTogglePrimary={handleTogglePrimary}
        onReset={handleReset}
        onToggleMode={() =>
          onUpdateSettings({
            scrollMode: settings.scrollMode === 'voice' ? 'auto' : 'voice',
          })
        }
        onToggleMirrorH={() =>
          onUpdateSettings({ mirrorHorizontal: !settings.mirrorHorizontal })
        }
        onAdjustSpeed={(delta) =>
          onUpdateSettings({
            scrollSpeed: Math.max(10, Math.min(260, settings.scrollSpeed + delta)),
          })
        }
        onToggleFullscreen={() => void handleToggleFullscreen()}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Slide-Over Settings Drawer */}
      <SettingsDrawer
        open={settingsOpen}
        settings={settings}
        detectedLanguageLabel={detectedLang.label}
        onClose={() => setSettingsOpen(false)}
        onUpdate={onUpdateSettings}
      />
    </div>
  );
};
