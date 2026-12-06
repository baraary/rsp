import React, {useMemo, useRef, useState} from 'react';
import {ImagePlus, Printer, Trash2} from 'lucide-react';
import type {AppData, DateKey, LetterheadConfig, ShiftCode} from '../types/schedule';
import {
  formatJalaliDatePersian,
  formatJalaliMonthTitle,
  getMonthDays,
  JALALI_MONTH_NAMES,
  toPersianDigits,
} from '../utils/jalali';
import {
  calculateDoctorOnCallReport,
  calculateStaffSummaries,
  formatShiftNumber,
  isHolidayDate,
  SHIFT_MAP,
  STAFF_ROLE_LABELS,
} from '../utils/scheduling';
import {OfficialFooter, OfficialLetterhead} from './OfficialLetterhead';

export type PrintDocumentType = 'staff' | 'doctors' | 'oncall';

interface PrintPreviewViewProps {
  data: AppData;
  year: number;
  month: number;
  monthSchedule: Record<string, Record<number, ShiftCode>>;
  onCallStartDate: DateKey;
  onCallEndDate: DateKey;
  docType: PrintDocumentType;
  onChangeDocType: (type: PrintDocumentType) => void;
  onUpdateLetterhead: (patch: Partial<LetterheadConfig>) => void;
}

function renderStackedShift(code: ShiftCode): React.ReactNode {
  if (!code || code === '-') return null;
  if (code === 'م') {
    return <span className="font-sans text-[10.5px] font-bold">م</span>;
  }
  const letters = code.split('');
  return (
    <span
      dir="ltr"
      className="inline-flex flex-col items-center justify-center font-mono text-[9.5px] font-bold leading-[1.08] tracking-tight"
    >
      {letters.map((ch, idx) => (
        <span key={idx}>{ch}</span>
      ))}
    </span>
  );
}

export const PrintPreviewView: React.FC<PrintPreviewViewProps> = ({
  data,
  year,
  month,
  monthSchedule,
  onCallStartDate,
  onCallEndDate,
  docType,
  onChangeDocType,
  onUpdateLetterhead,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showStaffTotalsInPrint, setShowStaffTotalsInPrint] = useState(false);
  const [colorShiftPrint, setColorShiftPrint] = useState(false);

  const days = useMemo(() => getMonthDays(year, month), [year, month]);
  const activeStaff = useMemo(() => data.staff.filter((s) => s.active), [data.staff]);
  const doctorMap = useMemo(() => new Map(data.doctors.map((d) => [d.id, d])), [data.doctors]);

  const staffSummaries = useMemo(
    () => calculateStaffSummaries(activeStaff, monthSchedule, days.length, data.deShiftWeight),
    [activeStaff, monthSchedule, days.length, data.deShiftWeight]
  );
  const staffSummaryMap = useMemo(
    () => new Map(staffSummaries.map((s) => [s.staffId, s])),
    [staffSummaries]
  );

  const onCallReport = useMemo(
    () =>
      calculateDoctorOnCallReport(
        data.doctors,
        data.doctorSchedules,
        data.customHolidays,
        onCallStartDate,
        onCallEndDate
      ),
    [data.doctors, data.doctorSchedules, data.customHolidays, onCallStartDate, onCallEndDate]
  );

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateLetterhead({logoDataUrl: reader.result});
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const monthTitle = formatJalaliMonthTitle(year, month);
  const monthOnlyName = JALALI_MONTH_NAMES[month - 1] ?? '';
  const rangeLabel = `${formatJalaliDatePersian(onCallStartDate)} تا ${formatJalaliDatePersian(
    onCallEndDate
  )}`;

  const doctorsSubtitle = `${data.letterhead.doctorSheetTitle || 'برنامه آنکالی سونوگرافی'} ماه ${monthOnlyName}`;
  const onCallSubtitle = `${data.letterhead.onCallReportTitle} — ${rangeLabel}`;

  const splitIndex = Math.ceil(days.length / 2);
  const firstHalfDays = days.slice(0, splitIndex);
  const secondHalfDays = days.slice(splitIndex);

  return (
    <div className="space-y-6">
      {/* Dynamic @page orientation per document type */}
      <style media="print">{`
        @page {
          size: A4 ${docType === 'staff' ? 'landscape' : 'portrait'};
          margin: ${docType === 'staff' ? '6mm' : '9mm'};
        }
      `}</style>

      {/* Controls & Quick Letterhead Editor (Hidden during print) */}
      <section className="no-print rounded-xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
            role="tablist"
            aria-label="نوع فرم قابل چاپ"
          >
            <button
              type="button"
              role="tab"
              aria-selected={docType === 'staff'}
              onClick={() => onChangeDocType('staff')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                docType === 'staff'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              برنامه پرسنل (A4 افقی)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={docType === 'doctors'}
              onClick={() => onChangeDocType('doctors')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                docType === 'doctors'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              برنامه آنکالی پزشکان (A4 عمودی)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={docType === 'oncall'}
              onClick={() => onChangeDocType('oncall')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                docType === 'oncall'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              گزارش آنکالی بازه دلخواه
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className="hidden"
              aria-label="بارگذاری لوگوی سربرگ"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <ImagePlus className="w-4 h-4" aria-hidden="true" />
              {data.letterhead.logoDataUrl ? 'تعویض لوگو' : 'تغییر لوگو'}
            </button>
            {data.letterhead.logoDataUrl && (
              <button
                type="button"
                onClick={() => onUpdateLetterhead({logoDataUrl: null})}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer whitespace-nowrap"
                aria-label="بازگشت به لوگوی بیمارستان شفا"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              چاپ / ذخیره PDF
            </button>
          </div>
        </div>

        {/* Inline Editable Header Quick Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 border-t border-slate-100 pt-3">
          <label className="block">
            <span className="text-[11px] font-medium text-slate-600">نام مرکز زیر لوگو</span>
            <input
              type="text"
              value={data.letterhead.hospitalName}
              onChange={(e) => onUpdateLetterhead({hospitalName: e.target.value})}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="text-[11px] font-medium text-slate-600">تیتر اصلی سربرگ بخش</span>
            <input
              type="text"
              value={data.letterhead.departmentName}
              onChange={(e) => onUpdateLetterhead({departmentName: e.target.value})}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </label>
          {docType === 'doctors' ? (
            <label className="block">
              <span className="text-[11px] font-medium text-slate-600">مسئول فنی پایین برگ</span>
              <input
                type="text"
                value={data.letterhead.technicalDirectorLine}
                onChange={(e) => onUpdateLetterhead({technicalDirectorLine: e.target.value})}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </label>
          ) : (
            <div className="flex flex-col justify-end gap-1.5 pb-1">
              {docType === 'staff' && (
                <>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showStaffTotalsInPrint}
                      onChange={(e) => setShowStaffTotalsInPrint(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                    />
                    <span>نمایش ستون‌های جمع شیفت و شب‌کاری</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={colorShiftPrint}
                      onChange={(e) => setColorShiftPrint(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                    />
                    <span>رنگ‌آمیزی کد شیفت‌ها در چاپ</span>
                  </label>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Printable Official Document Sheet */}
      <article
        className={`print-sheet mx-auto rounded-xl border border-slate-300 bg-white p-5 sm:p-6 shadow-sm overflow-x-auto ${
          docType === 'staff' ? 'max-w-[1160px]' : 'max-w-[820px]'
        }`}
      >
        <OfficialLetterhead
          letterhead={data.letterhead}
          subtitle={
            docType === 'doctors'
              ? doctorsSubtitle
              : docType === 'oncall'
                ? onCallSubtitle
                : undefined
          }
        />

        {/* Document Body: Exact Shafa Staff Schedule Matrix */}
        {docType === 'staff' && (
          <>
            <table className="w-full border-collapse border-[1.5px] border-black text-[10px] text-black mt-2">
              <thead>
                {/* Row 1: Month Title Block + Day Numbers */}
                <tr>
                  <th
                    colSpan={2}
                    rowSpan={2}
                    className="border-[1.5px] border-black bg-[#C6AC95] px-2 py-2 text-center align-middle"
                  >
                    <div className="text-[15px] font-black text-black tracking-tight whitespace-nowrap">
                      {monthTitle}
                    </div>
                  </th>
                  {days.map((d) => (
                    <th
                      key={`num-${d.dateKey}`}
                      className="border border-black bg-[#E5D7C9] px-0.5 py-1 text-center font-bold text-[10px] tabular-nums w-[25px]"
                    >
                      {toPersianDigits(d.day)}
                    </th>
                  ))}
                  {showStaffTotalsInPrint && (
                    <>
                      <th
                        rowSpan={2}
                        className="border border-black bg-[#E5D7C9] px-1 py-1 text-center font-bold text-[9.5px] w-9"
                      >
                        شیفت
                      </th>
                      <th
                        rowSpan={2}
                        className="border border-black bg-[#E5D7C9] px-1 py-1 text-center font-bold text-[9.5px] w-8"
                      >
                        شب
                      </th>
                      <th
                        rowSpan={2}
                        className="border border-black bg-[#E5D7C9] px-1 py-1 text-center font-bold text-[9.5px] w-8"
                      >
                        مرخصی
                      </th>
                    </>
                  )}
                </tr>

                {/* Row 2: Vertical Weekday Names */}
                <tr>
                  {days.map((d) => {
                    const holiday = isHolidayDate(d.dateKey, d.isFriday, data.customHolidays);
                    return (
                      <th
                        key={`wk-${d.dateKey}`}
                        className={`border border-black px-0.5 py-1.5 text-center align-middle h-[62px] ${
                          holiday ? 'bg-[#E5E7EB]' : 'bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-center h-full">
                          <span className="vertical-weekday text-[9.5px] font-semibold text-black leading-none">
                            {d.weekdayName}
                          </span>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody>
                {activeStaff.map((member, idx) => {
                  const rowData = monthSchedule[member.id] ?? {};
                  const summary = staffSummaryMap.get(member.id);
                  const roleDisplay =
                    member.role === 'service'
                      ? 'خدمات-آماده ساز'
                      : STAFF_ROLE_LABELS[member.role];

                  return (
                    <tr key={member.id} className="h-[34px]">
                      <td className="border border-black bg-[#C6AC95] px-1 py-1 text-center font-bold text-[10px] tabular-nums w-6">
                        {toPersianDigits(idx + 1)}
                      </td>
                      <td className="border border-black bg-white px-2 py-1 text-center whitespace-nowrap min-w-[118px]">
                        <div className="font-bold text-[10.5px] text-black leading-tight">
                          {member.name}
                        </div>
                        <div className="text-[9px] font-medium text-black leading-tight mt-0.5">
                          ({roleDisplay})
                        </div>
                      </td>
                      {days.map((d) => {
                        const code = rowData[d.day] ?? '';
                        const holiday = isHolidayDate(d.dateKey, d.isFriday, data.customHolidays);
                        const meta = SHIFT_MAP[code] ?? SHIFT_MAP[''];
                        const hasShift = Boolean(code && code !== '-');

                        let bgClass = holiday ? 'bg-[#E5E7EB]' : 'bg-white';
                        if (colorShiftPrint && hasShift) {
                          bgClass = meta.printClass;
                        }

                        return (
                          <td
                            key={d.dateKey}
                            className={`border border-black px-0.5 py-0.5 text-center align-middle ${bgClass}`}
                          >
                            {renderStackedShift(code)}
                          </td>
                        );
                      })}
                      {showStaffTotalsInPrint && (
                        <>
                          <td className="border border-black bg-neutral-50 px-1 py-1 text-center font-bold tabular-nums">
                            {formatShiftNumber(summary?.totalShifts ?? 0)}
                          </td>
                          <td className="border border-black bg-neutral-50 px-1 py-1 text-center font-bold tabular-nums">
                            {toPersianDigits(summary?.nightCount ?? 0)}
                          </td>
                          <td className="border border-black bg-white px-1 py-1 text-center tabular-nums">
                            {toPersianDigits(summary?.leaveDays ?? 0)}
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <OfficialFooter
              letterhead={data.letterhead}
              notes={data.letterhead.staffFooterNotes}
            />
          </>
        )}

        {/* Document Body: Exact Shafa Doctors Monthly On-Call Split Table */}
        {docType === 'doctors' && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-2.5">
              {[firstHalfDays, secondHalfDays].map((halfDays, halfIdx) => (
                <table
                  key={halfIdx}
                  className="w-full border-collapse border-[1.5px] border-black text-[12px] text-black"
                >
                  <thead>
                    <tr className="bg-[#EFECE6] text-black border-b-[1.5px] border-black">
                      <th className="border border-black px-2 py-1.5 text-center font-bold w-11">
                        تاریخ
                      </th>
                      <th className="border border-black px-2 py-1.5 text-center font-bold w-24">
                        روز
                      </th>
                      <th className="border border-black px-2 py-1.5 text-center font-bold">
                        پزشک
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {halfDays.map((d) => {
                      const entry = data.doctorSchedules[d.dateKey];
                      const morningName = entry?.morningDoctorId
                        ? doctorMap.get(entry.morningDoctorId)?.name ?? ''
                        : '';
                      const onCallName = entry?.onCallDoctorId
                        ? doctorMap.get(entry.onCallDoctorId)?.name ?? ''
                        : '';

                      let displayDoctors = '—';
                      if (morningName && onCallName && morningName !== onCallName) {
                        displayDoctors = `${morningName} – ${onCallName}`;
                      } else if (morningName) {
                        displayDoctors = morningName;
                      } else if (onCallName) {
                        displayDoctors = onCallName;
                      }

                      return (
                        <tr key={d.dateKey} className="bg-white">
                          <td className="border border-black px-1.5 py-1.5 text-center font-bold tabular-nums">
                            {toPersianDigits(d.day)}
                          </td>
                          <td className="border border-black px-2 py-1.5 text-center font-medium whitespace-nowrap">
                            {d.weekdayName}
                          </td>
                          <td className="border border-black px-2 py-1.5 text-center font-semibold">
                            {displayDoctors}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ))}
            </div>

            {data.letterhead.doctorBulletNote && (
              <div className="mt-4 border border-black px-4 py-2 text-right text-[12px] font-bold text-black">
                • {data.letterhead.doctorBulletNote}
              </div>
            )}

            {data.letterhead.technicalDirectorLine && (
              <div className="mt-3 text-left text-[12px] font-bold text-black px-1">
                {data.letterhead.technicalDirectorLine}
              </div>
            )}
          </>
        )}

        {/* Document Body: On-Call Range Report */}
        {docType === 'oncall' && (
          <>
            <table className="w-full border-collapse border-[1.5px] border-black text-xs text-black">
              <thead>
                <tr className="bg-[#EFECE6] text-black">
                  <th className="border border-black px-3 py-2 text-center w-12">ردیف</th>
                  <th className="border border-black px-3 py-2 text-right">نام پزشک</th>
                  <th className="border border-black px-3 py-2 text-center">
                    تعداد آنکالی روز تعطیل
                  </th>
                  <th className="border border-black px-3 py-2 text-center">
                    تعداد آنکالی عصر و شب
                  </th>
                  <th className="border border-black px-3 py-2 text-center bg-[#E5D7C9] font-bold">
                    جمع کل آنکالی
                  </th>
                  <th className="border border-black px-3 py-2 text-right">توضیحات تفکیک</th>
                </tr>
              </thead>
              <tbody>
                {onCallReport.rows.map((row, idx) => (
                  <tr key={row.doctorId}>
                    <td className="border border-black px-3 py-2 text-center tabular-nums">
                      {toPersianDigits(idx + 1)}
                    </td>
                    <td className="border border-black px-3 py-2 font-bold text-black">
                      {row.doctorName}
                    </td>
                    <td className="border border-black px-3 py-2 text-center tabular-nums">
                      {toPersianDigits(row.holidayOnCalls)}
                    </td>
                    <td className="border border-black px-3 py-2 text-center tabular-nums">
                      {toPersianDigits(row.eveningNightOnCalls)}
                    </td>
                    <td className="border border-black px-3 py-2 text-center font-bold tabular-nums bg-neutral-50">
                      {toPersianDigits(row.totalOnCalls)}
                    </td>
                    <td className="border border-black px-3 py-2 text-[11px] text-neutral-800">
                      {row.delegatedBreakdown.length > 0
                        ? `مستقیم: ${toPersianDigits(row.directTotal)} | ${row.delegatedBreakdown
                            .map((b) => `${b.doctorName}: ${toPersianDigits(b.total)}`)
                            .join('، ')}`
                        : 'مستقیم'}
                    </td>
                  </tr>
                ))}
                <tr className="bg-[#EFECE6] font-bold">
                  <td colSpan={2} className="border border-black px-3 py-2 text-right">
                    جمع کل ({toPersianDigits(onCallReport.daysCount)} روز —{' '}
                    {toPersianDigits(onCallReport.holidaysCount)} تعطیل)
                  </td>
                  <td className="border border-black px-3 py-2 text-center tabular-nums">
                    {toPersianDigits(onCallReport.totalHolidayOnCalls)}
                  </td>
                  <td className="border border-black px-3 py-2 text-center tabular-nums">
                    {toPersianDigits(onCallReport.totalEveningNightOnCalls)}
                  </td>
                  <td className="border border-black px-3 py-2 text-center tabular-nums bg-[#E5D7C9]">
                    {toPersianDigits(onCallReport.grandTotalOnCalls)}
                  </td>
                  <td className="border border-black px-3 py-2" />
                </tr>
              </tbody>
            </table>

            <OfficialFooter
              letterhead={data.letterhead}
              notes={data.letterhead.doctorFooterNotes}
            />
          </>
        )}
      </article>
    </div>
  );
};
