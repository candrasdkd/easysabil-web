import { Share2, FileSpreadsheet } from 'lucide-react';
import type { AttendanceMode } from './attendanceUtils';

interface AttendanceActionButtonsProps {
    mode: AttendanceMode;
    onExportExcel: () => void;
    onOpenShare: () => void;
}

/** Tombol melayang Excel dan WhatsApp. */
export default function AttendanceActionButtons({ mode, onExportExcel, onOpenShare }: AttendanceActionButtonsProps) {
    return (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 sm:gap-3 animate-in slide-in-from-bottom-5">
            {/* Excel Floating Button */}
            <button
                type="button"
                onClick={onExportExcel}
                className="bg-white hover:bg-emerald-50 text-emerald-700 font-bold text-xs sm:text-sm px-4 py-3 rounded-full shadow-2xl border border-emerald-200 flex items-center gap-2 transition-all hover:scale-105 active:scale-95 group ring-4 ring-slate-900/5"
                title="Export File Excel"
            >
                <FileSpreadsheet size={18} className="text-emerald-600 group-hover:scale-110 transition-transform" />
                <span>Excel</span>
            </button>

            {/* WhatsApp Floating Button (hanya rekap yang dibagikan) */}
            {mode === 'rekap' && (
                <button
                    type="button"
                    onClick={onOpenShare}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm px-4.5 py-3 rounded-full shadow-2xl shadow-emerald-600/40 flex items-center gap-2 transition-all hover:scale-105 active:scale-95 group border border-emerald-500/30 ring-4 ring-emerald-500/20"
                    title="Bagikan Rekap ke WhatsApp"
                >
                    <Share2 size={18} className="group-hover:scale-110 transition-transform" />
                    <span>WhatsApp</span>
                </button>
            )}
        </div>
    );
}
