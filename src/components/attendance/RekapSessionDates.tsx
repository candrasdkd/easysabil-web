import dayjs from 'dayjs';
import { CalendarDays, Check } from 'lucide-react';

interface RekapSessionDatesProps {
    fetchedSessionCount: number;
    sessionDates: string[];
    selectedSessionDates: string[];
    onToggleSessionDate: (date: string) => void;
    onToggleAllSessions: () => void;
}

/** Pilihan tanggal sesi yang ikut dihitung di rekap. */
export default function RekapSessionDates({
    fetchedSessionCount,
    sessionDates,
    selectedSessionDates,
    onToggleSessionDate,
    onToggleAllSessions,
}: RekapSessionDatesProps) {
    return (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                    <CalendarDays size={18} className="text-blue-600" />
                    Tanggal Sesi Pengajian ({selectedSessionDates.length} / {sessionDates.length} Terpilih)
                </h3>
                {fetchedSessionCount > 0 && (
                    <button
                        type="button"
                        onClick={onToggleAllSessions}
                        className="text-xs font-bold text-blue-600 hover:text-blue-700"
                    >
                        {selectedSessionDates.length === sessionDates.length ? 'Batal Semua' : 'Pilih Semua'}
                    </button>
                )}
            </div>

            {fetchedSessionCount === 0 ? (
                <p className="text-xs text-slate-400 italic">
                    Tidak ditemukan sesi absensi pada rentang tanggal ini. Silakan ubah rentang tanggal atau kriteria filter.
                </p>
            ) : (
                <div className="flex flex-wrap gap-2 pt-1">
                    {sessionDates.map(date => {
                        const isSelected = selectedSessionDates.includes(date);
                        return (
                            <button
                                key={date}
                                type="button"
                                onClick={() => onToggleSessionDate(date)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${isSelected
                                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-200'
                                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                    }`}
                            >
                                <Check size={14} className={isSelected ? 'opacity-100' : 'opacity-0'} />
                                {dayjs(date).format('dddd, DD MMM YYYY')}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
