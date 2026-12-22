import type { OverallSummary } from './attendanceRekap';

interface RekapOverallSummaryProps {
    overallSummary: OverallSummary;
}

/** Kartu ringkasan kehadiran gabungan semua jenjang (donut + 3 kategori). */
export default function RekapOverallSummary({ overallSummary }: RekapOverallSummaryProps) {
    return (
        <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 text-white rounded-2xl p-4 sm:p-6 shadow-xl space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                {/* Left Header Info */}
                <div className="space-y-1 text-center sm:text-left">
                    <span className="text-xs font-bold tracking-wider text-blue-400 uppercase block">Ringkasan Kehadiran Gabungan</span>
                    <h3 className="text-xl sm:text-2xl font-black text-white">Semua Jenjang / Level</h3>
                    <p className="text-xs text-slate-300">
                        Total {overallSummary.totalMembers} Jamaah • {overallSummary.totalSessions} Sesi Pengajian ({overallSummary.totalExpected} Presensi Diharapkan)
                    </p>
                </div>

                {/* Center: Interactive Conic Gradient Donut Chart */}
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6 bg-white/5 p-4 rounded-2xl border border-white/10 backdrop-blur-sm w-full lg:w-auto">
                    <div
                        className="w-32 h-32 sm:w-36 sm:h-36 rounded-full flex items-center justify-center shadow-lg relative flex-shrink-0"
                        style={{
                            background: `conic-gradient(
                                #10b981 0% ${overallSummary.pctHadir}%,
                                #f59e0b ${overallSummary.pctHadir}% ${overallSummary.pctHadir + overallSummary.pctIzinSakit}%,
                                #f43f5e ${overallSummary.pctHadir + overallSummary.pctIzinSakit}% 100%
                            )`
                        }}
                    >
                        <div className="w-20 h-20 sm:w-24 sm:h-24 bg-slate-900 rounded-full flex flex-col items-center justify-center text-white shadow-inner">
                            <span className="text-xl sm:text-2xl font-black text-emerald-400">{overallSummary.pctHadir}%</span>
                            <span className="text-[9px] sm:text-[10px] text-slate-400 font-bold uppercase tracking-wider">Hadir</span>
                        </div>
                    </div>

                    {/* Donut Legend */}
                    <div className="space-y-2 text-xs w-full sm:w-auto">
                        <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full bg-emerald-500 flex-shrink-0" />
                            <div>
                                <span className="font-bold text-white block">{overallSummary.pctHadir}% Hadir</span>
                                <span className="text-[10px] text-slate-400">{overallSummary.H} presensi</span>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full bg-amber-500 flex-shrink-0" />
                            <div>
                                <span className="font-bold text-white block">{overallSummary.pctIzinSakit}% Izin & Sakit</span>
                                <span className="text-[10px] text-slate-400">{overallSummary.IS} presensi (I: {overallSummary.I}, S: {overallSummary.S})</span>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full bg-rose-500 flex-shrink-0" />
                            <div>
                                <span className="font-bold text-white block">{overallSummary.pctAlfa}% Alfa</span>
                                <span className="text-[10px] text-slate-400">{overallSummary.A} presensi</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* 3 Category Main Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-3.5 sm:p-4 flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-bold text-emerald-400 block uppercase">Hadir</span>
                        <span className="text-2xl font-black text-white">{overallSummary.pctHadir}%</span>
                        <span className="text-xs text-slate-300 block mt-0.5">{overallSummary.H} / {overallSummary.totalExpected} presensi</span>
                    </div>
                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-black text-base sm:text-lg">
                        H
                    </div>
                </div>

                <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3.5 sm:p-4 flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-bold text-amber-400 block uppercase">Izin & Sakit</span>
                        <span className="text-2xl font-black text-white">{overallSummary.pctIzinSakit}%</span>
                        <span className="text-xs text-slate-300 block mt-0.5">{overallSummary.IS} presensi (I: {overallSummary.I}, S: {overallSummary.S})</span>
                    </div>
                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-black text-base sm:text-lg">
                        I+S
                    </div>
                </div>

                <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-bold text-rose-400 block uppercase">Alfa</span>
                        <span className="text-2xl font-black text-white">{overallSummary.pctAlfa}%</span>
                        <span className="text-xs text-slate-300 block mt-0.5">{overallSummary.A} / {overallSummary.totalExpected} presensi</span>
                    </div>
                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center font-black text-base sm:text-lg">
                        A
                    </div>
                </div>
            </div>
        </div>
    );
}
