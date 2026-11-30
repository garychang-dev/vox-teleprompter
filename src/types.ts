export type FontFamilyOption = 'sans' | 'serif' | 'mono' | 'rounded';

export type ScrollMode = 'auto' | 'voice';

export type ThemeMode = 'dark' | 'high-contrast' | 'light';

export interface ScriptItem {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
}

export interface PrompterSettings {
  fontFamily: FontFamilyOption;
  fontSize: number; // px (20 - 120)
  lineHeight: number; // multiplier (1.1 - 2.2)
  marginPercent: number; // 0 - 40 per side
  mirrorHorizontal: boolean;
  mirrorVertical: boolean;
  scrollSpeed: number; // pixels per second (10 - 300)
  scrollMode: ScrollMode;
  language: string; // 'auto' or BCP-47 tag like 'en-US'
  showEyeline: boolean;
  eyelinePercent: number; // 15 - 50 (% from top)
  countdownSeconds: number; // 0 or 3
  theme: ThemeMode;
}

export interface WordToken {
  /** Global sequential index for speakable words; -1 for whitespace/punctuation/newlines/cues */
  wordIndex: number;
  /** Original raw text slice */
  text: string;
  /** Normalized lowercase alphanumeric form for matching */
  normalized: string;
  /** True if this token is a speakable word */
  isWord: boolean;
  /** True if this token is a newline */
  isNewline: boolean;
  /** True if this token is a stage cue like [PAUSE] */
  isCue: boolean;
}

export const DEFAULT_SETTINGS: PrompterSettings = {
  fontFamily: 'sans',
  fontSize: 52,
  lineHeight: 1.45,
  marginPercent: 12,
  mirrorHorizontal: false,
  mirrorVertical: false,
  scrollSpeed: 65,
  scrollMode: 'voice',
  language: 'auto',
  showEyeline: true,
  eyelinePercent: 32,
  countdownSeconds: 0,
  theme: 'dark',
};

export const SAMPLE_SCRIPT = `Welcome to Vox Teleprompter!

Paste your script in the editor, adjust your font size and margins, and press Start Prompter when you are ready.

[PAUSE]

In Voice mode, simply tap the microphone button and start speaking naturally. As you read each word out loud, unread grey words smoothly turn bright white and the screen follows your voice automatically.

If you ever want to redo a sentence, just click or tap any word to jump straight back to it. You can also switch to Auto-Scroll mode, flip the display horizontally or vertically for beam-splitter mirror rigs, and use keyboard shortcuts like Space to play or pause.`;

export const SUPPORTED_LANGUAGES: { code: string; label: string }[] = [
  { code: 'auto', label: 'Auto (detect from script)' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'en-CA', label: 'English (Canada)' },
  { code: 'en-AU', label: 'English (Australia)' },
  { code: 'fr-FR', label: 'French (France)' },
  { code: 'fr-CA', label: 'French (Canada)' },
  { code: 'es-ES', label: 'Spanish (Spain)' },
  { code: 'es-MX', label: 'Spanish (Mexico)' },
  { code: 'de-DE', label: 'German' },
  { code: 'it-IT', label: 'Italian' },
  { code: 'pt-BR', label: 'Portuguese (Brazil)' },
  { code: 'pt-PT', label: 'Portuguese (Portugal)' },
  { code: 'nl-NL', label: 'Dutch' },
  { code: 'ja-JP', label: 'Japanese' },
  { code: 'ko-KR', label: 'Korean' },
  { code: 'zh-CN', label: 'Chinese (Simplified)' },
  { code: 'zh-TW', label: 'Chinese (Traditional)' },
];
