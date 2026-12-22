import names from '../data/bangla_calendar.json' with { type: 'json' };
import { oneOf, whole } from '../options.ts';
import { open } from '../table.ts';
import { toBanglaDigits } from '../text/index.ts';
import { toBanglaDate } from './bangla.ts';
import { type DateInput, parseDate } from './dates.ts';

interface Name {
  number: number;
  bn: string;
  en: string;
}
export interface Season extends Name {
  /** The nearest English word, such as `monsoon`. */
  meaning: string;
}
const { months, seasons, weekdays } = /* @__PURE__ */ open(names) as {
  months: (Name & { season: number })[];
  seasons: Season[];
  weekdays: Name[];
};

export interface FormatDateOptions {
  lang?: 'bn' | 'en';
  /** Put the day of the week in front. */
  weekday?: boolean;
}

/** `formatBanglaDate('2026-12-16')` is `১ পৌষ ১৪৩৩`. */
export function formatBanglaDate(date: DateInput, options: FormatDateOptions = {}): string {
  const { lang = 'bn', weekday = false } = options;
  oneOf('lang', lang, ['bn', 'en']);
  const { year, month, day } = toBanglaDate(date);
  // 1970-01-01, day 0, was a Thursday.
  const dayOfWeek = (((parseDate(date).dayNumber + 3) % 7) + 7) % 7;
  const text = `${day} ${(months[month - 1] as Name)[lang]} ${year}`;
  const front = weekday ? `${(weekdays[dayOfWeek] as Name)[lang]}, ` : '';
  return front + (lang === 'bn' ? toBanglaDigits(text) : text);
}

/** The season of a Bangla month, 1 (Boishakh) to 12 (Chaitra). */
export function season(month: number): Season {
  const { season: number } = months[whole('month', month, 1, 12) - 1] as { season: number };
  return { ...(seasons[number - 1] as Season) };
}
