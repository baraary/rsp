export type StaffRole = 'supervisor' | 'radiographer' | 'reception' | 'service';

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  active: boolean;
}

export type ShiftCode = '' | '-' | 'D' | 'De' | 'E' | 'DE' | 'N' | 'EN' | 'DEN' | 'م';

export interface Doctor {
  id: string;
  name: string;
  /** If set, this doctor's on-call counts are credited to the target doctor ID (e.g. دکتر دوانلو). */
  onCallCreditToId?: string;
  active: boolean;
}

export interface DoctorDayEntry {
  /** پزشک سونوگرافی روزانه (صبح) — و در روزهای تعطیل شامل آنکالی روز تعطیل */
  morningDoctorId: string;
  /** پزشک سونوگراف شیفت عصر/شب (آنکال) */
  onCallDoctorId: string;
  note?: string;
}

/** Jalali month key in format YYYY-MM, e.g. 1405-09 */
export type MonthKey = string;

/** Jalali date key in format YYYY-MM-DD, e.g. 1405-09-11 */
export type DateKey = string;

export interface LetterheadConfig {
  universityName: string;
  hospitalName: string;
  departmentName: string;
  staffSheetTitle: string;
  doctorSheetTitle: string;
  onCallReportTitle: string;
  formCode: string;
  revision: string;
  logoDataUrl: string | null;
  signatures: {
    rightTitle: string;
    rightName: string;
    centerTitle: string;
    centerName: string;
    leftTitle: string;
    leftName: string;
  };
  staffFooterNotes: string;
  doctorFooterNotes: string;
  doctorBulletNote: string;
  technicalDirectorLine: string;
}

export interface AppData {
  version: number;
  staff: StaffMember[];
  doctors: Doctor[];
  /** monthKey -> staffId -> dayNumber (1..31) -> ShiftCode */
  staffSchedules: Record<MonthKey, Record<string, Record<number, ShiftCode>>>;
  /** dateKey (YYYY-MM-DD) -> DoctorDayEntry */
  doctorSchedules: Record<DateKey, DoctorDayEntry>;
  /** dateKey -> true if marked as official holiday (Fridays are automatically holidays unless explicitly false) */
  customHolidays: Record<DateKey, boolean>;
  letterhead: LetterheadConfig;
  /** Shift weight for special De (morning + half-evening until 16:00) shift. Defaults to 1.5 */
  deShiftWeight: number;
}

export type ConflictSeverity = 'error' | 'warning';

export type ConflictType =
  | 'night_to_morning'
  | 'consecutive_24h'
  | 'excessive_nights'
  | 'missing_radiographer_morning'
  | 'missing_radiographer_evening'
  | 'missing_radiographer_night'
  | 'missing_reception_morning'
  | 'missing_reception_evening';

export interface ScheduleConflict {
  id: string;
  type: ConflictType;
  severity: ConflictSeverity;
  day: number;
  nextDay?: number;
  staffId?: string;
  staffName?: string;
  message: string;
}

export interface StaffSummaryRow {
  staffId: string;
  staffName: string;
  role: StaffRole;
  totalShifts: number;
  nightCount: number;
  leaveDays: number;
  offDays: number;
  workedDays: number;
  counts: Record<'D' | 'De' | 'E' | 'DE' | 'N' | 'EN' | 'DEN' | 'م', number>;
}

export interface DelegatedOnCallDetail {
  doctorId: string;
  doctorName: string;
  holidayOnCalls: number;
  eveningNightOnCalls: number;
  total: number;
}

export interface DoctorOnCallSummaryRow {
  doctorId: string;
  doctorName: string;
  holidayOnCalls: number;
  eveningNightOnCalls: number;
  totalOnCalls: number;
  directHolidayOnCalls: number;
  directEveningNightOnCalls: number;
  directTotal: number;
  delegatedTotal: number;
  delegatedBreakdown: DelegatedOnCallDetail[];
  morningClinicDays: number;
}

export interface DoctorScheduleIssue {
  id: string;
  dateKey: DateKey;
  day: number;
  severity: ConflictSeverity;
  message: string;
}
