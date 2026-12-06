import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialAppData, DEFAULT_DOCTORS, DEFAULT_STAFF} from '../data/defaults';
import type {DateKey, DoctorDayEntry, ShiftCode} from '../types/schedule';
import {makeDateKey} from './jalali';
import {
  calculateDoctorOnCallReport,
  calculateStaffSummaries,
  detectDoctorScheduleIssues,
  detectStaffConflicts,
  getShiftWeight,
  parseShiftInput,
} from './scheduling';

test('getShiftWeight matches exact radiology shift specifications', () => {
  assert.equal(getShiftWeight('D'), 1);
  assert.equal(getShiftWeight('E'), 1);
  assert.equal(getShiftWeight('N'), 2);
  assert.equal(getShiftWeight('DE'), 2);
  assert.equal(getShiftWeight('De'), 1.5);
  assert.equal(getShiftWeight('EN'), 3);
  assert.equal(getShiftWeight('DEN'), 4);
  assert.equal(getShiftWeight('م'), 0);
  assert.equal(getShiftWeight('-'), 0);
  assert.equal(getShiftWeight(''), 0);
});

test('parseShiftInput preserves case-sensitive De vs DE', () => {
  assert.equal(parseShiftInput('De'), 'De');
  assert.equal(parseShiftInput('DE'), 'DE');
  assert.equal(parseShiftInput('de'), 'DE');
  assert.equal(parseShiftInput('den'), 'DEN');
  assert.equal(parseShiftInput('م'), 'م');
  assert.equal(parseShiftInput('-'), '-');
  assert.equal(parseShiftInput('invalid'), null);
});

test('calculateStaffSummaries counts total shifts, nights, and leaves accurately', () => {
  const monthSchedule: Record<string, Record<number, ShiftCode>> = {
    'st-naeimi': {
      1: 'D', // 1
      2: 'De', // 1.5
      3: 'E', // 1
      4: 'DE', // 2
      5: 'N', // 2 (night 1)
      6: '-', // 0
      7: 'EN', // 3 (night 2)
      8: '-', // 0
      9: 'DEN', // 4 (night 3)
      10: 'م', // 0 (leave 1)
    },
  };

  const summaries = calculateStaffSummaries(DEFAULT_STAFF, monthSchedule, 30, 1.5);
  const naeimi = summaries.find((s) => s.staffId === 'st-naeimi');
  assert.ok(naeimi);
  assert.equal(naeimi.totalShifts, 14.5);
  assert.equal(naeimi.nightCount, 3);
  assert.equal(naeimi.leaveDays, 1);
  assert.equal(naeimi.workedDays, 7);
});

test('detectStaffConflicts catches night-to-morning turnaround, consecutive 24h, and missing radiographer coverage', () => {
  const monthSchedule: Record<string, Record<number, ShiftCode>> = {
    'st-naeimi': {
      1: 'N',
      2: 'D', // Night-to-morning conflict!
    },
    'st-sadeghi': {
      1: 'DEN',
      2: 'DEN', // Consecutive 24h conflict!
    },
  };

  const conflicts = detectStaffConflicts(DEFAULT_STAFF, monthSchedule, 1405, 9, {});
  assert.ok(
    conflicts.some((c) => c.type === 'night_to_morning' && c.staffId === 'st-naeimi' && c.day === 1),
    'Expected night-to-morning conflict for st-naeimi on day 1->2'
  );
  assert.ok(
    conflicts.some((c) => c.type === 'consecutive_24h' && c.staffId === 'st-sadeghi' && c.day === 1),
    'Expected consecutive 24h conflict for st-sadeghi on day 1->2'
  );
  // Day 3 has 0 radiographers scheduled -> coverage errors must trigger
  assert.ok(
    conflicts.some((c) => c.type === 'missing_radiographer_morning' && c.day === 3),
    'Expected missing radiographer morning coverage alert on day 3'
  );
});

test('calculateDoctorOnCallReport credits holiday day (1) + evening/night (1) and attributes Ramezanpour/Absi/Salimbahrami to Davanlou', () => {
  // 1405-01-01 is Saturday (working day), 1405-01-02 is Sunday (marked as custom holiday),
  // 1405-01-07 is Friday (automatic holiday).
  const doctorSchedules: Record<DateKey, DoctorDayEntry> = {
    '1405-01-01': {
      // Normal day: morning clinic does NOT count as on-call; evening/night counts as 1
      morningDoctorId: 'doc-davanlou',
      onCallDoctorId: 'doc-ramezanpour', // Credited to دکتر دوانلو (+1 evening/night)
    },
    '1405-01-02': {
      // Custom holiday: morning counts as 1 holiday on-call; evening/night counts as 1
      morningDoctorId: 'doc-absi', // Credited to دکتر دوانلو (+1 holiday)
      onCallDoctorId: 'doc-salimbahrami', // Credited to دکتر دوانلو (+1 evening/night)
    },
    '1405-01-07': {
      // Friday (auto holiday): both slots count as 1 each
      morningDoctorId: 'doc-mehdipour', // +1 holiday for Mehdipour
      onCallDoctorId: 'doc-mehdipour', // +1 evening/night for Mehdipour
    },
  };

  const report = calculateDoctorOnCallReport(
    DEFAULT_DOCTORS,
    doctorSchedules,
    {'1405-01-02': true},
    '1405-01-01',
    '1405-01-07'
  );

  assert.equal(report.daysCount, 7);
  assert.equal(report.holidaysCount, 2); // Day 2 (custom) + Day 7 (Friday)

  const davanlou = report.rows.find((r) => r.doctorId === 'doc-davanlou');
  assert.ok(davanlou);
  assert.equal(davanlou.holidayOnCalls, 1);
  assert.equal(davanlou.eveningNightOnCalls, 2);
  assert.equal(davanlou.totalOnCalls, 3);
  assert.equal(davanlou.directTotal, 0);
  assert.equal(davanlou.delegatedTotal, 3);
  assert.equal(davanlou.morningClinicDays, 1);
  assert.equal(davanlou.delegatedBreakdown.length, 3);

  const mehdipour = report.rows.find((r) => r.doctorId === 'doc-mehdipour');
  assert.ok(mehdipour);
  assert.equal(mehdipour.holidayOnCalls, 1);
  assert.equal(mehdipour.eveningNightOnCalls, 1);
  assert.equal(mehdipour.totalOnCalls, 2);
  assert.equal(mehdipour.directTotal, 2);
});

test('Azar 1405 seed schedule has valid doctors coverage and accurate Salimbahrami attribution to Davanlou', () => {
  const appData = createInitialAppData(1405, 9);
  const azarStaff = appData.staffSchedules['1405-09'];
  assert.ok(azarStaff);

  const summaries = calculateStaffSummaries(appData.staff, azarStaff, 30, 1.5);
  const suraki = summaries.find((s) => s.staffId === 'st-suraki');
  assert.ok(suraki);
  assert.equal(suraki.counts.De, 18); // 18 De shifts in Azar 1405

  const naeimi = summaries.find((s) => s.staffId === 'st-naeimi');
  assert.ok(naeimi);
  assert.equal(naeimi.nightCount, 5); // 4 DEN + 1 N

  const issues = detectDoctorScheduleIssues(1405, 9, appData.doctorSchedules, {});
  assert.equal(issues.length, 0);

  const report = calculateDoctorOnCallReport(
    appData.doctors,
    appData.doctorSchedules,
    {},
    makeDateKey(1405, 9, 1),
    makeDateKey(1405, 9, 30)
  );
  const davanlou = report.rows.find((r) => r.doctorId === 'doc-davanlou');
  assert.ok(davanlou);
  // Salimbahrami covers 1 holiday (day 6) + 2 evening/nights (days 12, 26) -> 3 credited to Davanlou
  assert.equal(davanlou.delegatedTotal, 3);
});
