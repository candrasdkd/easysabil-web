import type { LevelSummary } from './attendanceRekap';

interface RekapLevelSummariesProps {
    levelSummaries: LevelSummary[];
}

/** Kartu persentase kehadiran per jenjang / level. */
export default function RekapLevelSummaries({ levelSummaries }: RekapLevelSummariesProps) {
    return (
        <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Persentase Kehadiran Per Jenjang / Level</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {levelSummaries.map(lvl => (
                    <div key={lvl.level} className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h5 className="font-bold text-slate-900 text-base sm:text-lg">{lvl.level}</h5>
                                <p className="text-xs text-slate-400">{lvl.totalMembers} Jamaah • {lvl.totalExpected} Presensi</p>
                            </div>
                            {/* Mini Conic Gradient Donut */}
                            <div
                                className="w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center shadow-sm flex-shrink-0"
                                style={{
                                    background: `conic-gradient(
                                        #10b981 0% ${lvl.pctHadir}%,
                                        #f59e0b ${lvl.pctHadir}% ${lvl.pctHadir + lvl.pctIzinSakit}%,
                                        #f43f5e ${lvl.pctHadir + lvl.pctIzinSakit}% 100%
                                    )`
                                }}
                            >
                                <div className="w-7 h-7 sm:w-8 sm:h-8 bg-white rounded-full flex items-center justify-center text-[10px] font-black text-slate-800">
                                    {lvl.pctHadir}%
                                </div>
                            </div>
                        </div>

                        {/* 3 Segment Multi Bar */}
                        <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden flex">
                            <div className="bg-emerald-500 h-full transition-all" style={{ width: `${lvl.pctHadir}%` }} title={`Hadir: ${lvl.pctHadir}%`} />
                            <div className="bg-amber-500 h-full transition-all" style={{ width: `${lvl.pctIzinSakit}%` }} title={`Izin & Sakit: ${lvl.pctIzinSakit}%`} />
                            <div className="bg-rose-500 h-full transition-all" style={{ width: `${lvl.pctAlfa}%` }} title={`Alfa: ${lvl.pctAlfa}%`} />
                        </div>

                        {/* 3 Category Stat Cards */}
                        <div className="grid grid-cols-3 gap-2 text-center text-xs">
                            <div className="bg-emerald-50 rounded-xl p-2 border border-emerald-100">
                                <span className="text-[10px] text-emerald-600 font-bold block uppercase">Hadir</span>
                                <span className="text-sm font-black text-emerald-700">{lvl.pctHadir}%</span>
                                <span className="text-[10px] text-emerald-600 block">{lvl.H} presensi</span>
                            </div>
                            <div className="bg-amber-50 rounded-xl p-2 border border-amber-100">
                                <span className="text-[10px] text-amber-600 font-bold block uppercase">Izin & Sakit</span>
                                <span className="text-sm font-black text-amber-700">{lvl.pctIzinSakit}%</span>
                                <span className="text-[10px] text-amber-600 block">{lvl.IS} presensi</span>
                            </div>
                            <div className="bg-rose-50 rounded-xl p-2 border border-rose-100">
                                <span className="text-[10px] text-rose-600 font-bold block uppercase">Alfa</span>
                                <span className="text-sm font-black text-rose-700">{lvl.pctAlfa}%</span>
                                <span className="text-[10px] text-rose-600 block">{lvl.A} presensi</span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
