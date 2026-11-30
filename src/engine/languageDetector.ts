import { franc } from 'franc-min';
import { SUPPORTED_LANGUAGES } from '../types';

const ISO3_TO_BCP47: Record<string, string> = {
  eng: 'en-US',
  fra: 'fr-FR',
  spa: 'es-ES',
  deu: 'de-DE',
  ita: 'it-IT',
  por: 'pt-BR',
  nld: 'nl-NL',
  jpn: 'ja-JP',
  kor: 'ko-KR',
  cmn: 'zh-CN',
  zho: 'zh-CN',
};

/**
 * Detects a BCP-47 speech recognition language tag from the pasted script text.
 */
export function detectScriptLanguage(text: string): {
  code: string;
  label: string;
} {
  const cleaned = text.replace(/\[[^\]\r\n]{1,40}\]/g, ' ').trim();

  // Fast Unicode script checks for CJK (works even on very short scripts)
  if (/[\u3040-\u30ff]/.test(cleaned)) {
    return getLanguageInfo('ja-JP');
  }
  if (/[\uac00-\ud7af]/.test(cleaned)) {
    return getLanguageInfo('ko-KR');
  }
  if (/[\u4e00-\u9fff]/.test(cleaned)) {
    return getLanguageInfo('zh-CN');
  }

  if (cleaned.length >= 20) {
    const iso3 = franc(cleaned, { minLength: 10 });
    if (iso3 && iso3 !== 'und' && ISO3_TO_BCP47[iso3]) {
      return getLanguageInfo(ISO3_TO_BCP47[iso3]);
    }
  }

  // Fallback to browser language if supported, otherwise en-US
  if (typeof navigator !== 'undefined' && navigator.language) {
    const exact = SUPPORTED_LANGUAGES.find(
      (l) => l.code.toLowerCase() === navigator.language.toLowerCase(),
    );
    if (exact && exact.code !== 'auto') {
      return exact;
    }
    const prefix = navigator.language.split('-')[0].toLowerCase();
    const partial = SUPPORTED_LANGUAGES.find(
      (l) => l.code !== 'auto' && l.code.toLowerCase().startsWith(`${prefix}-`),
    );
    if (partial) {
      return partial;
    }
  }

  return getLanguageInfo('en-US');
}

export function getLanguageInfo(code: string): { code: string; label: string } {
  const match = SUPPORTED_LANGUAGES.find((l) => l.code === code);
  if (match) return match;
  return { code: 'en-US', label: 'English (US)' };
}
