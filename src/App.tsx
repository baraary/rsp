import {useEffect, useMemo, useState} from 'react';
import {
  Calculator,
  ChevronLeft,
  ChevronRight,
  Menu,
  Printer,
  Settings,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import type {
  AppData,
  DateKey,
  DoctorDayEntry,
  LetterheadConfig,
  ShiftCode,
  StaffRole,
} from './types/schedule';
import {createInitialAppData} from './data/defaults';
import {
  formatJalaliMonthTitle,
  getCurrentJalaliDate,
  getJalaliMonthLength,
  getMonthDays,
  makeDateKey,
  makeMonthKey,
  stepJalaliMonth,
} from './utils/jalali';
import {
  buildDoctorsScheduleCsv,
  buildStaffScheduleCsv,
  loadAppData,
  saveAppData,
  triggerFileDownload,
  validateImportedData,
} from './utils/storage';
import {DefaultMedicalEmblem} from './components/OfficialLetterhead';
import {DoctorsScheduleView} from './components/DoctorsScheduleView';
import {OnCallReportView} from './components/OnCallReportView';
import {PrintPreviewView, type PrintDocumentType} from './components/PrintPreviewView';
import {OfflineBanner, PWAInstallButton} from './components/PWAControls';
import {SettingsView} from './components/SettingsView';
import {StaffScheduleView} from './components/StaffScheduleView';

type ActiveTab = 'staff' | 'doctors' | 'oncall' | 'print' | 'settings';

export default function App() {
  const initialDate = useMemo(() => getCurrentJalaliDate(), []);

  const [selectedYear, setSelectedYear] = useState<number>(initialDate.year);
  const [selectedMonth, setSelectedMonth] = useState<number>(initialDate.month);
  const [activeTab, setActiveTab] = useState<ActiveTab>('staff');
  const [printDocType, setPrintDocType] = useState<PrintDocumentType>('staff');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [data, setData] = useState<AppData>(() =>
    loadAppData(initialDate.year, initialDate.month)
  );

  // Arbitrary Jalali date range for On-Call Calculator (defaults to current month)
  const [onCallStartDate, setOnCallStartDate] = useState<DateKey>(() =>
    makeDateKey(initialDate.year, initialDate.month, 1)
  );
  const [onCallEndDate, setOnCallEndDate] = useState<DateKey>(() =>
    makeDateKey(
      initialDate.year,
      initialDate.month,
      getJalaliMonthLength(initialDate.year, initialDate.month)
    )
  );

  // Persist every update to localStorage for 100% offline reliability
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const monthKey = makeMonthKey(selectedYear, selectedMonth);
  const currentStaffMonth = data.staffSchedules[monthKey] ?? {};

  const handleStepMonth = (delta: number) => {
    const next = stepJalaliMonth(selectedYear, selectedMonth, delta);
    setSelectedYear(next.year);
    setSelectedMonth(next.month);
  };

  const handleSetStaffShift = (staffId: string, day: number, code: ShiftCode) => {
    setData((prev) => {
      const existingMonth = prev.staffSchedules[monthKey] ?? {};
      const existingRow = existingMonth[staffId] ?? {};
      return {
        ...prev,
        staffSchedules: {
          ...prev.staffSchedules,
          [monthKey]: {
            ...existingMonth,
            [staffId]: {
              ...existingRow,
              [day]: code,
            },
          },
        },
      };
    });
  };

  const handleToggleHoliday = (dateKey: DateKey, currentlyHoliday: boolean) => {
    setData((prev) => ({
      ...prev,
      customHolidays: {
        ...prev.customHolidays,
        [dateKey]: !currentlyHoliday,
      },
    }));
  };

  const handleCopyPrevStaffMonth = () => {
    const prevM = stepJalaliMonth(selectedYear, selectedMonth, -1);
    const prevKey = makeMonthKey(prevM.year, prevM.month);
    const prevSched = data.staffSchedules[prevKey];
    if (!prevSched || Object.keys(prevSched).length === 0) {
      showToast('برنامه‌ای برای ماه قبل جهت کپی ثبت نشده است.');
      return;
    }
    const currLen = getJalaliMonthLength(selectedYear, selectedMonth);
    const cloned: Record<string, Record<number, ShiftCode>> = {};
    for (const [staffId, row] of Object.entries(prevSched)) {
      cloned[staffId] = {};
      for (let d = 1; d <= currLen; d += 1) {
        if (row[d]) cloned[staffId][d] = row[d];
      }
    }
    setData((prev) => ({
      ...prev,
      staffSchedules: {
        ...prev.staffSchedules,
        [monthKey]: cloned,
      },
    }));
    showToast(`برنامه پرسنل از ${formatJalaliMonthTitle(prevM.year, prevM.month)} کپی شد.`);
  };

  const handleClearStaffMonth = () => {
    setData((prev) => ({
      ...prev,
      staffSchedules: {
        ...prev.staffSchedules,
        [monthKey]: {},
      },
    }));
    showToast('برنامه پرسنل این ماه پاک شد.');
  };

  const handleUpdateDoctorDay = (dateKey: DateKey, patch: Partial<DoctorDayEntry>) => {
    setData((prev) => {
      const existing = prev.doctorSchedules[dateKey] ?? {
        morningDoctorId: '',
        onCallDoctorId: '',
        note: '',
      };
      return {
        ...prev,
        doctorSchedules: {
          ...prev.doctorSchedules,
          [dateKey]: {
            ...existing,
            ...patch,
          },
        },
      };
    });
  };

  const handleCopyPrevDoctorMonth = () => {
    const prevM = stepJalaliMonth(selectedYear, selectedMonth, -1);
    const prevDays = getMonthDays(prevM.year, prevM.month);
    const currDays = getMonthDays(selectedYear, selectedMonth);
    const hasPrev = prevDays.some((d) => data.doctorSchedules[d.dateKey]);
    if (!hasPrev) {
      showToast('برنامه پزشکان در ماه قبل ثبت نشده است.');
      return;
    }

    setData((prev) => {
      const nextDocs = {...prev.doctorSchedules};
      currDays.forEach((d, idx) => {
        const srcDay = prevDays[idx];
        if (srcDay && prev.doctorSchedules[srcDay.dateKey]) {
          nextDocs[d.dateKey] = {...prev.doctorSchedules[srcDay.dateKey]};
        }
      });
      return {
        ...prev,
        doctorSchedules: nextDocs,
      };
    });
    showToast(`برنامه پزشکان از ${formatJalaliMonthTitle(prevM.year, prevM.month)} کپی شد.`);
  };

  const handleUpdateLetterhead = (patch: Partial<LetterheadConfig>) => {
    setData((prev) => ({
      ...prev,
      letterhead: {
        ...prev.letterhead,
        ...patch,
      },
    }));
  };

  const handleUpdateSignatures = (patch: Partial<LetterheadConfig['signatures']>) => {
    setData((prev) => ({
      ...prev,
      letterhead: {
        ...prev.letterhead,
        signatures: {
          ...prev.letterhead.signatures,
          ...patch,
        },
      },
    }));
  };

  const handleAddStaff = (name: string, role: StaffRole) => {
    const id = `st-custom-${Date.now()}`;
    setData((prev) => ({
      ...prev,
      staff: [...prev.staff, {id, name, role, active: true}],
    }));
    showToast(`پرسنل «${name}» به فهرست اضافه شد.`);
  };

  const handleToggleStaffActive = (id: string) => {
    setData((prev) => ({
      ...prev,
      staff: prev.staff.map((s) => (s.id === id ? {...s, active: !s.active} : s)),
    }));
  };

  const handleRemoveStaff = (id: string) => {
    setData((prev) => ({
      ...prev,
      staff: prev.staff.filter((s) => s.id !== id),
    }));
  };

  const handleAddDoctor = (name: string, creditToId?: string) => {
    const id = `doc-custom-${Date.now()}`;
    setData((prev) => ({
      ...prev,
      doctors: [
        ...prev.doctors,
        {id, name, onCallCreditToId: creditToId, active: true},
      ],
    }));
    showToast(`پزشک «${name}» به فهرست اضافه شد.`);
  };

  const handleToggleDoctorActive = (id: string) => {
    setData((prev) => ({
      ...prev,
      doctors: prev.doctors.map((d) => (d.id === id ? {...d, active: !d.active} : d)),
    }));
  };

  const handleExportStaffCsv = () => {
    const csv = buildStaffScheduleCsv(data, selectedYear, selectedMonth, currentStaffMonth);
    triggerFileDownload(
      csv,
      `radiology-staff-${selectedYear}-${String(selectedMonth).padStart(2, '0')}.csv`,
      'text/csv;charset=utf-8'
    );
    showToast('فایل اکسل (CSV) برنامه پرسنل دانلود شد.');
  };

  const handleExportDoctorsCsv = () => {
    const csv = buildDoctorsScheduleCsv(data, selectedYear, selectedMonth);
    triggerFileDownload(
      csv,
      `radiology-doctors-${selectedYear}-${String(selectedMonth).padStart(2, '0')}.csv`,
      'text/csv;charset=utf-8'
    );
    showToast('فایل اکسل (CSV) برنامه پزشکان دانلود شد.');
  };

  const handleExportJsonBackup = () => {
    const content = JSON.stringify(data, null, 2);
    triggerFileDownload(
      content,
      `radiology-backup-${selectedYear}-${String(selectedMonth).padStart(2, '0')}.json`,
      'application/json;charset=utf-8'
    );
    showToast('فایل پشتیبان آفلاین (JSON) با موفقیت ذخیره شد.');
  };

  const handleImportJsonBackup = (jsonText: string): {ok: boolean; message: string} => {
    try {
      const parsed = JSON.parse(jsonText);
      const valid = validateImportedData(parsed);
      if (!valid) {
        return {ok: false, message: 'ساختار فایل پشتیبان معتبر نیست.'};
      }
      setData(valid);
      return {ok: true, message: 'اطلاعات پشتیبان با موفقیت بازیابی و ذخیره شد.'};
    } catch {
      return {ok: false, message: 'خطا در خواندن فایل JSON. لطفاً فایل پشتیبان معتبر انتخاب کنید.'};
    }
  };

  const handleResetDefaults = () => {
    setData(createInitialAppData(initialDate.year, initialDate.month));
  };

  const openPrintFor = (type: PrintDocumentType) => {
    setPrintDocType(type);
    setActiveTab('print');
  };

  const navItems: Array<{id: ActiveTab; label: string; icon: React.ReactNode}> = [
    {id: 'staff', label: 'برنامه پرسنل', icon: <Users className="w-4 h-4 shrink-0" aria-hidden="true" />},
    {id: 'doctors', label: 'برنامه پزشکان', icon: <Stethoscope className="w-4 h-4 shrink-0" aria-hidden="true" />},
    {id: 'oncall', label: 'محاسبه آنکالی', icon: <Calculator className="w-4 h-4 shrink-0" aria-hidden="true" />},
    {id: 'print', label: 'چاپ و سربرگ رسمی', icon: <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />},
    {id: 'settings', label: 'تنظیمات و پشتیبان', icon: <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />},
  ];

  const activeNavTitle = navItems.find((item) => item.id === activeTab)?.label ?? 'برنامه پرسنل';
  const showMonthSwitcher = activeTab === 'staff' || activeTab === 'doctors' || activeTab === 'print';

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Right Sidebar (RTL Navigation Rail) */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 border-l border-slate-200 bg-white">
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
          {data.letterhead.logoDataUrl ? (
            <img
              src={data.letterhead.logoDataUrl}
              alt="لوگوی بخش"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-lg object-contain border border-slate-200 bg-white p-0.5 shrink-0"
            />
          ) : (
            <DefaultMedicalEmblem className="w-9 h-9 shrink-0" />
          )}
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 truncate">
              رادیولوژی و سونوگرافی
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              سامانه برنامه‌ریزی کشیک
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="ناوبری اصلی">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-teal-50 text-teal-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className={isActive ? 'text-teal-700' : 'text-slate-400'}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3">
          <PWAInstallButton />
          <p className="text-[11px] leading-5 text-slate-500">
            ذخیره‌سازی خودکار روی دستگاه فعال است و برنامه به صورت کامل آفلاین کار می‌کند.
          </p>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-64 max-w-[82vw] flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
              <span className="text-sm font-bold text-slate-900">رادیولوژی و سونوگرافی</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="بستن منو"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3" aria-label="منوی موبایل">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-teal-50 text-teal-900 font-semibold'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className={isActive ? 'text-teal-700' : 'text-slate-400'}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 p-4">
              <PWAInstallButton />
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract (3 clean zones) */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-2 sm:gap-4 border-b border-slate-200 bg-white/95 backdrop-blur-xs px-3 sm:px-4 lg:px-6 py-2.5 sm:py-3">
          {/* Zone 1: Menu Trigger (mobile) + Page Breadcrumb Title */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="باز کردن منوی ناوبری"
              className="lg:hidden rounded-lg border border-slate-200 p-1.5 sm:p-2 text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate whitespace-nowrap">
              {activeNavTitle}
            </h1>
          </div>

          {/* Zone 2: Jalali Month Navigator */}
          {showMonthSwitcher && (
            <div className="flex items-center gap-0.5 sm:gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 sm:p-1 shrink-0">
              <button
                type="button"
                onClick={() => handleStepMonth(-1)}
                aria-label="ماه قبل"
                className="rounded-md p-1 sm:p-1.5 text-slate-600 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
              <span className="min-w-[70px] sm:min-w-[92px] px-1 sm:px-2 text-center text-[11px] sm:text-xs font-bold text-slate-900 tabular-nums whitespace-nowrap">
                {formatJalaliMonthTitle(selectedYear, selectedMonth)}
              </span>
              <button
                type="button"
                onClick={() => handleStepMonth(1)}
                aria-label="ماه بعد"
                className="rounded-md p-1 sm:p-1.5 text-slate-600 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
          )}

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            {activeTab === 'print' ? (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 sm:gap-2 rounded-lg bg-teal-700 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                چاپ PDF
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  openPrintFor(
                    activeTab === 'doctors'
                      ? 'doctors'
                      : activeTab === 'oncall'
                        ? 'oncall'
                        : 'staff'
                  )
                }
                className="inline-flex items-center gap-1.5 sm:gap-2 rounded-lg bg-teal-700 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">پیش‌نمایش چاپ</span>
                <span className="sm:hidden">چاپ</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Workspace Viewport */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          {activeTab === 'staff' && (
            <StaffScheduleView
              year={selectedYear}
              month={selectedMonth}
              staff={data.staff}
              monthSchedule={currentStaffMonth}
              customHolidays={data.customHolidays}
              deShiftWeight={data.deShiftWeight}
              onSetShift={handleSetStaffShift}
              onToggleHoliday={handleToggleHoliday}
              onCopyPreviousMonth={handleCopyPrevStaffMonth}
              onClearMonth={handleClearStaffMonth}
              onExportCsv={handleExportStaffCsv}
              onOpenPrintPreview={() => openPrintFor('staff')}
            />
          )}

          {activeTab === 'doctors' && (
            <DoctorsScheduleView
              year={selectedYear}
              month={selectedMonth}
              doctors={data.doctors}
              doctorSchedules={data.doctorSchedules}
              customHolidays={data.customHolidays}
              onUpdateDoctorDay={handleUpdateDoctorDay}
              onToggleHoliday={handleToggleHoliday}
              onCopyPreviousMonth={handleCopyPrevDoctorMonth}
              onExportCsv={handleExportDoctorsCsv}
              onOpenPrintPreview={() => openPrintFor('doctors')}
              onOpenOnCallCalculator={() => setActiveTab('oncall')}
            />
          )}

          {activeTab === 'oncall' && (
            <OnCallReportView
              currentYear={selectedYear}
              currentMonth={selectedMonth}
              startDateKey={onCallStartDate}
              endDateKey={onCallEndDate}
              onChangeStartDate={setOnCallStartDate}
              onChangeEndDate={setOnCallEndDate}
              doctors={data.doctors}
              doctorSchedules={data.doctorSchedules}
              customHolidays={data.customHolidays}
              onOpenPrintReport={() => openPrintFor('oncall')}
            />
          )}

          {activeTab === 'print' && (
            <PrintPreviewView
              data={data}
              year={selectedYear}
              month={selectedMonth}
              monthSchedule={currentStaffMonth}
              onCallStartDate={onCallStartDate}
              onCallEndDate={onCallEndDate}
              docType={printDocType}
              onChangeDocType={setPrintDocType}
              onUpdateLetterhead={handleUpdateLetterhead}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              data={data}
              onAddStaff={handleAddStaff}
              onToggleStaffActive={handleToggleStaffActive}
              onRemoveStaff={handleRemoveStaff}
              onAddDoctor={handleAddDoctor}
              onToggleDoctorActive={handleToggleDoctorActive}
              onUpdateLetterhead={handleUpdateLetterhead}
              onUpdateSignatures={handleUpdateSignatures}
              onUpdateDeShiftWeight={(weight) =>
                setData((prev) => ({...prev, deShiftWeight: weight}))
              }
              onExportJsonBackup={handleExportJsonBackup}
              onImportJsonBackup={handleImportJsonBackup}
              onResetDefaults={handleResetDefaults}
            />
          )}
        </main>
      </div>

      {/* Transient Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="no-print fixed bottom-4 right-4 z-50 rounded-lg border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {toastMessage}
        </div>
      )}

      {/* Offline Connectivity Banner */}
      <OfflineBanner />
    </div>
  );
}
