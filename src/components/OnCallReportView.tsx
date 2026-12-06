import React, {useMemo} from 'react';
import {Calculator, CalendarRange, Printer, UserCheck} from 'lucide-react';
import type {DateKey, Doctor, DoctorDayEntry} from '../types/schedule';
import {
  formatJalaliDatePersian,
  getJalaliMonthLength,
  JALALI_MONTH_NAMES,
  makeDateKey,
  parseDateKey,
  stepJalaliMonth,
  toPersianDigits,
} from '../utils/jalali';
import {calculateDoctorOnCallReport} from '../utils/scheduling';

interface OnCallReportViewProps {
  currentYear: number;
  currentMonth: number;
  startDateKey: DateKey;
  endDateKey: DateKey;
  onChangeStartDate: (key: DateKey) => void;
  onChangeEndDate: (key: DateKey) => void;
  doctors: Doctor[];
  doctorSchedules: Record<DateKey, DoctorDayEntry>;
  customHolidays: Record<DateKey, boolean>;
  onOpenPrintReport: () => void;
}

interface JalaliDateSelectorProps {
  idPrefix: string;
  label: string;
  value: DateKey;
  onChange: (nextKey: DateKey) => void;
}

const JalaliDateSelector: React.FC<JalaliDateSelectorProps> = ({
  idPrefix,
  label,
  value,
  onChange,
}) => {
  const parsed = parseDateKey(value) ?? {year: 1405, month: 9, day: 1};
  const maxDays = getJalaliMonthLength(parsed.year, parsed.month);

  const updatePart = (part: 'year' | 'month' | 'day', num: number) => {
    const nextYear = part === 'year' ? num : parsed.year;
    const nextMonth = part === 'month' ? num : parsed.month;
    const maxNextDay = getJalaliMonthLength(nextYear, nextMonth);
    const nextDay = Math.min(part === 'day' ? num : parsed.day, maxNextDay);
    onChange(makeDateKey(nextYear, nextMonth, nextDay));
  };

  const years = [1403, 1404, 1405, 1406, 1407, 1408];

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-slate-700">{label}</span>
      <div className="flex items-center gap-1.5">
        <select
          id={`${idPrefix}-day`}
          aria-label={`${label} - روز`}
          value={parsed.day}
          onChange={(e) => updatePart('day', Number(e.target.value))}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none"
        >
          {Array.from({length: maxDays}, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>
              {toPersianDigits(d)}
            </option>
          ))}
        </select>

        <select
          id={`${idPrefix}-month`}
          aria-label={`${label} - ماه`}
          value={parsed.month}
          onChange={(e) => updatePart('month', Number(e.target.value))}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-900 focus:border-teal-600 focus:outline-none"
        >
          {JALALI_MONTH_NAMES.map((name, idx) => (
            <option key={name} value={idx + 1}>
              {name}
            </option>
          ))}
        </select>

        <select
          id={`${idPrefix}-year`}
          aria-label={`${label} - سال`}
          value={parsed.year}
          onChange={(e) => updatePart('year', Number(e.target.value))}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {toPersianDigits(y)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};

export const OnCallReportView: React.FC<OnCallReportViewProps> = ({
  currentYear,
  currentMonth,
  startDateKey,
  endDateKey,
  onChangeStartDate,
  onChangeEndDate,
  doctors,
  doctorSchedules,
  customHolidays,
  onOpenPrintReport,
}) => {
  const report = useMemo(
    () =>
      calculateDoctorOnCallReport(
        doctors,
        doctorSchedules,
        customHolidays,
        startDateKey,
        endDateKey
      ),
    [doctors, doctorSchedules, customHolidays, startDateKey, endDateKey]
  );

  const isInvalidRange = startDateKey.localeCompare(endDateKey) > 0;

  const applyPreset = (preset: 'thisMonth' | 'prevMonth' | 'twoMonths' | 'firstHalf' | 'secondHalf') => {
    const currLen = getJalaliMonthLength(currentYear, currentMonth);
    if (preset === 'thisMonth') {
      onChangeStartDate(makeDateKey(currentYear, currentMonth, 1));
      onChangeEndDate(makeDateKey(currentYear, currentMonth, currLen));
    } else if (preset === 'prevMonth') {
      const prev = stepJalaliMonth(currentYear, currentMonth, -1);
      const prevLen = getJalaliMonthLength(prev.year, prev.month);
      onChangeStartDate(makeDateKey(prev.year, prev.month, 1));
      onChangeEndDate(makeDateKey(prev.year, prev.month, prevLen));
    } else if (preset === 'twoMonths') {
      const prev = stepJalaliMonth(currentYear, currentMonth, -1);
      onChangeStartDate(makeDateKey(prev.year, prev.month, 1));
      onChangeEndDate(makeDateKey(currentYear, currentMonth, currLen));
    } else if (preset === 'firstHalf') {
      onChangeStartDate(makeDateKey(currentYear, currentMonth, 1));
      onChangeEndDate(makeDateKey(currentYear, currentMonth, 15));
    } else {
      onChangeStartDate(makeDateKey(currentYear, currentMonth, 16));
      onChangeEndDate(makeDateKey(currentYear, currentMonth, currLen));
    }
  };

  const davanlouRow = report.rows.find((r) => r.doctorId === 'doc-davanlou');

  return (
    <div className="space-y-6">
      {/* Range Selection Panel */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <CalendarRange className="w-5 h-5 text-teal-700 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                محاسبه تعداد آنکالی پزشکان در بازه دلخواه
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                بازه زمانی دلخواه خود را (حتی در چند ماه متوالی) انتخاب کنید. روز تعطیل ۱ آنکالی و
                شیفت عصر/شب ۱ آنکالی محاسبه می‌شود.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenPrintReport}
            disabled={isInvalidRange}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            چاپ گزارش رسمی آنکالی
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-end gap-6 border-t border-slate-100 pt-4">
          <JalaliDateSelector
            idPrefix="range-start"
            label="از تاریخ"
            value={startDateKey}
            onChange={onChangeStartDate}
          />
          <JalaliDateSelector
            idPrefix="range-end"
            label="تا تاریخ"
            value={endDateKey}
            onChange={onChangeEndDate}
          />

          <div className="flex flex-wrap items-center gap-1.5 mr-auto">
            <span className="text-xs text-slate-500 ml-1">بازه سریع:</span>
            <button
              type="button"
              onClick={() => applyPreset('thisMonth')}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              ماه جاری
            </button>
            <button
              type="button"
              onClick={() => applyPreset('prevMonth')}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              ماه قبل
            </button>
            <button
              type="button"
              onClick={() => applyPreset('twoMonths')}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              دو ماه اخیر
            </button>
            <button
              type="button"
              onClick={() => applyPreset('firstHalf')}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              نیمه اول ماه
            </button>
            <button
              type="button"
              onClick={() => applyPreset('secondHalf')}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              نیمه دوم ماه
            </button>
          </div>
        </div>

        {isInvalidRange && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
          >
            تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد. لطفاً بازه زمانی معتبری انتخاب کنید.
          </div>
        )}
      </section>

      {/* Summary KPI Row */}
      {!isInvalidRange && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
              <div className="text-xs text-slate-500">طول بازه انتخابی</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900 tabular-nums">
                  {toPersianDigits(report.daysCount)}
                </span>
                <span className="text-xs text-slate-500">
                  روز ({toPersianDigits(report.holidaysCount)} تعطیل)
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
              <div className="text-xs text-slate-500">مجموع آنکالی روزهای تعطیل</div>
              <div className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">
                {toPersianDigits(report.totalHolidayOnCalls)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
              <div className="text-xs text-slate-500">مجموع آنکالی عصر و شب</div>
              <div className="mt-1 text-2xl font-bold text-indigo-700 tabular-nums">
                {toPersianDigits(report.totalEveningNightOnCalls)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
              <div className="text-xs text-slate-500">جمع کل آنکالی‌های ثبت‌شده</div>
              <div className="mt-1 text-2xl font-bold text-teal-800 tabular-nums">
                {toPersianDigits(report.grandTotalOnCalls)}
              </div>
            </div>
          </div>

          {/* Main Report Table */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-3">
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-teal-700" aria-hidden="true" />
                <h3 className="text-sm font-bold text-slate-900">
                  جدول محاسبه آنکالی از {formatJalaliDatePersian(startDateKey)} تا{' '}
                  {formatJalaliDatePersian(endDateKey)}
                </h3>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-4 py-3 text-right font-semibold">ردیف</th>
                    <th className="px-4 py-3 text-right font-semibold">نام پزشک</th>
                    <th className="px-3 py-3 text-center font-semibold">سونوگرافی روزانه (عادی)</th>
                    <th className="px-3 py-3 text-center font-semibold">آنکالی روز تعطیل (۱)</th>
                    <th className="px-3 py-3 text-center font-semibold">آنکالی عصر و شب (۱)</th>
                    <th className="px-3 py-3 text-center font-semibold bg-teal-50/70 text-teal-900">
                      جمع کل آنکالی
                    </th>
                    <th className="px-4 py-3 text-right font-semibold">جزئیات احتساب</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {report.rows.map((row, idx) => (
                    <tr key={row.doctorId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-slate-500 tabular-nums">
                        {toPersianDigits(idx + 1)}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900 whitespace-nowrap">
                        {row.doctorName}
                      </td>
                      <td className="px-3 py-3 text-center text-slate-600 tabular-nums">
                        {toPersianDigits(row.morningClinicDays)}
                      </td>
                      <td className="px-3 py-3 text-center font-medium text-rose-800 tabular-nums">
                        {toPersianDigits(row.holidayOnCalls)}
                      </td>
                      <td className="px-3 py-3 text-center font-medium text-indigo-800 tabular-nums">
                        {toPersianDigits(row.eveningNightOnCalls)}
                      </td>
                      <td className="px-3 py-3 text-center font-bold text-base text-teal-900 bg-teal-50/40 tabular-nums">
                        {toPersianDigits(row.totalOnCalls)}
                      </td>
                      <td className="px-4 py-3 text-slate-600 leading-5">
                        {row.delegatedBreakdown.length > 0 ? (
                          <div>
                            <span className="font-medium text-slate-800">
                              مستقیم: {toPersianDigits(row.directTotal)}
                            </span>
                            <span className="mx-1.5 text-slate-400">·</span>
                            <span>
                              مجموع همکاران منتسب: {toPersianDigits(row.delegatedTotal)} (
                              {row.delegatedBreakdown
                                .map(
                                  (d) =>
                                    `${d.doctorName}: ${toPersianDigits(d.total)} [تعطیل ${toPersianDigits(
                                      d.holidayOnCalls
                                    )} + عصر/شب ${toPersianDigits(d.eveningNightOnCalls)}]`
                                )
                                .join('، ')}
                              )
                            </span>
                          </div>
                        ) : (
                          <span>انجام‌شده به صورت مستقیم</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 bg-slate-50 font-bold text-slate-900">
                    <td colSpan={3} className="px-4 py-3 text-right">
                      جمع کل بخش در بازه انتخابی
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums text-rose-800">
                      {toPersianDigits(report.totalHolidayOnCalls)}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums text-indigo-800">
                      {toPersianDigits(report.totalEveningNightOnCalls)}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums text-base text-teal-900 bg-teal-50/70">
                      {toPersianDigits(report.grandTotalOnCalls)}
                    </td>
                    <td className="px-4 py-3" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          {/* Dedicated Attribution Transparency Card for Dr. Davanlou */}
          {davanlouRow && (
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-teal-700" aria-hidden="true" />
                <h3 className="text-sm font-bold text-slate-900">
                  تفکیک شفاف آنکالی‌های منتسب به {davanlouRow.doctorName}
                </h3>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                آنکالی‌های ثبت‌شده به نام دکتر رمضان‌پور، دکتر عبسی و دکتر سلیم‌بهرامی به صورت
                خودکار در جمع کل دکتر دوانلو لحاظ شده‌اند:
              </p>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5">
                  <div className="text-xs font-semibold text-slate-800">دکتر دوانلو (مستقیم)</div>
                  <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                    {toPersianDigits(davanlouRow.directTotal)} آنکالی
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    تعطیل: {toPersianDigits(davanlouRow.directHolidayOnCalls)} · عصر/شب:{' '}
                    {toPersianDigits(davanlouRow.directEveningNightOnCalls)}
                  </div>
                </div>

                {doctors
                  .filter((d) => d.onCallCreditToId === 'doc-davanlou' && d.active)
                  .map((subDoc) => {
                    const found = davanlouRow.delegatedBreakdown.find(
                      (b) => b.doctorId === subDoc.id
                    );
                    return (
                      <div
                        key={subDoc.id}
                        className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5"
                      >
                        <div className="text-xs font-semibold text-slate-800">{subDoc.name}</div>
                        <div className="mt-1 text-lg font-bold text-teal-800 tabular-nums">
                          {toPersianDigits(found?.total ?? 0)} آنکالی
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          تعطیل: {toPersianDigits(found?.holidayOnCalls ?? 0)} · عصر/شب:{' '}
                          {toPersianDigits(found?.eveningNightOnCalls ?? 0)}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
