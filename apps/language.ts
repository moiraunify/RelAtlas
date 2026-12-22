import cs from './locales/cs.json' with { type: 'json' };
import de from './locales/de.json' with { type: 'json' };
import en from './locales/en.json' with { type: 'json' };
import es from './locales/es.json' with { type: 'json' };
import fi from './locales/fi.json' with { type: 'json' };
import fr from './locales/fr.json' with { type: 'json' };
import hu from './locales/hu.json' with { type: 'json' };
import is from './locales/is.json' with { type: 'json' };
import it from './locales/it.json' with { type: 'json' };
import ja from './locales/ja.json' with { type: 'json' };
import ko from './locales/ko.json' with { type: 'json' };
import nb from './locales/nb.json' with { type: 'json' };
import pl from './locales/pl.json' with { type: 'json' };
import pt from './locales/pt.json' with { type: 'json' };
import ru from './locales/ru.json' with { type: 'json' };
import th from './locales/th.json' with { type: 'json' };
import uk from './locales/uk.json' with { type: 'json' };
import vi from './locales/vi.json' with { type: 'json' };
import zhCN from './locales/zh-CN.json' with { type: 'json' };
import zhHK from './locales/zh-HK.json' with { type: 'json' };

// Keep the system option first and list languages by locale code.
export const languageNames = {
  'cs': 'Čeština',
  'de': 'Deutsch',
  'en': 'English',
  'es': 'Español',
  'fi': 'Suomi',
  'fr': 'Français',
  'hu': 'Magyar',
  'is': 'Íslenska',
  'it': 'Italiano',
  'ja': '日本語',
  'ko': '한국어',
  'nb': 'Norsk bokmål',
  'pl': 'Polski',
  'pt': 'Português',
  'ru': 'Русский',
  'th': 'ไทย',
  'uk': 'Українська',
  'vi': 'Tiếng Việt',
  'zh-CN': '简体中文',
  'zh-HK': '繁體中文',
} as const;

export type Locale = keyof typeof languageNames;
export type Language = Locale | 'system';
export const languages: readonly Language[] = ['system', ...Object.keys(languageNames) as Locale[]];

export type Message = keyof typeof zhCN;
export const translations: Record<Locale, Record<Message, string>> = {
  cs,
  de,
  en,
  es,
  fi,
  fr,
  hu,
  is,
  it,
  ja,
  ko,
  nb,
  pl,
  pt,
  ru,
  th,
  uk,
  vi,
  'zh-CN': zhCN,
  'zh-HK': zhHK,
};

export function isLanguage(value: unknown): value is Language {
  return languages.some(language => language === value);
}

// Keep explicit Traditional Chinese preferences saved by earlier releases.
export function readLanguage(value: unknown): Language {
  if (value === 'zh-TW') return 'zh-HK';
  return isLanguage(value) ? value : 'system';
}

export function resolveLocale(language: Language, system: string): Locale {
  if (language !== 'system') return language;
  try {
    const locale = new Intl.Locale(system.replaceAll('_', '-')).maximize();
    if (locale.language === 'zh') return locale.script === 'Hant' ? 'zh-HK' : 'zh-CN';
    if (locale.language === 'no' || locale.language === 'nn') return 'nb';
    if (isLanguage(locale.language) && locale.language !== 'system') return locale.language;
  } catch { /* Invalid system locale. */ }
  return 'en';
}

export function translate(locale: Locale, key: Message): string {
  return translations[locale][key];
}
