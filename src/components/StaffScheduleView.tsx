import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Eraser,
  Moon,
  Printer,
  Trash2,
} from 'lucide-react';
import type {DateKey, ScheduleConflict, ShiftCode, StaffMember, StaffRole} from '../types/schedule';
import {formatJalaliMonthTitle, getMonthDays, toPersianDigits} from '../utils/jalali';
import {
  calculateDailyCoverage,
  calculateStaffSummaries,
  detectStaffConflicts,
  formatShiftNumber,
  isHolidayDate,
  SHIFT_DEFINITIONS,
  SHIFT_MAP,
  STAFF_ROLE_LABELS,
} from '../utils/scheduling';

interface StaffScheduleViewProps {
  year: number;
  month: number;
  staff: StaffMember[];
  monthSchedule: Record<string, Record<number, ShiftCode>>;
  customHolidays: Record<DateKey, boolean>;
  deShiftWeight: number;
  onSetShift: (staffId: string, day: number, code: ShiftCode) => void;
  onToggleHoliday: (dateKey: DateKey, currentlyHoliday: boolean) => void;
  onCopyPreviousMonth: () => void;
  onClearMonth: () => void;
  onExportCsv: () => void;
  onOpenPrintPreview: () => void;
}

type RoleFilter = 'all' | StaffRole;

export const StaffScheduleView: React.FC<StaffScheduleViewProps> = ({
  year,
  month,
  staff,
  monthSchedule,
  customHolidays,
  deShiftWeight,
  onSetShift,
  onToggleHoliday,
  onCopyPreviousMonth,
  onClearMonth,
  onExportCsv,
  onOpenPrintPreview,
}) => {
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [activeBrush, setActiveBrush] = useState<ShiftCode | null>(null);
  const [editingCell, setEditingCell] = useState<{staffId: string; day: number} | null>(null);
  const [highlightedCell, setHighlightedCell] = useState<{staffId?: string; day: number} | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const days = useMemo(() => getMonthDays(year, month), [year, month]);

  const activeStaff = useMemo(() => staff.filter((s) => s.active), [staff]);

  const visibleStaff = useMemo(() => {
    if (roleFilter === 'all') return activeStaff;
    return activeStaff.filter((s) => s.role === roleFilter);
  }, [activeStaff, roleFilter]);

  const summaries = useMemo(
    () => calculateStaffSummaries(activeStaff, monthSchedule, days.length, deShiftWeight),
    [activeStaff, monthSchedule, days.length, deShiftWeight]
  );

  const summaryMap = useMemo(
    () => new Map(summaries.map((s) => [s.staffId, s])),
    [summaries]
  );

  const conflicts = useMemo(
    () => detectStaffConflicts(activeStaff, monthSchedule, year, month, customHolidays),
    [activeStaff, monthSchedule, year, month, customHolidays]
  );

  const dailyCoverage = useMemo(
    () => calculateDailyCoverage(activeStaff, monthSchedule, days.length),
    [activeStaff, monthSchedule, days.length]
  );

  const conflictCellMap = useMemo(() => {
    const map = new Map<string, ScheduleConflict[]>();
    for (const c of conflicts) {
      if (c.staffId) {
        const key1 = `${c.staffId}:${c.day}`;
        map.set(key1, [...(map.get(key1) ?? []), c]);
        if (c.nextDay) {
          const key2 = `${c.staffId}:${c.nextDay}`;
          map.set(key2, [...(map.get(key2) ?? []), c]);
        }
      }
    }
    return map;
  }, [conflicts]);

  const radiographerSummaries = useMemo(
    () => summaries.filter((s) => s.role === 'radiographer'),
    [summaries]
  );

  const totalNightsAllRads = useMemo(
    () => radiographerSummaries.reduce((sum, r) => sum + r.nightCount, 0),
    [radiographerSummaries]
  );

  const avgNightsRad = radiographerSummaries.length
    ? Math.round((totalNightsAllRads / radiographerSummaries.length) * 10) / 10
    : 0;

  const errorCount = conflicts.filter((c) => c.severity === 'error').length;
  const warningCount = conflicts.filter((c) => c.severity === 'warning').length;

  const handleCellClick = (staffId: string, day: number) => {
    setHighlightedCell(null);
    if (activeBrush !== null) {
      onSetShift(staffId, day, activeBrush);
      setEditingCell(null);
      return;
    }
    if (editingCell?.staffId === staffId && editingCell?.day === day) {
      setEditingCell(null);
    } else {
      setEditingCell({staffId, day});
    }
  };

  const handleSelectShift = (staffId: string, day: number, code: ShiftCode) => {
    onSetShift(staffId, day, code);
    setEditingCell(null);
  };

  const focusConflict = (c: ScheduleConflict) => {
    if (c.staffId) {
      const target = activeStaff.find((s) => s.id === c.staffId);
      if (target && roleFilter !== 'all' && roleFilter !== target.role) {
        setRoleFilter('all');
      }
    }
    setHighlightedCell({staffId: c.staffId, day: c.day});
    const elId = c.staffId ? `cell-${c.staffId}-${c.day}` : `day-header-${c.day}`;
    setTimeout(() => {
      document.getElementById(elId)?.scrollIntoView({behavior: 'smooth', block: 'center', inline: 'center'});
    }, 30);
  };

  const roleTabs: Array<{id: RoleFilter; label: string}> = [
    {id: 'all', label: 'همه پرسنل'},
    {id: 'supervisor', label: 'مسئول بخش'},
    {id: 'radiographer', label: 'پرتوکاران'},
    {id: 'reception', label: 'پذیرش'},
    {id: 'service', label: 'خدمات'},
  ];

  return (
    <div className="space-y-6">
      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <div className="text-xs text-slate-500">پرسنل فعال بخش</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">
              {toPersianDigits(activeStaff.length)}
            </span>
            <span className="text-xs text-slate-500">
              {toPersianDigits(radiographerSummaries.length)} پرتوکار،{' '}
              {toPersianDigits(activeStaff.filter((s) => s.role === 'reception').length)} پذیرش
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <div className="text-xs text-slate-500">مجموع شیفت‌های ثبت‌شده ماه</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">
              {formatShiftNumber(
                Math.round(summaries.reduce((acc, s) => acc + s.totalShifts, 0) * 100) / 100
              )}
            </span>
            <span className="text-xs text-slate-500">
              {formatJalaliMonthTitle(year, month)}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <div className="text-xs text-slate-500">میانگین شب‌کاری پرتوکاران</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-indigo-700 tabular-nums">
              {formatShiftNumber(avgNightsRad)}
            </span>
            <span className="text-xs text-slate-500">
              مجموع {toPersianDigits(totalNightsAllRads)} شب‌کاری
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <div className="text-xs text-slate-500">وضعیت تداخلات و پوشش</div>
          <div className="mt-1 flex items-center gap-2">
            {conflicts.length === 0 ? (
              <>
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
                <span className="text-base font-bold text-emerald-700">بدون تداخل</span>
              </>
            ) : (
              <>
                <AlertTriangle
                  className={`w-5 h-5 shrink-0 ${errorCount > 0 ? 'text-rose-600' : 'text-amber-600'}`}
                  aria-hidden="true"
                />
                <span
                  className={`text-sm sm:text-base font-bold tabular-nums ${
                    errorCount > 0 ? 'text-rose-700' : 'text-amber-700'
                  }`}
                >
                  {toPersianDigits(errorCount)} خطا، {toPersianDigits(warningCount)} هشدار
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Schedule Card */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {/* Controls Toolbar */}
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3.5 bg-slate-50/70">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Role Filter Segmented Control */}
            <div
              className="flex flex-wrap sm:inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 max-w-full"
              role="tablist"
              aria-label="فیلتر بر اساس سمت پرسنل"
            >
              {roleTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={roleFilter === tab.id}
                  onClick={() => setRoleFilter(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    roleFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Secondary Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onCopyPreviousMonth}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                کپی از ماه قبل
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-rose-300 hover:text-rose-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  پاک‌سازی ماه
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs">
                  <span className="text-rose-800 font-medium whitespace-nowrap">پاک شود؟</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClearMonth();
                      setConfirmClear(false);
                    }}
                    className="rounded bg-rose-600 px-2 py-0.5 text-white font-medium hover:bg-rose-700 cursor-pointer whitespace-nowrap"
                  >
                    بله
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded bg-white px-2 py-0.5 text-slate-700 border border-slate-300 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    انصراف
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                خروجی اکسل
              </button>

              <button
                type="button"
                onClick={onOpenPrintPreview}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                چاپ با سربرگ
              </button>
            </div>
          </div>

          {/* Shift Brush Palette Bar */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80">
            <span className="text-xs font-medium text-slate-600 ml-1 whitespace-nowrap">
              قلم ثبت سریع شیفت:
            </span>
            <button
              type="button"
              onClick={() => setActiveBrush(null)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeBrush === null
                  ? 'border-teal-600 bg-teal-700 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              انتخاب تکی
            </button>
            {SHIFT_DEFINITIONS.map((def) => {
              const weightLabel =
                def.code === 'De'
                  ? `${formatShiftNumber(deShiftWeight)} شیفت`
                  : def.shortDesc;
              const isSelected = activeBrush === def.code;
              return (
                <button
                  key={def.code}
                  type="button"
                  onClick={() => setActiveBrush(isSelected ? null : def.code)}
                  title={`${def.label} (${weightLabel})`}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                      : `${def.cellClass}`
                  }`}
                >
                  <span className="font-mono font-bold" dir="ltr">
                    {def.code === '-' ? (
                      <Eraser className="w-3.5 h-3.5 inline" aria-hidden="true" />
                    ) : (
                      def.code
                    )}
                  </span>
                  <span className={`text-[11px] ${isSelected ? 'text-slate-200' : 'opacity-80'}`}>
                    {def.code === '-' ? 'آف' : def.code === 'م' ? 'مرخصی' : weightLabel}
                  </span>
                </button>
              );
            })}
            <span className="text-[11px] text-slate-500 mr-auto hidden xl:inline">
              روی شماره هر روز کلیک کنید تا تعطیل رسمی تنظیم شود
            </span>
          </div>
        </div>

        {/* High-Density Monthly Matrix */}
        <div className="overflow-x-auto schedule-scroll">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th
                  scope="col"
                  className="sticky right-0 z-20 min-w-[128px] border-l border-slate-200 bg-slate-50 px-2 py-2 text-right font-semibold"
                >
                  نام پرسنل
                </th>
                {days.map((d) => {
                  const holiday = isHolidayDate(d.dateKey, d.isFriday, customHolidays);
                  const isHighlightedCol = highlightedCell && !highlightedCell.staffId && highlightedCell.day === d.day;
                  return (
                    <th
                      key={d.dateKey}
                      id={`day-header-${d.day}`}
                      scope="col"
                      className={`min-w-[25px] border-l border-slate-200 p-0 text-center font-medium ${
                        holiday ? 'bg-rose-50/90 text-rose-800' : ''
                      } ${isHighlightedCol ? 'ring-2 ring-inset ring-rose-500' : ''}`}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleHoliday(d.dateKey, holiday)}
                        title={
                          holiday
                            ? `${d.weekdayName} ${toPersianDigits(d.day)} (تعطیل — کلیک برای تغییر)`
                            : `${d.weekdayName} ${toPersianDigits(d.day)} (عادی — کلیک برای تعطیل رسمی)`
                        }
                        className="flex w-full flex-col items-center justify-center py-1.5 hover:bg-slate-200/50 transition-colors cursor-pointer"
                      >
                        <span className="tabular-nums font-bold text-[10.5px] leading-tight">
                          {toPersianDigits(d.day)}
                        </span>
                        <span className="text-[9px] opacity-80 leading-tight mt-0.5">
                          {d.weekdayShort}
                        </span>
                      </button>
                    </th>
                  );
                })}
                <th
                  scope="col"
                  className="min-w-[38px] border-l border-slate-200 bg-slate-100 px-1 py-2 text-center font-semibold text-slate-800"
                >
                  جمع
                </th>
                <th
                  scope="col"
                  className="min-w-[34px] border-l border-slate-200 bg-indigo-50/70 px-1 py-2 text-center font-semibold text-indigo-900"
                >
                  شب
                </th>
                <th
                  scope="col"
                  className="min-w-[38px] bg-slate-100 px-1 py-2 text-center font-semibold text-slate-700"
                >
                  مرخصی
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {visibleStaff.map((member) => {
                const rowData = monthSchedule[member.id] ?? {};
                const summary = summaryMap.get(member.id);
                const isRadiographer = member.role === 'radiographer';

                return (
                  <tr key={member.id} className="group hover:bg-slate-50/80 transition-colors">
                      <th
                      scope="row"
                      className="sticky right-0 z-10 border-l border-slate-200 bg-white group-hover:bg-slate-50 px-2 py-1.5 text-right font-normal"
                    >
                      <div className="font-semibold text-slate-900 text-xs leading-snug whitespace-nowrap">
                        {member.name}
                      </div>
                      <div className="text-[10.5px] text-slate-500 whitespace-nowrap">
                        {STAFF_ROLE_LABELS[member.role]}
                      </div>
                    </th>

                    {days.map((d) => {
                      const code: ShiftCode = rowData[d.day] ?? '';
                      const meta = SHIFT_MAP[code] ?? SHIFT_MAP[''];
                      const holiday = isHolidayDate(d.dateKey, d.isFriday, customHolidays);
                      const cellConflicts = conflictCellMap.get(`${member.id}:${d.day}`) ?? [];
                      const hasError = cellConflicts.some((c) => c.severity === 'error');
                      const hasWarning = !hasError && cellConflicts.length > 0;
                      const isEditing =
                        editingCell?.staffId === member.id && editingCell?.day === d.day;
                      const isHighlighted =
                        highlightedCell?.staffId === member.id && highlightedCell?.day === d.day;

                      return (
                        <td
                          key={d.dateKey}
                          id={`cell-${member.id}-${d.day}`}
                          className={`relative border-l border-slate-200 p-0.5 text-center align-middle ${
                            holiday && (!code || code === '-') ? 'bg-rose-50/40' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleCellClick(member.id, d.day)}
                            aria-label={`شیفت ${member.name} روز ${toPersianDigits(d.day)}: ${
                              code && code !== '-' ? code : 'آف'
                            }`}
                            title={
                              cellConflicts.length > 0
                                ? cellConflicts.map((c) => c.message).join(' | ')
                                : `${member.name} - روز ${toPersianDigits(d.day)} (${d.weekdayName}): ${meta.label}`
                            }
                            className={`relative flex h-8 w-full min-w-[23px] items-center justify-center rounded border text-[10px] font-bold transition-all cursor-pointer ${
                              code && code !== '-'
                                ? meta.cellClass
                                : holiday
                                  ? 'border-transparent bg-transparent text-rose-300 hover:bg-rose-100/60'
                                  : 'border-transparent bg-transparent text-slate-300 hover:bg-slate-100'
                            } ${
                              hasError
                                ? 'ring-2 ring-rose-500 ring-offset-0'
                                : hasWarning
                                  ? 'ring-2 ring-amber-500 ring-offset-0'
                                  : ''
                            } ${isHighlighted ? 'ring-2 ring-teal-600 scale-105 z-10' : ''}`}
                          >
                            <span className={code === 'م' ? 'font-sans' : 'font-mono'} dir="ltr">
                              {code === '' ? '-' : code}
                            </span>
                            {(hasError || hasWarning) && (
                              <span
                                className={`absolute top-0.5 left-0.5 h-1.5 w-1.5 rounded-full ${
                                  hasError ? 'bg-rose-600' : 'bg-amber-500'
                                }`}
                                aria-hidden="true"
                              />
                            )}
                          </button>

                          {/* Inline Shift Picker Popover */}
                          {isEditing && (
                            <div
                              className="absolute top-full left-1/2 z-30 mt-1 w-52 -translate-x-1/2 rounded-xl border border-slate-300 bg-white p-2 shadow-xl"
                              role="dialog"
                              aria-label={`انتخاب شیفت ${member.name} روز ${toPersianDigits(d.day)}`}
                            >
                              <div className="mb-1.5 flex items-center justify-between border-b border-slate-100 pb-1 text-[11px] text-slate-600">
                                <span className="font-semibold text-slate-900 truncate">
                                  {member.name}
                                </span>
                                <span className="tabular-nums shrink-0">
                                  {d.weekdayShort} {toPersianDigits(d.day)}
                                </span>
                              </div>
                              <div className="grid grid-cols-3 gap-1">
                                {SHIFT_DEFINITIONS.map((opt) => (
                                  <button
                                    key={opt.code}
                                    type="button"
                                    onClick={() => handleSelectShift(member.id, d.day, opt.code)}
                                    className={`flex flex-col items-center justify-center rounded-md border py-1.5 text-[11px] transition-colors cursor-pointer ${
                                      code === opt.code
                                        ? 'border-slate-900 bg-slate-900 text-white'
                                        : opt.cellClass
                                    }`}
                                  >
                                    <span
                                      className={opt.code === 'م' ? 'font-sans font-bold' : 'font-mono font-bold'}
                                      dir="ltr"
                                    >
                                      {opt.code}
                                    </span>
                                    <span className="text-[9px] opacity-80 leading-tight mt-0.5">
                                      {opt.code === '-'
                                        ? 'آف'
                                        : opt.code === 'م'
                                          ? 'مرخصی'
                                          : opt.code === 'De'
                                            ? `${formatShiftNumber(deShiftWeight)}`
                                            : toPersianDigits(opt.defaultWeight)}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </td>
                      );
                    })}

                    <td className="border-l border-slate-200 bg-slate-50/80 px-2 py-2 text-center font-bold text-slate-900 tabular-nums">
                      {formatShiftNumber(summary?.totalShifts ?? 0)}
                    </td>
                    <td
                      className={`border-l border-slate-200 px-2 py-2 text-center font-bold tabular-nums ${
                        isRadiographer
                          ? 'bg-indigo-50/60 text-indigo-800'
                          : 'bg-slate-50/40 text-slate-400'
                      }`}
                    >
                      {toPersianDigits(summary?.nightCount ?? 0)}
                    </td>
                    <td className="bg-slate-50/50 px-2 py-2 text-center font-medium text-slate-600 tabular-nums">
                      {toPersianDigits(summary?.leaveDays ?? 0)}
                    </td>
                  </tr>
                );
              })}

              {/* Daily Radiographer Coverage Footer Rows */}
              <tr className="border-t-2 border-slate-300 bg-slate-50 text-[11px] font-semibold text-slate-700">
                <th
                  scope="row"
                  className="sticky right-0 z-10 border-l border-slate-200 bg-slate-100 px-3 py-1.5 text-right font-semibold text-slate-700"
                >
                  پوشش پرتوکار — صبح (D/De/DE/DEN)
                </th>
                {dailyCoverage.map((cov) => (
                  <td
                    key={`cov-m-${cov.day}`}
                    className={`border-l border-slate-200 py-1.5 text-center tabular-nums ${
                      cov.radiographerMorning === 0
                        ? 'bg-rose-100 text-rose-800 font-bold'
                        : 'text-slate-700'
                    }`}
                  >
                    {toPersianDigits(cov.radiographerMorning)}
                  </td>
                ))}
                <td colSpan={3} className="bg-slate-100 px-2 text-center text-[10px] text-slate-500">
                  حداقل ۱ نفر
                </td>
              </tr>
              <tr className="bg-slate-50 text-[11px] font-semibold text-slate-700">
                <th
                  scope="row"
                  className="sticky right-0 z-10 border-l border-slate-200 bg-slate-100 px-3 py-1.5 text-right font-semibold text-slate-700"
                >
                  پوشش پرتوکار — عصر (E/DE/EN/DEN)
                </th>
                {dailyCoverage.map((cov) => (
                  <td
                    key={`cov-e-${cov.day}`}
                    className={`border-l border-slate-200 py-1.5 text-center tabular-nums ${
                      cov.radiographerEvening === 0
                        ? 'bg-rose-100 text-rose-800 font-bold'
                        : 'text-slate-700'
                    }`}
                  >
                    {toPersianDigits(cov.radiographerEvening)}
                  </td>
                ))}
                <td colSpan={3} className="bg-slate-100 px-2 text-center text-[10px] text-slate-500">
                  حداقل ۱ نفر
                </td>
              </tr>
              <tr className="bg-slate-50 text-[11px] font-semibold text-slate-700">
                <th
                  scope="row"
                  className="sticky right-0 z-10 border-l border-slate-200 bg-slate-100 px-3 py-1.5 text-right font-semibold text-slate-700"
                >
                  پوشش پرتوکار — شب (N/EN/DEN)
                </th>
                {dailyCoverage.map((cov) => (
                  <td
                    key={`cov-n-${cov.day}`}
                    className={`border-l border-slate-200 py-1.5 text-center tabular-nums ${
                      cov.radiographerNight === 0
                        ? 'bg-rose-100 text-rose-800 font-bold'
                        : 'text-indigo-800'
                    }`}
                  >
                    {toPersianDigits(cov.radiographerNight)}
                  </td>
                ))}
                <td colSpan={3} className="bg-slate-100 px-2 text-center text-[10px] text-slate-500">
                  حداقل ۱ نفر
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Split: Radiographer Night-Shift Fairness + Conflict Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Radiographer Night-Shift Breakdown */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2">
              <Moon className="w-4 h-4 text-indigo-700" aria-hidden="true" />
              <h2 className="text-sm font-bold text-slate-900">
                آمار شب‌کاری و شیفت‌های پرتوکاران
              </h2>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              میانگین شب‌کاری: {formatShiftNumber(avgNightsRad)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-2.5 text-right font-semibold">پرتوکار</th>
                  <th className="px-2 py-2.5 text-center font-semibold">تعداد شب‌کاری</th>
                  <th className="px-2 py-2.5 text-center font-semibold font-mono" dir="ltr">
                    N / EN / DEN
                  </th>
                  <th className="px-2 py-2.5 text-center font-semibold">جمع شیفت</th>
                  <th className="px-3 py-2.5 text-center font-semibold">مرخصی</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {radiographerSummaries.map((rad) => {
                  const diff = rad.nightCount - avgNightsRad;
                  return (
                    <tr key={rad.staffId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                        {rad.staffName}
                      </td>
                      <td className="px-2 py-2.5 text-center tabular-nums">
                        <span className="font-bold text-indigo-800 text-sm">
                          {toPersianDigits(rad.nightCount)}
                        </span>
                        {Math.abs(diff) >= 1.5 && (
                          <span
                            className={`mr-1.5 text-[10px] ${
                              diff > 0 ? 'text-amber-700' : 'text-slate-500'
                            }`}
                          >
                            ({diff > 0 ? 'بیش از میانگین' : 'کمتر از میانگین'})
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-center font-mono text-[11px] text-slate-600 tabular-nums" dir="ltr">
                        {rad.counts.N} / {rad.counts.EN} / {rad.counts.DEN}
                      </td>
                      <td className="px-2 py-2.5 text-center font-semibold text-slate-900 tabular-nums">
                        {formatShiftNumber(rad.totalShifts)}
                      </td>
                      <td className="px-3 py-2.5 text-center text-slate-600 tabular-nums">
                        {toPersianDigits(rad.leaveDays)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Conflict Inspector */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2">
              <AlertTriangle
                className={`w-4 h-4 ${conflicts.length > 0 ? 'text-rose-600' : 'text-emerald-600'}`}
                aria-hidden="true"
              />
              <h2 className="text-sm font-bold text-slate-900">
                تداخلات و هشدارهای پوشش شیفت
              </h2>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              {toPersianDigits(conflicts.length)} مورد
            </span>
          </div>

          {conflicts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-8 text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mb-2" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-900">
                برنامه این ماه بدون تداخل است
              </p>
              <p className="mt-1 text-xs text-slate-500">
                تمام شیفت‌های پرتوکاری و تداخل‌های شب‌کار به صبح بررسی شدند.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto schedule-scroll">
              {conflicts.map((conflict) => (
                <li key={conflict.id}>
                  <button
                    type="button"
                    onClick={() => focusConflict(conflict)}
                    className="flex w-full items-start justify-between gap-3 px-4 py-2.5 text-right hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          conflict.severity === 'error' ? 'text-rose-600' : 'text-amber-600'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="text-xs leading-5 text-slate-800">{conflict.message}</span>
                    </div>
                    <span className="text-[11px] font-medium text-teal-700 whitespace-nowrap shrink-0">
                      مشاهده روز {toPersianDigits(conflict.day)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
