import React, {useRef, useState} from 'react';
import {
  Check,
  Download,
  ImagePlus,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import type {AppData, Doctor, LetterheadConfig, StaffMember, StaffRole} from '../types/schedule';
import {STAFF_ROLE_LABELS} from '../utils/scheduling';

interface SettingsViewProps {
  data: AppData;
  onAddStaff: (name: string, role: StaffRole) => void;
  onToggleStaffActive: (id: string) => void;
  onRemoveStaff: (id: string) => void;
  onAddDoctor: (name: string, creditToId?: string) => void;
  onToggleDoctorActive: (id: string) => void;
  onUpdateLetterhead: (patch: Partial<LetterheadConfig>) => void;
  onUpdateSignatures: (patch: Partial<LetterheadConfig['signatures']>) => void;
  onUpdateDeShiftWeight: (weight: number) => void;
  onExportJsonBackup: () => void;
  onImportJsonBackup: (jsonText: string) => {ok: boolean; message: string};
  onResetDefaults: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  data,
  onAddStaff,
  onToggleStaffActive,
  onRemoveStaff,
  onAddDoctor,
  onToggleDoctorActive,
  onUpdateLetterhead,
  onUpdateSignatures,
  onUpdateDeShiftWeight,
  onExportJsonBackup,
  onImportJsonBackup,
  onResetDefaults,
}) => {
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<StaffRole>('radiographer');
  const [newDoctorName, setNewDoctorName] = useState('');
  const [newDoctorCreditTo, setNewDoctorCreditTo] = useState('');
  const [backupNotice, setBackupNotice] = useState<{ok: boolean; text: string} | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const backupInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const billingDoctors = data.doctors.filter((d) => !d.onCallCreditToId);

  const handleStaffSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newStaffName.trim();
    if (!trimmed) return;
    onAddStaff(trimmed, newStaffRole);
    setNewStaffName('');
  };

  const handleDoctorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newDoctorName.trim();
    if (!trimmed) return;
    onAddDoctor(trimmed, newDoctorCreditTo || undefined);
    setNewDoctorName('');
    setNewDoctorCreditTo('');
  };

  const handleBackupFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const res = onImportJsonBackup(reader.result);
        setBackupNotice({ok: res.ok, text: res.message});
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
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

  return (
    <div className="space-y-6">
      {/* Backup & Offline Data Management */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              پشتیبان‌گیری و انتقال اطلاعات آفلاین
            </h2>
            <p className="mt-1 text-xs text-slate-600 leading-5">
              تمام برنامه‌های ثبت‌شده به صورت خودکار در حافظه مرورگر شما ذخیره می‌شوند و بدون نیاز به
              اینترنت در دسترس هستند. برای انتقال برنامه به سیستم دیگر یا نگهداری نسخه پشتیبان، از
              فایل JSON استفاده کنید.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="./radiology-offline.html"
              download="radiology-shafa-offline.html"
              className={`inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100 whitespace-nowrap ${
                typeof window !== 'undefined' && window.location.protocol === 'file:' ? 'hidden' : ''
              }`}
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              دانلود نسخه تک‌فایل آفلاین (برای CD)
            </a>

            <button
              type="button"
              onClick={onExportJsonBackup}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              دانلود فایل پشتیبان (JSON)
            </button>

            <input
              ref={backupInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleBackupFileChange}
              className="hidden"
              aria-label="بازیابی فایل پشتیبان"
            />
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              بازیابی از پشتیبان
            </button>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-rose-700 hover:border-rose-300 hover:bg-rose-50 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                بازنشانی به پیش‌فرض
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs">
                <span className="text-rose-800 font-medium">همه تغییرات بازنشانی شود؟</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetDefaults();
                    setConfirmReset(false);
                    setBackupNotice({ok: true, text: 'اطلاعات به حالت پیش‌فرض بازنشانی شد.'});
                  }}
                  className="rounded bg-rose-600 px-2 py-0.5 text-white font-semibold hover:bg-rose-700 cursor-pointer"
                >
                  بله
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  انصراف
                </button>
              </div>
            )}
          </div>
        </div>

        {backupNotice && (
          <div
            role="status"
            className={`mt-3 rounded-lg border px-3.5 py-2 text-xs font-medium flex items-center gap-2 ${
              backupNotice.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {backupNotice.ok && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
            <span>{backupNotice.text}</span>
          </div>
        )}
      </section>

      {/* Letterhead & Shift Calculation Settings */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">تنظیمات سربرگ رسمی، لوگو و امضاها</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              این مشخصات در بالای فرم‌های چاپی برنامه پرسنل، پزشکان و گزارش آنکالی نمایش داده می‌شوند.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              onChange={handleLogoFileChange}
              className="hidden"
              aria-label="انتخاب فایل لوگو"
            />
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" aria-hidden="true" />
              {data.letterhead.logoDataUrl ? 'تعویض لوگو' : 'بارگذاری لوگو'}
            </button>
            {data.letterhead.logoDataUrl && (
              <button
                type="button"
                onClick={() => onUpdateLetterhead({logoDataUrl: null})}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                حذف لوگو
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-slate-700">نام بیمارستان / مرکز (زیر لوگو)</span>
            <input
              type="text"
              value={data.letterhead.hospitalName}
              onChange={(e) => onUpdateLetterhead({hospitalName: e.target.value})}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </label>
          <label className="block md:col-span-2">
            <span className="text-xs font-medium text-slate-700">تیتر اصلی سربرگ بخش</span>
            <input
              type="text"
              value={data.letterhead.departmentName}
              onChange={(e) => onUpdateLetterhead({departmentName: e.target.value})}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700">عنوان زیرمجموعه / دانشگاه (اختیاری)</span>
            <input
              type="text"
              value={data.letterhead.universityName}
              onChange={(e) => onUpdateLetterhead({universityName: e.target.value})}
              placeholder="در صورت نیاز وارد کنید..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700">خط مسئول فنی پایین برگه پزشکان</span>
            <input
              type="text"
              value={data.letterhead.technicalDirectorLine}
              onChange={(e) => onUpdateLetterhead({technicalDirectorLine: e.target.value})}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700">
              ضریب محاسبه شیفت ویژه De (صبح و نیم‌عصر تا ۱۶)
            </span>
            <select
              value={data.deShiftWeight}
              onChange={(e) => onUpdateDeShiftWeight(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              <option value={1.5}>۱.۵ شیفت (پیش‌فرض: صبح + نیم‌عصر)</option>
              <option value={1}>۱ شیفت</option>
              <option value={2}>۲ شیفت</option>
            </select>
          </label>
          <label className="block md:col-span-3">
            <span className="text-xs font-medium text-slate-700">نکته کادربندی پایین برنامه پزشکان</span>
            <input
              type="text"
              value={data.letterhead.doctorBulletNote}
              onChange={(e) => onUpdateLetterhead({doctorBulletNote: e.target.value})}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-slate-100 pt-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-800">امضای سمت راست (چاپ پرسنل)</div>
            <input
              type="text"
              value={data.letterhead.signatures.rightTitle}
              onChange={(e) => onUpdateSignatures({rightTitle: e.target.value})}
              placeholder="عنوان سمت"
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            />
            <input
              type="text"
              value={data.letterhead.signatures.rightName}
              onChange={(e) => onUpdateSignatures({rightName: e.target.value})}
              placeholder="نام و نام خانوادگی"
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-800">امضای سمت چپ (چاپ پرسنل)</div>
            <input
              type="text"
              value={data.letterhead.signatures.leftTitle}
              onChange={(e) => onUpdateSignatures({leftTitle: e.target.value})}
              placeholder="عنوان سمت"
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            />
            <input
              type="text"
              value={data.letterhead.signatures.leftName}
              onChange={(e) => onUpdateSignatures({leftName: e.target.value})}
              placeholder="نام و نام خانوادگی"
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-800">امضای سوم وسط (اختیاری)</div>
            <input
              type="text"
              value={data.letterhead.signatures.centerTitle}
              onChange={(e) => onUpdateSignatures({centerTitle: e.target.value})}
              placeholder="در صورت خالی بودن نمایش داده نمی‌شود"
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            />
            <input
              type="text"
              value={data.letterhead.signatures.centerName}
              onChange={(e) => onUpdateSignatures({centerName: e.target.value})}
              placeholder="نام و نام خانوادگی"
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Staff & Doctors Directory Management */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Staff Directory */}
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-bold text-slate-900">مدیریت فهرست پرسنل بخش</h2>
          </div>

          <form onSubmit={handleStaffSubmit} className="flex flex-wrap gap-2 border-b border-slate-200 bg-slate-50/70 p-3">
            <input
              type="text"
              value={newStaffName}
              onChange={(e) => setNewStaffName(e.target.value)}
              placeholder="نام پرسنل جدید..."
              aria-label="نام پرسنل جدید"
              className="flex-1 min-w-[140px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            />
            <select
              value={newStaffRole}
              onChange={(e) => setNewStaffRole(e.target.value as StaffRole)}
              aria-label="سمت پرسنل جدید"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              <option value="radiographer">پرتوکار</option>
              <option value="reception">پذیرش</option>
              <option value="service">خدمات و آماده‌ساز</option>
              <option value="supervisor">مسئول بخش</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              افزودن
            </button>
          </form>

          <ul className="divide-y divide-slate-100">
            {data.staff.map((member: StaffMember) => (
              <li
                key={member.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
              >
                <div>
                  <span
                    className={`font-semibold ${
                      member.active ? 'text-slate-900' : 'text-slate-400 line-through'
                    }`}
                  >
                    {member.name}
                  </span>
                  <span className="mx-1.5 text-slate-300">·</span>
                  <span className="text-slate-500">{STAFF_ROLE_LABELS[member.role]}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleStaffActive(member.id)}
                    className="text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
                  >
                    {member.active ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveStaff(member.id)}
                    aria-label={`حذف ${member.name}`}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Doctors Directory */}
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-bold text-slate-900">مدیریت فهرست پزشکان و انتساب آنکالی</h2>
          </div>

          <form onSubmit={handleDoctorSubmit} className="flex flex-wrap gap-2 border-b border-slate-200 bg-slate-50/70 p-3">
            <input
              type="text"
              value={newDoctorName}
              onChange={(e) => setNewDoctorName(e.target.value)}
              placeholder="نام پزشک جدید (مثلاً دکتر ...)"
              aria-label="نام پزشک جدید"
              className="flex-1 min-w-[140px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            />
            <select
              value={newDoctorCreditTo}
              onChange={(e) => setNewDoctorCreditTo(e.target.value)}
              aria-label="احتساب آنکالی به نام"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              <option value="">آنکالی مستقل (به نام خود پزشک)</option>
              {billingDoctors.map((bd) => (
                <option key={bd.id} value={bd.id}>
                  آنکالی به نام {bd.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              افزودن
            </button>
          </form>

          <ul className="divide-y divide-slate-100">
            {data.doctors.map((doc: Doctor) => {
              const target = doc.onCallCreditToId
                ? data.doctors.find((d) => d.id === doc.onCallCreditToId)
                : null;
              return (
                <li
                  key={doc.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                >
                  <div>
                    <span
                      className={`font-semibold ${
                        doc.active ? 'text-slate-900' : 'text-slate-400 line-through'
                      }`}
                    >
                      {doc.name}
                    </span>
                    {target && (
                      <>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span className="text-teal-700">آنکالی برای {target.name}</span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleDoctorActive(doc.id)}
                    className="text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
                  >
                    {doc.active ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
};
