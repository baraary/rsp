import type {AppData, DateKey, Doctor, DoctorDayEntry, LetterheadConfig, ShiftCode, StaffMember} from '../types/schedule';
import {getMonthDays, makeDateKey, makeMonthKey, stepJalaliMonth} from '../utils/jalali';

export const DEFAULT_STAFF: StaffMember[] = [
  {id: 'st-amirfakhrian', name: 'حسین امیرفخریان', role: 'supervisor', active: true},
  {id: 'st-naeimi', name: 'علی نعیمی', role: 'radiographer', active: true},
  {id: 'st-sadeghi', name: 'حسین صادقی', role: 'radiographer', active: true},
  {id: 'st-habibi', name: 'کامران حبیبی', role: 'radiographer', active: true},
  {id: 'st-momeni', name: 'ابوالفضل مومنی', role: 'radiographer', active: true},
  {id: 'st-meskin', name: 'علی مسکین', role: 'radiographer', active: true},
  {id: 'st-hosseinnejad', name: 'عادل حسین‌نژاد', role: 'radiographer', active: true},
  {id: 'st-barari', name: 'هوتن براری', role: 'reception', active: true},
  {id: 'st-majidi', name: 'نیلوفر مجیدی', role: 'reception', active: true},
  {id: 'st-suraki', name: 'شبنم سورکی', role: 'reception', active: true},
  {id: 'st-zarhoon', name: 'جابر زرهون', role: 'service', active: true},
];

export const DEFAULT_DOCTORS: Doctor[] = [
  {id: 'doc-davanlou', name: 'دکتر دوانلو', active: true},
  {id: 'doc-mehdipour', name: 'دکتر مهدی‌پور', active: true},
  {id: 'doc-heydari', name: 'دکتر حیدری', active: true},
  {id: 'doc-zamani', name: 'دکتر زمانی', active: true},
  {id: 'doc-godazandeh', name: 'دکتر گدازنده', active: true},
  {id: 'doc-oladzadeh', name: 'دکتر اولادزاده', active: true},
  {id: 'doc-ramezanpour', name: 'دکتر رمضان‌پور', onCallCreditToId: 'doc-davanlou', active: true},
  {id: 'doc-absi', name: 'دکتر عبسی', onCallCreditToId: 'doc-davanlou', active: true},
  {id: 'doc-salimbahrami', name: 'دکتر سلیم‌بهرامی', onCallCreditToId: 'doc-davanlou', active: true},
];

export const DEFAULT_LETTERHEAD: LetterheadConfig = {
  universityName: '',
  hospitalName: 'بیمارستان شفا',
  departmentName: 'بخش فوق تخصصی رادیولوژی، سونوگرافی و اینترونشن',
  staffSheetTitle: 'برنامه پرسنل بخش فوق تخصصی رادیولوژی، سونوگرافی و اینترونشن',
  doctorSheetTitle: 'برنامه آنکالی سونوگرافی',
  onCallReportTitle: 'گزارش محاسبه آنکالی پزشکان بخش رادیولوژی و سونوگرافی',
  formCode: '',
  revision: '',
  logoDataUrl: null,
  signatures: {
    rightTitle: 'مهر و امضاء مسئول بخش:',
    rightName: 'دکتر امیرحسین عباسخانی دوانلو',
    centerTitle: '',
    centerName: '',
    leftTitle: 'مهر و امضاء مسئول فنی محترم بخش:',
    leftName: 'حسین امیرفخریان',
  },
  staffFooterNotes: '',
  doctorFooterNotes:
    'آنکالی دکتر رمضان‌پور، دکتر عبسی و دکتر سلیم‌بهرامی در محاسبه نهایی به نام دکتر دوانلو لحاظ می‌گردد.',
  doctorBulletNote:
    'هرگونه جابجایی شیفتی صرفا با اطلاع و هماهنگی قبلی با مسئول فنی امکان پذیر خواهد بود',
  technicalDirectorLine: 'مسئول فنی : دکتر امیرحسین دوانلو',
};

function rowFromMap(days: number, entries: Record<number, ShiftCode>): Record<number, ShiftCode> {
  const row: Record<number, ShiftCode> = {};
  for (let d = 1; d <= days; d += 1) {
    row[d] = entries[d] ?? '-';
  }
  return row;
}

/** Exact Azar 1405 (1405-09) staff schedule matching the department's reference sheet */
function buildAzar1405StaffSchedule(): Record<string, Record<number, ShiftCode>> {
  return {
    'st-amirfakhrian': rowFromMap(30, {
      1: 'DE', 2: 'D', 3: 'DE', 4: 'D', 5: 'D',
      7: 'D', 8: 'DE', 9: 'D', 10: 'DE', 11: 'D', 12: 'D',
      14: 'D', 15: 'DE', 16: 'D', 17: 'DE', 18: 'D', 19: 'D',
      21: 'D', 22: 'DE', 23: 'D', 24: 'DE', 25: 'D', 26: 'D',
      28: 'D', 29: 'DE', 30: 'D',
    }),
    'st-naeimi': rowFromMap(30, {
      4: 'DE', 6: 'DEN', 9: 'DEN', 14: 'DEN', 16: 'DE', 22: 'D', 26: 'DEN', 29: 'N',
    }),
    'st-sadeghi': rowFromMap(30, {
      1: 'DEN', 3: 'DE', 6: 'D', 8: 'DEN', 11: 'DE', 15: 'DEN', 17: 'DE', 19: 'DE', 22: 'DEN', 25: 'DE', 29: 'DE',
    }),
    'st-habibi': rowFromMap(30, {
      2: 'DEN', 7: 'DEN', 10: 'DE', 13: 'DEN', 19: 'DEN', 24: 'DEN', 27: 'D', 28: 'DEN',
    }),
    'st-momeni': rowFromMap(30, {
      3: 'DEN', 5: 'DE', 8: 'D', 9: 'DE', 12: 'DEN', 14: 'DE', 18: 'DEN', 20: 'D', 21: 'DE', 23: 'DEN', 26: 'DE', 27: 'DEN', 29: 'D', 30: 'DE',
    }),
    'st-meskin': rowFromMap(30, {
      1: 'D', 4: 'DEN', 7: 'DE', 11: 'DEN', 13: 'D', 15: 'D', 17: 'DEN', 20: 'DEN', 23: 'DE', 25: 'DEN', 28: 'DE',
    }),
    'st-hosseinnejad': rowFromMap(30, {
      2: 'DE', 5: 'DEN', 10: 'DEN', 12: 'DE', 16: 'DEN', 18: 'DE', 21: 'DEN', 24: 'DE', 30: 'DEN',
    }),
    'st-barari': rowFromMap(30, {
      1: 'DE', 2: 'D', 3: 'DE', 4: 'D', 5: 'D',
      7: 'D', 8: 'DE', 9: 'D', 10: 'DE', 11: 'D', 12: 'D',
      14: 'DE', 15: 'DE', 16: 'D', 17: 'DE', 18: 'D', 19: 'DE',
      21: 'DE', 22: 'DE', 23: 'D', 24: 'DE', 25: 'D', 26: 'D',
      28: 'D', 29: 'DE', 30: 'D',
    }),
    'st-majidi': rowFromMap(30, {
      1: 'D', 2: 'D', 3: 'D', 4: 'م', 5: 'م',
      7: 'D', 8: 'D', 9: 'D', 10: 'D', 11: 'D', 12: 'D',
      14: 'E', 15: 'D', 16: 'D', 17: 'D', 18: 'D', 19: 'D',
      21: 'E', 22: 'D', 23: 'D', 24: 'D', 25: 'D', 26: 'D',
      28: 'D', 29: 'D', 30: 'D',
    }),
    'st-suraki': rowFromMap(30, {
      1: 'De', 2: 'De', 3: 'De', 4: 'E', 5: 'D',
      7: 'E', 8: 'De', 9: 'De', 10: 'De', 11: 'E', 12: 'D',
      14: 'De', 15: 'De', 16: 'De', 17: 'De', 18: 'E', 19: 'D',
      21: 'De', 22: 'De', 23: 'De', 24: 'De', 25: 'De', 26: 'E',
      28: 'De', 29: 'De', 30: 'De',
    }),
    'st-zarhoon': rowFromMap(30, {
      1: 'D', 2: 'DE', 3: 'D', 4: 'D', 5: 'D',
      7: 'D', 8: 'D', 9: 'DE', 10: 'D', 11: 'D', 12: 'م',
      14: 'م', 15: 'D', 16: 'DE', 17: 'D', 18: 'D', 19: 'D',
      21: 'D', 22: 'D', 23: 'DE', 24: 'D', 25: 'D', 26: 'D', 27: 'D',
      28: 'D', 29: 'D', 30: 'DE',
    }),
  };
}

/** Exact Azar 1405 (1405-09) doctors schedule matching the department's reference sheet */
function buildAzar1405DoctorsSchedule(): Record<DateKey, DoctorDayEntry> {
  const pairs: Array<[number, string, string]> = [
    [1, 'doc-davanlou', 'doc-oladzadeh'],
    [2, 'doc-davanlou', 'doc-heydari'],
    [3, 'doc-davanlou', 'doc-zamani'],
    [4, 'doc-mehdipour', 'doc-mehdipour'],
    [5, 'doc-davanlou', 'doc-heydari'],
    [6, 'doc-salimbahrami', ''],
    [7, 'doc-davanlou', 'doc-heydari'],
    [8, 'doc-davanlou', 'doc-oladzadeh'],
    [9, 'doc-davanlou', 'doc-zamani'],
    [10, 'doc-davanlou', 'doc-heydari'],
    [11, 'doc-mehdipour', 'doc-mehdipour'],
    [12, 'doc-godazandeh', 'doc-salimbahrami'],
    [13, 'doc-heydari', ''],
    [14, 'doc-davanlou', 'doc-heydari'],
    [15, 'doc-davanlou', 'doc-oladzadeh'],
    [16, 'doc-davanlou', 'doc-heydari'],
    [17, 'doc-davanlou', 'doc-heydari'],
    [18, 'doc-mehdipour', 'doc-mehdipour'],
    [19, 'doc-davanlou', 'doc-heydari'],
    [20, 'doc-heydari', ''],
    [21, 'doc-davanlou', 'doc-heydari'],
    [22, 'doc-davanlou', 'doc-oladzadeh'],
    [23, 'doc-davanlou', 'doc-heydari'],
    [24, 'doc-davanlou', 'doc-zamani'],
    [25, 'doc-mehdipour', 'doc-mehdipour'],
    [26, 'doc-godazandeh', 'doc-salimbahrami'],
    [27, 'doc-zamani', ''],
    [28, 'doc-davanlou', 'doc-heydari'],
    [29, 'doc-davanlou', 'doc-oladzadeh'],
    [30, 'doc-davanlou', 'doc-zamani'],
  ];

  const result: Record<DateKey, DoctorDayEntry> = {};
  for (const [day, morningDoctorId, onCallDoctorId] of pairs) {
    result[makeDateKey(1405, 9, day)] = {morningDoctorId, onCallDoctorId};
  }
  return result;
}

function buildSeedStaffMonth(year: number, month: number): Record<string, Record<number, ShiftCode>> {
  if (year === 1405 && month === 9) {
    return buildAzar1405StaffSchedule();
  }

  const days = getMonthDays(year, month);
  const sched: Record<string, Record<number, ShiftCode>> = {};
  for (const s of DEFAULT_STAFF) {
    sched[s.id] = {};
  }

  const radIds = [
    'st-naeimi',
    'st-sadeghi',
    'st-habibi',
    'st-momeni',
    'st-meskin',
    'st-hosseinnejad',
  ];
  const radCycle: ShiftCode[] = ['D', 'DE', 'E', 'N', '-', 'De'];

  for (const d of days) {
    const day = d.day;
    const isFri = d.isFriday;
    const isThu = d.weekdayIndex === 5;

    if (isFri) {
      sched['st-amirfakhrian'][day] = '-';
    } else if (isThu) {
      sched['st-amirfakhrian'][day] = day % 2 === 0 ? 'D' : '-';
    } else {
      sched['st-amirfakhrian'][day] = day % 5 === 0 ? 'De' : 'D';
    }

    radIds.forEach((id, idx) => {
      const slot = (day - 1 + idx) % radCycle.length;
      sched[id][day] = radCycle[slot];
    });

    if (isFri) {
      sched['st-barari'][day] = '-';
      sched['st-majidi'][day] = '-';
      sched['st-suraki'][day] = '-';
    } else {
      const recSlot = (day - 1) % 3;
      sched['st-barari'][day] = recSlot === 0 ? 'D' : recSlot === 1 ? 'E' : 'De';
      sched['st-majidi'][day] = recSlot === 1 ? 'D' : recSlot === 2 ? 'E' : '-';
      sched['st-suraki'][day] = recSlot === 2 ? 'D' : recSlot === 0 ? 'E' : 'D';
    }

    if (isFri) {
      sched['st-zarhoon'][day] = '-';
    } else if (isThu) {
      sched['st-zarhoon'][day] = 'D';
    } else {
      sched['st-zarhoon'][day] = day % 4 === 0 ? 'DE' : 'D';
    }
  }

  return sched;
}

function buildSeedDoctorsForMonth(year: number, month: number): Record<DateKey, DoctorDayEntry> {
  if (year === 1405 && month === 9) {
    return buildAzar1405DoctorsSchedule();
  }

  const days = getMonthDays(year, month);
  const result: Record<DateKey, DoctorDayEntry> = {};

  const morningRotation = [
    'doc-davanlou',
    'doc-mehdipour',
    'doc-heydari',
    'doc-zamani',
    'doc-godazandeh',
    'doc-oladzadeh',
  ];

  const onCallRotation = [
    'doc-oladzadeh',
    'doc-heydari',
    'doc-zamani',
    'doc-mehdipour',
    'doc-salimbahrami',
    'doc-ramezanpour',
    'doc-absi',
  ];

  for (const d of days) {
    if (d.isFriday) {
      const doc = onCallRotation[(d.day - 1) % onCallRotation.length];
      result[d.dateKey] = {morningDoctorId: doc, onCallDoctorId: ''};
    } else {
      const mDoc = morningRotation[(d.day - 1) % morningRotation.length];
      const ocDoc = onCallRotation[(d.day + 1) % onCallRotation.length];
      result[d.dateKey] = {morningDoctorId: mDoc, onCallDoctorId: ocDoc};
    }
  }

  return result;
}

export function createInitialAppData(initialYear: number, initialMonth: number): AppData {
  const currKey = makeMonthKey(initialYear, initialMonth);
  const prev = stepJalaliMonth(initialYear, initialMonth, -1);

  const currDoctors = buildSeedDoctorsForMonth(initialYear, initialMonth);
  const prevDoctors = buildSeedDoctorsForMonth(prev.year, prev.month);
  const azarDoctors = buildAzar1405DoctorsSchedule();

  return {
    version: 2,
    staff: DEFAULT_STAFF,
    doctors: DEFAULT_DOCTORS,
    staffSchedules: {
      '1405-09': buildAzar1405StaffSchedule(),
      [currKey]: buildSeedStaffMonth(initialYear, initialMonth),
    },
    doctorSchedules: {
      ...azarDoctors,
      ...prevDoctors,
      ...currDoctors,
    },
    customHolidays: {},
    letterhead: DEFAULT_LETTERHEAD,
    deShiftWeight: 1.5,
  };
}
