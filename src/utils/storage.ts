import type {AppData, DateKey, DoctorDayEntry, ShiftCode} from '../types/schedule';
import {createInitialAppData, DEFAULT_LETTERHEAD} from '../data/defaults';
import {formatJalaliMonthTitle, getMonthDays} from './jalali';
import {calculateStaffSummaries, isHolidayDate, STAFF_ROLE_LABELS} from './scheduling';

export const STORAGE_KEY = 'radiology_scheduler_data_v1';

const LEGACY_HOSPITAL_PLACEHOLDER = 'بیمارستان / مرکز تصویربرداری پزشکی';

export function loadAppData(defaultYear: number, defaultMonth: number): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialAppData(defaultYear, defaultMonth);
    }
    const parsed = JSON.parse(raw) as Partial<AppData>;
    if (!parsed || !Array.isArray(parsed.staff) || !Array.isArray(parsed.doctors)) {
      return createInitialAppData(defaultYear, defaultMonth);
    }

    const isLegacyPlaceholderLetterhead =
      (parsed.version ?? 1) < 2 &&
      parsed.letterhead?.hospitalName === LEGACY_HOSPITAL_PLACEHOLDER;

    const mergedLetterhead = isLegacyPlaceholderLetterhead
      ? DEFAULT_LETTERHEAD
      : {
          ...DEFAULT_LETTERHEAD,
          ...(parsed.letterhead ?? {}),
          signatures: {
            ...DEFAULT_LETTERHEAD.signatures,
            ...(parsed.letterhead?.signatures ?? {}),
          },
        };

    return {
      version: 2,
      staff: parsed.staff,
      doctors: parsed.doctors,
      staffSchedules: parsed.staffSchedules ?? {},
      doctorSchedules: parsed.doctorSchedules ?? {},
      customHolidays: parsed.customHolidays ?? {},
      letterhead: mergedLetterhead,
      deShiftWeight: typeof parsed.deShiftWeight === 'number' ? parsed.deShiftWeight : 1.5,
    };
  } catch {
    return createInitialAppData(defaultYear, defaultMonth);
  }
}

export function saveAppData(data: AppData): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function validateImportedData(raw: unknown): AppData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<AppData>;
  if (!Array.isArray(obj.staff) || !Array.isArray(obj.doctors)) return null;
  if (typeof obj.staffSchedules !== 'object' || obj.staffSchedules === null) return null;
  if (typeof obj.doctorSchedules !== 'object' || obj.doctorSchedules === null) return null;

  return {
    version: 2,
    staff: obj.staff,
    doctors: obj.doctors,
    staffSchedules: obj.staffSchedules,
    doctorSchedules: obj.doctorSchedules,
    customHolidays: obj.customHolidays ?? {},
    letterhead: {
      ...DEFAULT_LETTERHEAD,
      ...(obj.letterhead ?? {}),
      signatures: {
        ...DEFAULT_LETTERHEAD.signatures,
        ...(obj.letterhead?.signatures ?? {}),
      },
    },
    deShiftWeight: typeof obj.deShiftWeight === 'number' ? obj.deShiftWeight : 1.5,
  };
}

function escapeCsvCell(val: string | number): string {
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildStaffScheduleCsv(
  data: AppData,
  year: number,
  month: number,
  monthSchedule: Record<string, Record<number, ShiftCode>>
): string {
  const days = getMonthDays(year, month);
  const summaries = calculateStaffSummaries(data.staff, monthSchedule, days.length, data.deShiftWeight);
  const summaryMap = new Map(summaries.map((s) => [s.staffId, s]));

  const header = [
    'ردیف',
    'نام و نام خانوادگی',
    'سمت',
    ...days.map((d) => `${d.day} (${d.weekdayShort})`),
    'جمع شیفت',
    'تعداد شب‌کاری',
    'مرخصی',
  ];

  const rows = data.staff
    .filter((s) => s.active)
    .map((member, index) => {
      const s = summaryMap.get(member.id);
      const rowSchedule = monthSchedule[member.id] ?? {};
      return [
        index + 1,
        member.name,
        STAFF_ROLE_LABELS[member.role],
        ...days.map((d) => rowSchedule[d.day] || '-'),
        s ? s.totalShifts : 0,
        s ? s.nightCount : 0,
        s ? s.leaveDays : 0,
      ];
    });

  const title = `${data.letterhead.staffSheetTitle} - ${formatJalaliMonthTitle(year, month)}`;
  const lines = [
    [title],
    header,
    ...rows,
  ].map((line) => line.map(escapeCsvCell).join(','));

  // UTF-8 BOM for proper Persian Excel opening
  return '\uFEFF' + lines.join('\r\n');
}

export function buildDoctorsScheduleCsv(
  data: AppData,
  year: number,
  month: number
): string {
  const days = getMonthDays(year, month);
  const docMap = new Map(data.doctors.map((d) => [d.id, d.name]));

  const header = [
    'تاریخ',
    'روز هفته',
    'وضعیت روز',
    'پزشک سونوگرافی روزانه (صبح / تعطیل)',
    'پزشک سونوگراف عصر و شب (آنکال)',
    'توضیحات',
  ];

  const rows = days.map((d) => {
    const entry: DoctorDayEntry | undefined = data.doctorSchedules[d.dateKey as DateKey];
    const holiday = isHolidayDate(d.dateKey, d.isFriday, data.customHolidays);
    return [
      d.dateKey,
      d.weekdayName,
      holiday ? 'تعطیل' : 'عادی',
      entry?.morningDoctorId ? docMap.get(entry.morningDoctorId) ?? '' : '-',
      entry?.onCallDoctorId ? docMap.get(entry.onCallDoctorId) ?? '' : '-',
      entry?.note ?? '',
    ];
  });

  const title = `${data.letterhead.doctorSheetTitle} - ${formatJalaliMonthTitle(year, month)}`;
  const lines = [
    [title],
    header,
    ...rows,
  ].map((line) => line.map(escapeCsvCell).join(','));

  return '\uFEFF' + lines.join('\r\n');
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], {type: mimeType});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
