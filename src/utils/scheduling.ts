import type {
  DateKey,
  DelegatedOnCallDetail,
  Doctor,
  DoctorDayEntry,
  DoctorOnCallSummaryRow,
  DoctorScheduleIssue,
  ScheduleConflict,
  ShiftCode,
  StaffMember,
  StaffRole,
  StaffSummaryRow,
} from '../types/schedule';
import {enumerateJalaliDateRange, getMonthDays, makeDateKey, toPersianDigits} from './jalali';

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  supervisor: 'مسئول بخش',
  radiographer: 'پرتوکار',
  reception: 'پذیرش',
  service: 'خدمات و آماده‌ساز',
};

export interface ShiftMeta {
  code: ShiftCode;
  label: string;
  shortDesc: string;
  defaultWeight: number;
  cellClass: string;
  printClass: string;
}

export const SHIFT_DEFINITIONS: ShiftMeta[] = [
  {
    code: 'D',
    label: 'صبح‌کار',
    shortDesc: '۱ شیفت',
    defaultWeight: 1,
    cellClass: 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100',
    printClass: 'bg-sky-50 text-sky-950',
  },
  {
    code: 'De',
    label: 'صبح و نیم‌عصر (تا ۱۶)',
    shortDesc: '۱.۵ شیفت',
    defaultWeight: 1.5,
    cellClass: 'bg-cyan-50 text-cyan-900 border-cyan-200 hover:bg-cyan-100',
    printClass: 'bg-cyan-50 text-cyan-950',
  },
  {
    code: 'E',
    label: 'عصرکار',
    shortDesc: '۱ شیفت',
    defaultWeight: 1,
    cellClass: 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100',
    printClass: 'bg-amber-50 text-amber-950',
  },
  {
    code: 'DE',
    label: 'صبح و عصر (لانگ)',
    shortDesc: '۲ شیفت',
    defaultWeight: 2,
    cellClass: 'bg-teal-50 text-teal-900 border-teal-200 hover:bg-teal-100',
    printClass: 'bg-teal-50 text-teal-950',
  },
  {
    code: 'N',
    label: 'شب‌کار',
    shortDesc: '۲ شیفت',
    defaultWeight: 2,
    cellClass: 'bg-indigo-50 text-indigo-900 border-indigo-200 hover:bg-indigo-100',
    printClass: 'bg-indigo-50 text-indigo-950',
  },
  {
    code: 'EN',
    label: 'عصر و شب',
    shortDesc: '۳ شیفت',
    defaultWeight: 3,
    cellClass: 'bg-violet-50 text-violet-900 border-violet-200 hover:bg-violet-100',
    printClass: 'bg-violet-50 text-violet-950',
  },
  {
    code: 'DEN',
    label: 'شیفت ۲۴ ساعته',
    shortDesc: '۴ شیفت',
    defaultWeight: 4,
    cellClass: 'bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100',
    printClass: 'bg-rose-50 text-rose-950',
  },
  {
    code: 'م',
    label: 'مرخصی',
    shortDesc: 'مرخصی',
    defaultWeight: 0,
    cellClass: 'bg-stone-100 text-stone-700 border-stone-300 hover:bg-stone-200',
    printClass: 'bg-stone-100 text-stone-800',
  },
  {
    code: '-',
    label: 'آف / استراحت',
    shortDesc: 'آف',
    defaultWeight: 0,
    cellClass: 'bg-white text-slate-300 border-slate-200 hover:bg-slate-50',
    printClass: 'bg-white text-slate-400',
  },
];

export const SHIFT_MAP: Record<ShiftCode, ShiftMeta> = SHIFT_DEFINITIONS.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {
    '': {
      code: '',
      label: 'آف / خالی',
      shortDesc: 'آف',
      defaultWeight: 0,
      cellClass: 'bg-white text-slate-300 border-slate-200 hover:bg-slate-50',
      printClass: 'bg-white text-slate-400',
    },
  } as Record<ShiftCode, ShiftMeta>
);

export function getShiftWeight(code: ShiftCode, deShiftWeight = 1.5): number {
  switch (code) {
    case 'D':
      return 1;
    case 'E':
      return 1;
    case 'N':
      return 2;
    case 'DE':
      return 2;
    case 'De':
      return deShiftWeight;
    case 'EN':
      return 3;
    case 'DEN':
      return 4;
    case 'م':
    case '-':
    case '':
    default:
      return 0;
  }
}

export function isMorningShift(code: ShiftCode): boolean {
  return code === 'D' || code === 'De' || code === 'DE' || code === 'DEN';
}

export function isEveningShift(code: ShiftCode): boolean {
  return code === 'E' || code === 'DE' || code === 'EN' || code === 'DEN';
}

export function isNightShift(code: ShiftCode): boolean {
  return code === 'N' || code === 'EN' || code === 'DEN';
}

export function isOffShift(code: ShiftCode): boolean {
  return code === '' || code === '-';
}

export function isHolidayDate(
  dateKey: DateKey,
  isFriday: boolean,
  customHolidays: Record<DateKey, boolean>
): boolean {
  if (Object.prototype.hasOwnProperty.call(customHolidays, dateKey)) {
    return Boolean(customHolidays[dateKey]);
  }
  return isFriday;
}

export function calculateStaffSummaries(
  staff: StaffMember[],
  monthSchedule: Record<string, Record<number, ShiftCode>>,
  daysInMonth: number,
  deShiftWeight = 1.5
): StaffSummaryRow[] {
  return staff
    .filter((s) => s.active)
    .map((member) => {
      const row = monthSchedule[member.id] ?? {};
      const counts = {
        D: 0,
        De: 0,
        E: 0,
        DE: 0,
        N: 0,
        EN: 0,
        DEN: 0,
        م: 0,
      };
      let totalShifts = 0;
      let nightCount = 0;
      let leaveDays = 0;
      let offDays = 0;
      let workedDays = 0;

      for (let day = 1; day <= daysInMonth; day += 1) {
        const code = row[day] ?? '';
        if (code === '' || code === '-') {
          offDays += 1;
          continue;
        }
        if (code === 'م') {
          leaveDays += 1;
          counts['م'] += 1;
          continue;
        }
        workedDays += 1;
        counts[code] += 1;
        totalShifts += getShiftWeight(code, deShiftWeight);
        if (isNightShift(code)) {
          nightCount += 1;
        }
      }

      // Normalize floating-point arithmetic (e.g., 1.5 + 1.5)
      totalShifts = Math.round(totalShifts * 100) / 100;

      return {
        staffId: member.id,
        staffName: member.name,
        role: member.role,
        totalShifts,
        nightCount,
        leaveDays,
        offDays,
        workedDays,
        counts,
      };
    });
}

export function detectStaffConflicts(
  staff: StaffMember[],
  monthSchedule: Record<string, Record<number, ShiftCode>>,
  year: number,
  month: number,
  customHolidays: Record<DateKey, boolean>
): ScheduleConflict[] {
  const activeStaff = staff.filter((s) => s.active);
  const days = getMonthDays(year, month);
  const conflicts: ScheduleConflict[] = [];

  // Check if month has at least one shift scheduled before raising coverage gap alerts
  let hasAnyScheduledShift = false;
  for (const member of activeStaff) {
    const row = monthSchedule[member.id];
    if (!row) continue;
    for (const dayInfo of days) {
      const c = row[dayInfo.day] ?? '';
      if (c && c !== '-') {
        hasAnyScheduledShift = true;
        break;
      }
    }
    if (hasAnyScheduledShift) break;
  }

  // 1. Per-staff turnaround & fatigue conflicts
  for (const member of activeStaff) {
    const row = monthSchedule[member.id] ?? {};
    let consecutiveNights = 0;

    for (let i = 0; i < days.length; i += 1) {
      const day = days[i].day;
      const code = row[day] ?? '';
      const nextCode = i + 1 < days.length ? row[days[i + 1].day] ?? '' : '';

      if (isNightShift(code)) {
        consecutiveNights += 1;
        if (consecutiveNights === 3) {
          conflicts.push({
            id: `excess-nights-${member.id}-${day}`,
            type: 'excessive_nights',
            severity: 'warning',
            day,
            staffId: member.id,
            staffName: member.name,
            message: `${member.name}: ۳ شب‌کاری متوالی منتهی به روز ${toPersianDigits(day)}`,
          });
        }
      } else {
        consecutiveNights = 0;
      }

      if (i + 1 < days.length) {
        const nextDay = days[i + 1].day;
        if (code === 'DEN' && nextCode === 'DEN') {
          conflicts.push({
            id: `consec-24h-${member.id}-${day}`,
            type: 'consecutive_24h',
            severity: 'error',
            day,
            nextDay,
            staffId: member.id,
            staffName: member.name,
            message: `${member.name}: دو شیفت ۲۴ ساعته (DEN) متوالی در روزهای ${toPersianDigits(day)} و ${toPersianDigits(nextDay)}`,
          });
        } else if (isNightShift(code) && isMorningShift(nextCode)) {
          conflicts.push({
            id: `night-morning-${member.id}-${day}`,
            type: 'night_to_morning',
            severity: 'error',
            day,
            nextDay,
            staffId: member.id,
            staffName: member.name,
            message: `${member.name}: تداخل شب‌کاری (${code}) روز ${toPersianDigits(day)} با شیفت صبح (${nextCode}) روز ${toPersianDigits(nextDay)}`,
          });
        }
      }
    }
  }

  // 2. Daily shift coverage checks (only when the month has at least some schedule data)
  if (hasAnyScheduledShift) {
    const radiographers = activeStaff.filter((s) => s.role === 'radiographer');
    const receptionists = activeStaff.filter((s) => s.role === 'reception');

    for (const dayInfo of days) {
      const day = dayInfo.day;
      const holiday = isHolidayDate(dayInfo.dateKey, dayInfo.isFriday, customHolidays);

      if (radiographers.length > 0) {
        const radMorning = radiographers.filter((r) => isMorningShift(monthSchedule[r.id]?.[day] ?? '')).length;
        const radEvening = radiographers.filter((r) => isEveningShift(monthSchedule[r.id]?.[day] ?? '')).length;
        const radNight = radiographers.filter((r) => isNightShift(monthSchedule[r.id]?.[day] ?? '')).length;

        if (radMorning === 0) {
          conflicts.push({
            id: `cov-rad-m-${day}`,
            type: 'missing_radiographer_morning',
            severity: 'error',
            day,
            message: `روز ${toPersianDigits(day)} (${dayInfo.weekdayName}): بدون پرتوکار در شیفت صبح`,
          });
        }
        if (radEvening === 0) {
          conflicts.push({
            id: `cov-rad-e-${day}`,
            type: 'missing_radiographer_evening',
            severity: 'error',
            day,
            message: `روز ${toPersianDigits(day)} (${dayInfo.weekdayName}): بدون پرتوکار در شیفت عصر`,
          });
        }
        if (radNight === 0) {
          conflicts.push({
            id: `cov-rad-n-${day}`,
            type: 'missing_radiographer_night',
            severity: 'error',
            day,
            message: `روز ${toPersianDigits(day)} (${dayInfo.weekdayName}): بدون پرتوکار در شیفت شب`,
          });
        }
      }

      if (receptionists.length > 0 && !holiday) {
        const recMorning = receptionists.filter((r) => isMorningShift(monthSchedule[r.id]?.[day] ?? '')).length;
        const recEvening = receptionists.filter((r) => isEveningShift(monthSchedule[r.id]?.[day] ?? '')).length;

        if (recMorning === 0) {
          conflicts.push({
            id: `cov-rec-m-${day}`,
            type: 'missing_reception_morning',
            severity: 'warning',
            day,
            message: `روز ${toPersianDigits(day)} (${dayInfo.weekdayName}): بدون پرسنل پذیرش در شیفت صبح`,
          });
        }
        if (recEvening === 0) {
          conflicts.push({
            id: `cov-rec-e-${day}`,
            type: 'missing_reception_evening',
            severity: 'warning',
            day,
            message: `روز ${toPersianDigits(day)} (${dayInfo.weekdayName}): بدون پرسنل پذیرش در شیفت عصر`,
          });
        }
      }
    }
  }

  return conflicts;
}

export interface DailyCoverageCounts {
  day: number;
  radiographerMorning: number;
  radiographerEvening: number;
  radiographerNight: number;
  receptionMorning: number;
  receptionEvening: number;
}

export function calculateDailyCoverage(
  staff: StaffMember[],
  monthSchedule: Record<string, Record<number, ShiftCode>>,
  daysInMonth: number
): DailyCoverageCounts[] {
  const active = staff.filter((s) => s.active);
  const rads = active.filter((s) => s.role === 'radiographer');
  const recs = active.filter((s) => s.role === 'reception');

  const result: DailyCoverageCounts[] = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    result.push({
      day,
      radiographerMorning: rads.filter((r) => isMorningShift(monthSchedule[r.id]?.[day] ?? '')).length,
      radiographerEvening: rads.filter((r) => isEveningShift(monthSchedule[r.id]?.[day] ?? '')).length,
      radiographerNight: rads.filter((r) => isNightShift(monthSchedule[r.id]?.[day] ?? '')).length,
      receptionMorning: recs.filter((r) => isMorningShift(monthSchedule[r.id]?.[day] ?? '')).length,
      receptionEvening: recs.filter((r) => isEveningShift(monthSchedule[r.id]?.[day] ?? '')).length,
    });
  }
  return result;
}

/**
 * Calculates on-call credits across an arbitrary Jalali date range [startDateKey, endDateKey].
 * Rules:
 * - Holiday daytime ultrasound/on-call slot (روز تعطیل): 1 on-call credit
 * - Evening/Night on-call slot (شیفت عصر و شب): 1 on-call credit
 * - Doctors with `onCallCreditToId` (دکتر رمضان‌پور، دکتر عبسی، دکتر سلیم‌بهرامی) have their
 *   on-call duties credited to their target doctor (دکتر دوانلو), with full delegated breakdown.
 */
export function calculateDoctorOnCallReport(
  doctors: Doctor[],
  doctorSchedules: Record<DateKey, DoctorDayEntry>,
  customHolidays: Record<DateKey, boolean>,
  startDateKey: DateKey,
  endDateKey: DateKey
): {
  daysCount: number;
  holidaysCount: number;
  rows: DoctorOnCallSummaryRow[];
  totalHolidayOnCalls: number;
  totalEveningNightOnCalls: number;
  grandTotalOnCalls: number;
} {
  const doctorMap = new Map(doctors.map((d) => [d.id, d]));
  const billingDoctors = doctors.filter((d) => d.active && !d.onCallCreditToId);

  const summaryMap = new Map<string, DoctorOnCallSummaryRow>();
  const delegatedMaps = new Map<string, Map<string, DelegatedOnCallDetail>>();

  for (const doc of billingDoctors) {
    summaryMap.set(doc.id, {
      doctorId: doc.id,
      doctorName: doc.name,
      holidayOnCalls: 0,
      eveningNightOnCalls: 0,
      totalOnCalls: 0,
      directHolidayOnCalls: 0,
      directEveningNightOnCalls: 0,
      directTotal: 0,
      delegatedTotal: 0,
      delegatedBreakdown: [],
      morningClinicDays: 0,
    });
    delegatedMaps.set(doc.id, new Map());
  }

  const rangeDays = enumerateJalaliDateRange(startDateKey, endDateKey);
  let holidaysCount = 0;

  const creditDuty = (assignedId: string, kind: 'holiday' | 'eveningNight') => {
    if (!assignedId) return;
    const assignedDoc = doctorMap.get(assignedId);
    if (!assignedDoc) return;

    const targetId = assignedDoc.onCallCreditToId || assignedDoc.id;
    let targetRow = summaryMap.get(targetId);
    if (!targetRow) {
      const targetDoc = doctorMap.get(targetId);
      if (!targetDoc) return;
      targetRow = {
        doctorId: targetDoc.id,
        doctorName: targetDoc.name,
        holidayOnCalls: 0,
        eveningNightOnCalls: 0,
        totalOnCalls: 0,
        directHolidayOnCalls: 0,
        directEveningNightOnCalls: 0,
        directTotal: 0,
        delegatedTotal: 0,
        delegatedBreakdown: [],
        morningClinicDays: 0,
      };
      summaryMap.set(targetId, targetRow);
      delegatedMaps.set(targetId, new Map());
    }

    if (kind === 'holiday') {
      targetRow.holidayOnCalls += 1;
    } else {
      targetRow.eveningNightOnCalls += 1;
    }
    targetRow.totalOnCalls += 1;

    if (assignedDoc.id === targetId) {
      if (kind === 'holiday') targetRow.directHolidayOnCalls += 1;
      else targetRow.directEveningNightOnCalls += 1;
      targetRow.directTotal += 1;
    } else {
      targetRow.delegatedTotal += 1;
      const dMap = delegatedMaps.get(targetId)!;
      let detail = dMap.get(assignedDoc.id);
      if (!detail) {
        detail = {
          doctorId: assignedDoc.id,
          doctorName: assignedDoc.name,
          holidayOnCalls: 0,
          eveningNightOnCalls: 0,
          total: 0,
        };
        dMap.set(assignedDoc.id, detail);
      }
      if (kind === 'holiday') detail.holidayOnCalls += 1;
      else detail.eveningNightOnCalls += 1;
      detail.total += 1;
    }
  };

  for (const dayInfo of rangeDays) {
    const holiday = isHolidayDate(dayInfo.dateKey, dayInfo.isFriday, customHolidays);
    if (holiday) holidaysCount += 1;

    const entry = doctorSchedules[dayInfo.dateKey];
    if (!entry) continue;

    if (entry.morningDoctorId) {
      if (holiday) {
        creditDuty(entry.morningDoctorId, 'holiday');
      } else {
        const assigned = doctorMap.get(entry.morningDoctorId);
        const targetId = assigned?.onCallCreditToId || assigned?.id;
        const targetRow = targetId ? summaryMap.get(targetId) : undefined;
        if (targetRow) {
          targetRow.morningClinicDays += 1;
        }
      }
    }

    if (entry.onCallDoctorId) {
      creditDuty(entry.onCallDoctorId, 'eveningNight');
    }
  }

  let totalHolidayOnCalls = 0;
  let totalEveningNightOnCalls = 0;
  let grandTotalOnCalls = 0;

  const rows: DoctorOnCallSummaryRow[] = [];
  for (const row of summaryMap.values()) {
    const dMap = delegatedMaps.get(row.doctorId);
    row.delegatedBreakdown = dMap ? Array.from(dMap.values()) : [];
    totalHolidayOnCalls += row.holidayOnCalls;
    totalEveningNightOnCalls += row.eveningNightOnCalls;
    grandTotalOnCalls += row.totalOnCalls;
    rows.push(row);
  }

  return {
    daysCount: rangeDays.length,
    holidaysCount,
    rows,
    totalHolidayOnCalls,
    totalEveningNightOnCalls,
    grandTotalOnCalls,
  };
}

export function detectDoctorScheduleIssues(
  year: number,
  month: number,
  doctorSchedules: Record<DateKey, DoctorDayEntry>,
  customHolidays: Record<DateKey, boolean>
): DoctorScheduleIssue[] {
  const days = getMonthDays(year, month);
  const issues: DoctorScheduleIssue[] = [];

  const hasAny = days.some((d) => {
    const e = doctorSchedules[d.dateKey];
    return e && (e.morningDoctorId || e.onCallDoctorId);
  });
  if (!hasAny) return issues;

  for (const d of days) {
    const holiday = isHolidayDate(d.dateKey, d.isFriday, customHolidays);
    const entry = doctorSchedules[d.dateKey];
    if (holiday) {
      if (!entry?.morningDoctorId && !entry?.onCallDoctorId) {
        issues.push({
          id: `doc-missing-holiday-${d.dateKey}`,
          dateKey: d.dateKey,
          day: d.day,
          severity: 'warning',
          message: `روز تعطیل ${toPersianDigits(d.day)} (${d.weekdayName}): پزشک آنکال روز تعطیل تعیین نشده است`,
        });
      }
      continue;
    }

    if (!entry?.onCallDoctorId) {
      issues.push({
        id: `doc-missing-oncall-${d.dateKey}`,
        dateKey: d.dateKey,
        day: d.day,
        severity: 'error',
        message: `روز ${toPersianDigits(d.day)} (${d.weekdayName}): پزشک آنکال عصر/شب مشخص نشده است`,
      });
    }
    if (!entry?.morningDoctorId) {
      issues.push({
        id: `doc-missing-morning-${d.dateKey}`,
        dateKey: d.dateKey,
        day: d.day,
        severity: 'error',
        message: `روز ${toPersianDigits(d.day)} (${d.weekdayName}): پزشک سونوگرافی روزانه مشخص نشده است`,
      });
    }
  }

  return issues;
}

export function parseShiftInput(raw: string): ShiftCode | null {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed === '-') return '-';
  if (trimmed === 'م') return 'م';
  if (trimmed === 'De') return 'De';
  const upper = trimmed.toUpperCase();
  if (
    upper === 'D' ||
    upper === 'E' ||
    upper === 'N' ||
    upper === 'DE' ||
    upper === 'EN' ||
    upper === 'DEN'
  ) {
    return upper as ShiftCode;
  }
  return null;
}

export function formatShiftNumber(value: number): string {
  if (Number.isInteger(value)) {
    return toPersianDigits(value);
  }
  return toPersianDigits(value.toFixed(1).replace('.', '٫'));
}

export function generateMonthDateBounds(year: number, month: number): {start: DateKey; end: DateKey} {
  const days = getMonthDays(year, month);
  return {
    start: makeDateKey(year, month, 1),
    end: makeDateKey(year, month, days.length),
  };
}
