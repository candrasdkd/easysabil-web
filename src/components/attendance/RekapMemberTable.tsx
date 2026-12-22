import type { MemberRekapRow } from './attendanceRekap';

interface RekapMemberTableProps {
    rows: MemberRekapRow[];
}

/** Tabel rekap per anggota untuk tampilan desktop. */
export default function RekapMemberTable({ rows }: RekapMemberTableProps) {
    return (
        <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 text-slate-500 text-xs uppercase font-bold border-b border-slate-200">
                        <tr>
                            <th className="p-4 w-12 text-center">No</th>
                            <th className="p-4">Nama Jamaah</th>
                            <th className="p-4">Kelompok</th>
                            <th className="p-4">Jenjang</th>
                            <th className="p-4 text-center text-emerald-600">Hadir</th>
                            <th className="p-4 text-center text-amber-600">Izin</th>
                            <th className="p-4 text-center text-blue-600">Sakit</th>
                            <th className="p-4 text-center text-rose-600">Alfa</th>
                            <th className="p-4 text-center">Total Sesi</th>
                            <th className="p-4 text-center">% Kehadiran</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                        {rows.map((row, idx) => (
                            <tr key={row.memberId} className="hover:bg-slate-50/80 transition-colors">
                                <td className="p-4 text-center font-bold text-slate-400 text-xs">{idx + 1}</td>
                                <td className="p-4 font-bold text-slate-800">
                                    {row.name}
                                    {row.alias && <span className="text-xs text-slate-400 block font-normal">Alias: {row.alias}</span>}
                                </td>
                                <td className="p-4 text-slate-600 font-medium">{row.kelompok}</td>
                                <td className="p-4">
                                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                        {row.level}
                                    </span>
                                </td>
                                <td className="p-4 text-center font-bold text-emerald-600">{row.H}</td>
                                <td className="p-4 text-center font-bold text-amber-600">{row.I}</td>
                                <td className="p-4 text-center font-bold text-blue-600">{row.S}</td>
                                <td className="p-4 text-center font-bold text-rose-600">{row.A}</td>
                                <td className="p-4 text-center font-semibold text-slate-600">{row.totalScheduled}</td>
                                <td className="p-4 text-center">
                                    <span className={`px-3 py-1 rounded-full text-xs font-bold border inline-block ${row.percentage >= 80
                                            ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                                            : row.percentage >= 50
                                                ? 'bg-amber-100 text-amber-700 border-amber-200'
                                                : 'bg-rose-100 text-rose-700 border-rose-200'
                                        }`}>
                                        {row.percentage}%
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
