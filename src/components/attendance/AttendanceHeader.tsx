import { CalendarDays, FileText, Calendar as CalendarIcon } from 'lucide-react';
import type { AttendanceMode } from './attendanceUtils';

interface AttendanceHeaderProps {
    mode: AttendanceMode;
    onModeChange: (mode: AttendanceMode) => void;
}

export default function AttendanceHeader({ mode, onModeChange }: AttendanceHeaderProps) {
    return (
        <div className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
                        <CalendarDays className="text-blue-600" size={24} />
                        Presensi & Rekap Kehadiran
                    </h1>
                    <p className="text-slate-500 text-xs sm:text-sm">
                        Manajemen absensi sesi harian dan rekap pencapaian kehadiran jamaah.
                    </p>
                </div>

                {/* Mode Switcher */}
                <div className="flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200 self-start md:self-auto w-full sm:w-auto">
                    <button
                        onClick={() => onModeChange('input')}
                        className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 ${mode === 'input'
                                ? 'bg-blue-600 text-white shadow-md'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                    >
                        <CalendarIcon size={16} /> Input Sesi
                    </button>
                    <button
                        onClick={() => onModeChange('rekap')}
                        className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 ${mode === 'rekap'
                                ? 'bg-blue-600 text-white shadow-md'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                    >
                        <FileText size={16} /> Rekap Presensi
                    </button>
                </div>
            </div>
        </div>
    );
}
