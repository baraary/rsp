import test from 'node:test';
import assert from 'node:assert/strict';
import {
  enumerateJalaliDateRange,
  getJalaliMonthLength,
  getJalaliWeekday,
  gregorianToJalali,
  isJalaliLeapYear,
  jalaliToGregorian,
  stepJalaliMonth,
  toPersianDigits,
} from './jalali';

test('gregorianToJalali converts known dates accurately', () => {
  // 2026-03-21 is 1405-01-01 (Nowruz 1405)
  assert.deepEqual(gregorianToJalali(2026, 3, 21), {year: 1405, month: 1, day: 1});
  // 2026-12-02 is 1405-09-11
  assert.deepEqual(gregorianToJalali(2026, 12, 2), {year: 1405, month: 9, day: 11});
  // Round-trip back to Gregorian
  assert.deepEqual(jalaliToGregorian(1405, 9, 11), {year: 2026, month: 12, day: 2});
});

test('Jalali leap year and Esfand month lengths are accurate', () => {
  assert.equal(isJalaliLeapYear(1403), true);
  assert.equal(getJalaliMonthLength(1403, 12), 30);

  assert.equal(isJalaliLeapYear(1404), false);
  assert.equal(getJalaliMonthLength(1404, 12), 29);

  assert.equal(getJalaliMonthLength(1405, 1), 31);
  assert.equal(getJalaliMonthLength(1405, 7), 30);
});

test('Jalali weekday index maps Saturday=0 and Friday=6', () => {
  // 2026-03-21 is Saturday (شنبه = 0)
  assert.equal(getJalaliWeekday(1405, 1, 1), 0);
  // 2026-03-27 is Friday (جمعه = 6)
  assert.equal(getJalaliWeekday(1405, 1, 7), 6);
});

test('enumerateJalaliDateRange spans across months accurately', () => {
  // Aban 1405 has 30 days: 1405-08-29, 1405-08-30, 1405-09-01, 1405-09-02 => 4 days
  const days = enumerateJalaliDateRange('1405-08-29', '1405-09-02');
  assert.equal(days.length, 4);
  assert.equal(days[0].dateKey, '1405-08-29');
  assert.equal(days[1].dateKey, '1405-08-30');
  assert.equal(days[2].dateKey, '1405-09-01');
  assert.equal(days[3].dateKey, '1405-09-02');
});

test('stepJalaliMonth handles year rollovers', () => {
  assert.deepEqual(stepJalaliMonth(1405, 12, 1), {year: 1406, month: 1});
  assert.deepEqual(stepJalaliMonth(1405, 1, -1), {year: 1404, month: 12});
  assert.equal(toPersianDigits('1405/09/11'), '۱۴۰۵/۰۹/۱۱');
});
