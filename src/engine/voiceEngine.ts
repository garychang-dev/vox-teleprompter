export type VoiceEngineStatus = 'idle' | 'starting' | 'listening' | 'unsupported' | 'error';

export interface VoiceTranscriptEvent {
  /** Latest combined interim/final text from the current recognition segment */
  transcript: string;
  isFinal: boolean;
}

export interface VoiceEngineCallbacks {
  onTranscript: (event: VoiceTranscriptEvent) => void;
  onStatusChange: (status: VoiceEngineStatus, message?: string) => void;
}

export interface VoiceEngine {
  readonly isSupported: boolean;
  start(lang: string, callbacks: VoiceEngineCallbacks): void;
  stop(): void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
}

interface SpeechRecognitionInstanceLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Browser-native Web Speech API implementation of VoiceEngine.
 * Handles auto-restart on silence pauses and deduplicates mobile interim updates.
 */
export class WebSpeechVoiceEngine implements VoiceEngine {
  private recognition: SpeechRecognitionInstanceLike | null = null;
  private shouldListen = false;
  private currentLang = 'en-US';
  private callbacks: VoiceEngineCallbacks | null = null;
  private restartTimer: number | null = null;
  private lastEmitted = '';

  get isSupported(): boolean {
    return getSpeechRecognitionCtor() !== null;
  }

  start(lang: string, callbacks: VoiceEngineCallbacks): void {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      callbacks.onStatusChange(
        'unsupported',
        'Voice scrolling is not supported in this browser. Try Chrome, Edge, or Safari — or use Auto-Scroll mode.',
      );
      return;
    }

    this.stop();
    this.shouldListen = true;
    this.currentLang = lang;
    this.callbacks = callbacks;
    this.lastEmitted = '';

    this.callbacks.onStatusChange('starting');
    this.spawnRecognition(Ctor);
  }

  stop(): void {
    this.shouldListen = false;
    if (this.restartTimer !== null) {
      window.clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.onerror = null;
        this.recognition.onresult = null;
        this.recognition.stop();
      } catch {
        // Ignore already-stopped errors
      }
      this.recognition = null;
    }
    this.callbacks?.onStatusChange('idle');
  }

  private spawnRecognition(Ctor: SpeechRecognitionConstructor): void {
    if (!this.shouldListen) return;

    this.lastEmitted = '';
    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.lang = this.currentLang;

    recognition.onstart = () => {
      if (this.shouldListen) {
        this.callbacks?.onStatusChange('listening');
      }
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      if (!this.shouldListen) return;

      // Combine the latest segment(s) starting from resultIndex (and previous one for context)
      const startIdx = Math.max(0, event.resultIndex - 1);
      const chunks: string[] = [];
      let isFinal = false;

      for (let i = startIdx; i < event.results.length; i++) {
        const res = event.results[i];
        if (res && res[0]?.transcript) {
          chunks.push(res[0].transcript.trim());
          if (i === event.results.length - 1 && res.isFinal) {
            isFinal = true;
          }
        }
      }

      const combined = chunks.join(' ').trim();
      if (!combined || combined === this.lastEmitted) return;
      this.lastEmitted = combined;

      this.callbacks?.onTranscript({ transcript: combined, isFinal });
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (!this.shouldListen) return;

      // Recoverable non-fatal errors (silence timeout / aborted during restart)
      if (event.error === 'no-speech' || event.error === 'aborted') {
        return;
      }

      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        this.shouldListen = false;
        this.callbacks?.onStatusChange(
          'error',
          'Microphone permission was denied. Please allow mic access in your browser settings.',
        );
        return;
      }

      if (event.error === 'audio-capture') {
        this.shouldListen = false;
        this.callbacks?.onStatusChange(
          'error',
          'No microphone was detected. Please check your audio input device.',
        );
        return;
      }

      if (event.error === 'network') {
        this.callbacks?.onStatusChange(
          'error',
          'Speech recognition network error. Check your internet connection.',
        );
      }
    };

    recognition.onend = () => {
      // Automatically restart if user still has Voice Mode enabled
      if (this.shouldListen) {
        this.restartTimer = window.setTimeout(() => {
          const NextCtor = getSpeechRecognitionCtor();
          if (NextCtor && this.shouldListen) {
            this.spawnRecognition(NextCtor);
          }
        }, 200);
      }
    };

    this.recognition = recognition;

    try {
      recognition.start();
    } catch {
      // If start fails (e.g. rapid restart), retry briefly
      if (this.shouldListen) {
        this.restartTimer = window.setTimeout(() => {
          const NextCtor = getSpeechRecognitionCtor();
          if (NextCtor && this.shouldListen) {
            this.spawnRecognition(NextCtor);
          }
        }, 400);
      }
    }
  }
}
