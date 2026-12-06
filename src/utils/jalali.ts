import type {DateKey, MonthKey} from '../types/schedule';

export interface JalaliDate {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export interface JalaliDayInfo {
  year: number;
  month: number;
  day: number;
  dateKey: DateKey;
  /** 0 = شنبه (Sat), 1 = یکشنبه, ..., 6 = جمعه (Fri) */
  weekdayIndex: number;
  weekdayName: string;
  weekdayShort: string;
  isFriday: boolean;
}

export const JALALI_MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

export const PERSIAN_WEEKDAYS = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنج‌شنبه',
  'جمعه',
] as const;

export const PERSIAN_WEEKDAYS_SHORT = [
  'ش',
  'ی',
  'د',
  'س',
  'چ',
  'پ',
  'ج',
] as const;

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function makeMonthKey(year: number, month: number): MonthKey {
  return `${year}-${pad2(month)}`;
}

export function makeDateKey(year: number, month: number, day: number): DateKey {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function parseMonthKey(key: MonthKey): {year: number; month: number} {
  const [y, m] = key.split('-').map(Number);
  return {year: y || 1405, month: m || 1};
}

export function parseDateKey(key: DateKey): JalaliDate | null {
  const parts = key.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [year, month, day] = parts;
  if (month < 1 || month > 12) return null;
  const maxDay = getJalaliMonthLength(year, month);
  if (day < 1 || day > maxDay) return null;
  return {year, month, day};
}

/**
 * Standard Borkowski algorithm for Jalali calendar conversion (accurate for 1178..1634 SH).
 */
const JALALI_BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192,
  2262, 2324, 2394, 2456, 3178,
];

function jalCal(jy: number) {
  let bl = JALALI_BREAKS.length;
  let gy = jy + 621;
  let leapJ = -14;
  let jp = JALALI_BREAKS[0];
  let jm = 0;
  let jump = 0;

  for (let i = 1; i < bl; i += 1) {
    jm = JALALI_BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + Math.trunc(jump / 33) * 8 + Math.trunc((jump % 33) / 4);
    jp = jm;
  }

  let n = jy - jp;
  leapJ = leapJ + Math.trunc(n / 33) * 8 + Math.trunc(((n % 33) + 3) / 4);
  if (jump % 33 === 4 && jump - n === 4) {
    leapJ += 1;
  }

  const leapG =
    Math.trunc(gy / 4) - Math.trunc((Math.trunc(gy / 100) + 1) * 3 / 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) {
    n = n - jump + Math.trunc((jump + 4) / 33) * 33;
  }
  let leap = (((n + 1) % 33) - 1) % 4;
  if (leap === -1) leap = 4;

  return {leap, gy, march};
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    Math.trunc((gy + Math.trunc((gm - 8) / 6) + 100100) * 1461 / 4) +
    Math.trunc((153 * ((gm + 9) % 12) + 2) / 5) +
    gd -
    34840408;
  d = d - Math.trunc((Math.trunc((gy + 100100 + Math.trunc((gm - 8) / 6)) / 100) * 3) / 4) + 752;
  return d;
}

function d2g(jdn: number): {year: number; month: number; day: number} {
  let j = 4 * jdn + 139361631;
  j = j + Math.trunc((Math.trunc((4 * jdn + 183187720) / 146097) * 3) / 4) * 4 - 3908;
  const i = Math.trunc((j % 1461) / 4) * 5 + 308;
  const gd = Math.trunc((i % 153) / 5) + 1;
  const gm = (Math.trunc(i / 153) % 12) + 1;
  const gy = Math.trunc(j / 1461) - 100100 + Math.trunc((8 - gm) / 6);
  return {year: gy, month: gm, day: gd};
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return (
    g2d(r.gy, 3, r.march) +
    (jm - 1) * 31 -
    Math.trunc(jm / 7) * (jm - 7) +
    jd -
    1
  );
}

function d2j(jdn: number): JalaliDate {
  const gy = d2g(jdn).year;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;

  if (k >= 0) {
    if (k <= 185) {
      const jm = 1 + Math.trunc(k / 31);
      const jd = (k % 31) + 1;
      return {year: jy, month: jm, day: jd};
    } else {
      k -= 186;
    }
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }

  const jm = 7 + Math.trunc(k / 30);
  const jd = (k % 30) + 1;
  return {year: jy, month: jm, day: jd};
}

export function isJalaliLeapYear(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

export function getJalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

export function gregorianToJalali(gy: number, gm: number, gd: number): JalaliDate {
  return d2j(g2d(gy, gm, gd));
}

export function jalaliToGregorian(jy: number, jm: number, jd: number): {year: number; month: number; day: number} {
  return d2g(j2d(jy, jm, jd));
}

/**
 * Returns 0 for شنبه (Saturday) through 6 for جمعه (Friday).
 */
export function getJalaliWeekday(jy: number, jm: number, jd: number): number {
  const g = jalaliToGregorian(jy, jm, jd);
  const jsDay = new Date(Date.UTC(g.year, g.month - 1, g.day)).getUTCDay(); // 0=Sun..6=Sat
  return (jsDay + 1) % 7; // 0=Sat, 1=Sun, ..., 6=Fri
}

export function getMonthDays(year: number, month: number): JalaliDayInfo[] {
  const len = getJalaliMonthLength(year, month);
  const days: JalaliDayInfo[] = [];
  for (let day = 1; day <= len; day += 1) {
    const weekdayIndex = getJalaliWeekday(year, month, day);
    days.push({
      year,
      month,
      day,
      dateKey: makeDateKey(year, month, day),
      weekdayIndex,
      weekdayName: PERSIAN_WEEKDAYS[weekdayIndex],
      weekdayShort: PERSIAN_WEEKDAYS_SHORT[weekdayIndex],
      isFriday: weekdayIndex === 6,
    });
  }
  return days;
}

export function formatJalaliMonthTitle(year: number, month: number): string {
  const name = JALALI_MONTH_NAMES[month - 1] ?? '';
  return `${name} ${toPersianDigits(year)}`;
}

export function formatJalaliDatePersian(dateKey: DateKey): string {
  const parsed = parseDateKey(dateKey);
  if (!parsed) return dateKey;
  return `${toPersianDigits(parsed.year)}/${toPersianDigits(pad2(parsed.month))}/${toPersianDigits(pad2(parsed.day))}`;
}

export function getCurrentJalaliDate(now: Date = new Date()): JalaliDate {
  return gregorianToJalali(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function stepJalaliMonth(year: number, month: number, delta: number): {year: number; month: number} {
  const total = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = ((total % 12) + 12) % 12 + 1;
  return {year: nextYear, month: nextMonth};
}

export function compareDateKeys(a: DateKey, b: DateKey): number {
  return a.localeCompare(b);
}

/**
 * Enumerates every Jalali day info between startDateKey and endDateKey inclusive.
 * Capped safely at 731 days (2 years) to prevent accidental huge loops.
 */
export function enumerateJalaliDateRange(startKey: DateKey, endKey: DateKey): JalaliDayInfo[] {
  const start = parseDateKey(startKey);
  const end = parseDateKey(endKey);
  if (!start || !end) return [];

  const startJdn = j2d(start.year, start.month, start.day);
  const endJdn = j2d(end.year, end.month, end.day);
  if (startJdn > endJdn) return [];

  const maxSpan = Math.min(endJdn - startJdn + 1, 731);
  const result: JalaliDayInfo[] = [];

  for (let i = 0; i < maxSpan; i += 1) {
    const j = d2j(startJdn + i);
    const weekdayIndex = getJalaliWeekday(j.year, j.month, j.day);
    result.push({
      year: j.year,
      month: j.month,
      day: j.day,
      dateKey: makeDateKey(j.year, j.month, j.day),
      weekdayIndex,
      weekdayName: PERSIAN_WEEKDAYS[weekdayIndex],
      weekdayShort: PERSIAN_WEEKDAYS_SHORT[weekdayIndex],
      isFriday: weekdayIndex === 6,
    });
  }

  return result;
}
