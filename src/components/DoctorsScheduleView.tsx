import React, {useMemo} from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Copy,
  Download,
  Printer,
  Stethoscope,
} from 'lucide-react';
import type {DateKey, Doctor, DoctorDayEntry} from '../types/schedule';
import {formatJalaliMonthTitle, getMonthDays, makeDateKey, toPersianDigits} from '../utils/jalali';
import {
  calculateDoctorOnCallReport,
  detectDoctorScheduleIssues,
  isHolidayDate,
} from '../utils/scheduling';

interface DoctorsScheduleViewProps {
  year: number;
  month: number;
  doctors: Doctor[];
  doctorSchedules: Record<DateKey, DoctorDayEntry>;
  customHolidays: Record<DateKey, boolean>;
  onUpdateDoctorDay: (dateKey: DateKey, patch: Partial<DoctorDayEntry>) => void;
  onToggleHoliday: (dateKey: DateKey, currentlyHoliday: boolean) => void;
  onCopyPreviousMonth: () => void;
  onExportCsv: () => void;
  onOpenPrintPreview: () => void;
  onOpenOnCallCalculator: () => void;
}

export const DoctorsScheduleView: React.FC<DoctorsScheduleViewProps> = ({
  year,
  month,
  doctors,
  doctorSchedules,
  customHolidays,
  onUpdateDoctorDay,
  onToggleHoliday,
  onCopyPreviousMonth,
  onExportCsv,
  onOpenPrintPreview,
  onOpenOnCallCalculator,
}) => {
  const days = useMemo(() => getMonthDays(year, month), [year, month]);
  const activeDoctors = useMemo(() => doctors.filter((d) => d.active), [doctors]);
  const doctorMap = useMemo(() => new Map(doctors.map((d) => [d.id, d])), [doctors]);

  const monthReport = useMemo(() => {
    const startKey = makeDateKey(year, month, 1);
    const endKey = makeDateKey(year, month, days.length);
    return calculateDoctorOnCallReport(doctors, doctorSchedules, customHolidays, startKey, endKey);
  }, [doctors, doctorSchedules, customHolidays, year, month, days.length]);

  const issues = useMemo(
    () => detectDoctorScheduleIssues(year, month, doctorSchedules, customHolidays),
    [year, month, doctorSchedules, customHolidays]
  );

  const getDoctorLabelWithCredit = (doc: Doctor) => {
    if (!doc.onCallCreditToId) return doc.name;
    const target = doctorMap.get(doc.onCallCreditToId);
    return target ? `${doc.name} (برای ${target.name.replace('دکتر ', '')})` : doc.name;
  };

  const describeDayCredit = (entry: DoctorDayEntry | undefined, holiday: boolean): string => {
    const parts: string[] = [];
    if (holiday && entry?.morningDoctorId) {
      const d = doctorMap.get(entry.morningDoctorId);
      const target = d?.onCallCreditToId ? doctorMap.get(d.onCallCreditToId) : d;
      if (target) {
        parts.push(
          d && d.id !== target.id
            ? `تعطیل: ۱ (${target.name} از طریق ${d.name})`
            : `تعطیل: ۱ (${target.name})`
        );
      }
    }
    if (entry?.onCallDoctorId) {
      const d = doctorMap.get(entry.onCallDoctorId);
      const target = d?.onCallCreditToId ? doctorMap.get(d.onCallCreditToId) : d;
      if (target) {
        parts.push(
          d && d.id !== target.id
            ? `عصر/شب: ۱ (${target.name} از طریق ${d.name})`
            : `عصر/شب: ۱ (${target.name})`
        );
      }
    }
    return parts.length > 0 ? parts.join(' · ') : 'بدون آنکالی ثبت‌شده';
  };

  return (
    <div className="space-y-6">
      {/* Month On-Call Summary Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <section className="lg:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-teal-700" aria-hidden="true" />
              <h2 className="text-sm font-bold text-slate-900">
                خلاصه آنکالی {formatJalaliMonthTitle(year, month)}
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenOnCallCalculator}
              className="text-xs font-semibold text-teal-700 hover:text-teal-900 underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              محاسبه در بازه تاریخ دلخواه
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-2 text-right font-semibold">پزشک</th>
                  <th className="px-2 py-2 text-center font-semibold">روز تعطیل</th>
                  <th className="px-2 py-2 text-center font-semibold">عصر و شب</th>
                  <th className="px-2 py-2 text-center font-semibold">جمع آنکالی</th>
                  <th className="px-4 py-2 text-right font-semibold">توضیح تفکیک</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthReport.rows.map((row) => (
                  <tr key={row.doctorId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2 font-semibold text-slate-900 whitespace-nowrap">
                      {row.doctorName}
                    </td>
                    <td className="px-2 py-2 text-center tabular-nums text-slate-700">
                      {toPersianDigits(row.holidayOnCalls)}
                    </td>
                    <td className="px-2 py-2 text-center tabular-nums text-slate-700">
                      {toPersianDigits(row.eveningNightOnCalls)}
                    </td>
                    <td className="px-2 py-2 text-center font-bold text-teal-800 tabular-nums text-sm">
                      {toPersianDigits(row.totalOnCalls)}
                    </td>
                    <td className="px-4 py-2 text-[11px] text-slate-500">
                      {row.delegatedBreakdown.length > 0 ? (
                        <span>
                          مستقیم: {toPersianDigits(row.directTotal)}،{' '}
                          {row.delegatedBreakdown
                            .map((d) => `${d.doctorName} (${toPersianDigits(d.total)})`)
                            .join('، ')}
                        </span>
                      ) : (
                        <span>مستقیم</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-4 rounded-xl border border-slate-200 bg-white flex flex-col justify-between p-4">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">وضعیت پوشش پزشکان</h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {toPersianDigits(monthReport.holidaysCount)} روز تعطیل
              </span>
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-600">
              قانون محاسبه: هر روز تعطیل (جمعه یا تعطیل رسمی) معادل{' '}
              <strong className="text-slate-900">۱ آنکالی</strong> و هر شیفت عصر/شب معادل{' '}
              <strong className="text-slate-900">۱ آنکالی</strong> است. آنکالی دکتر رمضان‌پور، دکتر
              عبسی و دکتر سلیم‌بهرامی به صورت خودکار برای{' '}
              <strong className="text-teal-800">دکتر دوانلو</strong> ثبت می‌شود.
            </p>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3">
            {issues.length === 0 ? (
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                تمام روزهای این ماه دارای پزشک روزانه و آنکال هستند
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {toPersianDigits(issues.length)} مورد روز بدون پزشک تعیین‌شده
                </div>
                <p className="text-[11px] text-slate-500 leading-5">
                  اولین مورد: {issues[0].message}
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Daily Doctor Assignment Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-600" aria-hidden="true" />
            <h2 className="text-sm font-bold text-slate-900">
              جدول روزانه پزشک سونوگرافی و پزشک آنکال — {formatJalaliMonthTitle(year, month)}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onCopyPreviousMonth}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              کپی از ماه قبل
            </button>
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
              چاپ برنامه پزشکان
            </button>
          </div>
        </div>

        <div className="overflow-x-auto schedule-scroll">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3 py-2.5 text-center font-semibold w-20">تاریخ</th>
                <th className="px-3 py-2.5 text-right font-semibold w-24">روز هفته</th>
                <th className="px-3 py-2.5 text-center font-semibold w-24">تعطیل رسمی</th>
                <th className="px-3 py-2.5 text-right font-semibold min-w-[210px]">
                  پزشک سونوگرافی روزانه (صبح / تعطیل)
                </th>
                <th className="px-3 py-2.5 text-right font-semibold min-w-[210px]">
                  پزشک سونوگراف عصر و شب (آنکال)
                </th>
                <th className="px-3 py-2.5 text-right font-semibold min-w-[200px]">
                  ثبت آنکالی این روز
                </th>
                <th className="px-3 py-2.5 text-right font-semibold min-w-[140px]">توضیحات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {days.map((d) => {
                const holiday = isHolidayDate(d.dateKey, d.isFriday, customHolidays);
                const entry = doctorSchedules[d.dateKey] ?? {
                  morningDoctorId: '',
                  onCallDoctorId: '',
                  note: '',
                };

                return (
                  <tr
                    key={d.dateKey}
                    className={`transition-colors ${
                      holiday ? 'bg-rose-50/50 hover:bg-rose-50/80' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="px-3 py-2 text-center font-bold tabular-nums text-slate-800 whitespace-nowrap">
                      {toPersianDigits(d.year)}/{toPersianDigits(String(d.month).padStart(2, '0'))}/
                      {toPersianDigits(String(d.day).padStart(2, '0'))}
                    </td>
                    <td
                      className={`px-3 py-2 font-medium whitespace-nowrap ${
                        holiday ? 'text-rose-800 font-semibold' : 'text-slate-700'
                      }`}
                    >
                      {d.weekdayName}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={holiday}
                          onChange={() => onToggleHoliday(d.dateKey, holiday)}
                          aria-label={`وضعیت تعطیل روز ${toPersianDigits(d.day)} ${d.weekdayName}`}
                          className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                        />
                        <span className={`text-[11px] ${holiday ? 'text-rose-700 font-semibold' : 'text-slate-500'}`}>
                          {holiday ? 'تعطیل' : 'عادی'}
                        </span>
                      </label>
                    </td>
                    <td className="px-3 py-1.5">
                      <select
                        aria-label={`پزشک سونوگرافی روزانه روز ${toPersianDigits(d.day)}`}
                        value={entry.morningDoctorId}
                        onChange={(e) =>
                          onUpdateDoctorDay(d.dateKey, {morningDoctorId: e.target.value})
                        }
                        className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600 ${
                          !entry.morningDoctorId ? 'border-amber-300' : 'border-slate-300'
                        }`}
                      >
                        <option value="">— انتخاب پزشک —</option>
                        {activeDoctors.map((doc) => (
                          <option key={doc.id} value={doc.id}>
                            {getDoctorLabelWithCredit(doc)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-1.5">
                      <select
                        aria-label={`پزشک آنکال عصر و شب روز ${toPersianDigits(d.day)}`}
                        value={entry.onCallDoctorId}
                        onChange={(e) =>
                          onUpdateDoctorDay(d.dateKey, {onCallDoctorId: e.target.value})
                        }
                        className={`w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600 ${
                          !entry.onCallDoctorId ? 'border-rose-300' : 'border-slate-300'
                        }`}
                      >
                        <option value="">— انتخاب پزشک آنکال —</option>
                        {activeDoctors.map((doc) => (
                          <option key={doc.id} value={doc.id}>
                            {getDoctorLabelWithCredit(doc)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2 text-[11px] text-slate-600">
                      {describeDayCredit(entry, holiday)}
                    </td>
                    <td className="px-3 py-1.5">
                      <input
                        type="text"
                        aria-label={`توضیحات روز ${toPersianDigits(d.day)}`}
                        value={entry.note ?? ''}
                        onChange={(e) => onUpdateDoctorDay(d.dateKey, {note: e.target.value})}
                        placeholder="یادداشت..."
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
