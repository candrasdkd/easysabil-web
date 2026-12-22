import type { MemberRekapRow } from './attendanceRekap';

interface RekapMemberCardProps {
    row: MemberRekapRow;
    index: number;
}

/** Kartu rekap satu anggota untuk tampilan mobile. */
export default function RekapMemberCard({ row, index }: RekapMemberCardProps) {
    return (
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-500 text-xs font-bold flex items-center justify-center flex-shrink-0">
                        {index + 1}
                    </span>
                    <div className="min-w-0">
                        <h4 className="font-bold text-slate-900 text-base leading-snug truncate">{row.name}</h4>
                        {row.alias && <p className="text-xs text-slate-400 truncate">Alias: {row.alias}</p>}
                    </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-bold border flex-shrink-0 ${row.percentage >= 80
                        ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                        : row.percentage >= 50
                            ? 'bg-amber-100 text-amber-700 border-amber-200'
                            : 'bg-rose-100 text-rose-700 border-rose-200'
                    }`}>
                    {row.percentage}%
                </span>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
                <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold">{row.kelompok}</span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold">{row.level}</span>
                </div>
                <span className="text-xs text-slate-400 font-medium">Total: {row.totalScheduled} Sesi</span>
            </div>

            {/* Mini Multi Progress Bar per Member */}
            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden flex">
                <div className="bg-emerald-500 h-full" style={{ width: `${row.totalScheduled > 0 ? (row.H / row.totalScheduled) * 100 : 0}%` }} />
                <div className="bg-amber-500 h-full" style={{ width: `${row.totalScheduled > 0 ? ((row.I + row.S) / row.totalScheduled) * 100 : 0}%` }} />
                <div className="bg-rose-500 h-full" style={{ width: `${row.totalScheduled > 0 ? (row.A / row.totalScheduled) * 100 : 0}%` }} />
            </div>

            <div className="grid grid-cols-4 gap-2 pt-1 text-center">
                <div className="bg-emerald-50 rounded-xl p-2 border border-emerald-100">
                    <span className="text-[10px] text-emerald-600 font-bold block uppercase">Hadir</span>
                    <span className="text-base font-black text-emerald-700">{row.H}</span>
                </div>
                <div className="bg-amber-50 rounded-xl p-2 border border-amber-100">
                    <span className="text-[10px] text-amber-600 font-bold block uppercase">Izin</span>
                    <span className="text-base font-black text-amber-700">{row.I}</span>
                </div>
                <div className="bg-blue-50 rounded-xl p-2 border border-blue-100">
                    <span className="text-[10px] text-blue-600 font-bold block uppercase">Sakit</span>
                    <span className="text-base font-black text-blue-700">{row.S}</span>
                </div>
                <div className="bg-rose-50 rounded-xl p-2 border border-rose-100">
                    <span className="text-[10px] text-rose-600 font-bold block uppercase">Alfa</span>
                    <span className="text-base font-black text-rose-700">{row.A}</span>
                </div>
            </div>
        </div>
    );
}
