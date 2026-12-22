import type { Dispatch, SetStateAction } from 'react';
import { Clock, ArrowUpDown } from 'lucide-react';
import type { AttendanceStatus } from '../../repositories/attendanceRepository';
import type { Member } from '../../types/member';
import type { SortMode } from './attendanceUtils';

interface AttendanceMemberRowProps {
    member: Member;
    index: number;
    status: AttendanceStatus | undefined;
    note: string;
    time: string | undefined;
    onToggleStatus: (memberId: string, targetStatus?: AttendanceStatus) => void;
    onNoteChange: (memberId: string, text: string) => void;
}

function AttendanceMemberRow({
    member,
    index,
    status,
    note,
    time,
    onToggleStatus,
    onNoteChange,
}: AttendanceMemberRowProps) {
    const showNoteInput = status === 'I' || status === 'S';

    return (
        <tr className="hover:bg-slate-50/80 transition-colors">
            <td className="p-4 text-center font-bold text-slate-400 text-xs">
                {member.order || index + 1}
            </td>
            <td className="p-4">
                <div className="font-bold text-slate-800">{member.name}</div>
                {member.alias && <div className="text-xs text-slate-400">Alias: {member.alias}</div>}
            </td>
            <td className="p-4">
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                    {member.level}
                </span>
            </td>
            <td className="p-4 text-slate-600 font-medium">
                {member.kelompok}
            </td>
            <td className="p-4">
                <div className="flex items-center justify-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => onToggleStatus(member.uuid, 'H')}
                        className={`w-9 h-9 rounded-xl font-bold text-xs transition-all flex items-center justify-center ${status === 'H'
                                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-200 scale-105'
                                : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
                            }`}
                        title="Hadir"
                    >
                        H
                    </button>
                    <button
                        type="button"
                        onClick={() => onToggleStatus(member.uuid, 'I')}
                        className={`w-9 h-9 rounded-xl font-bold text-xs transition-all flex items-center justify-center ${status === 'I'
                                ? 'bg-amber-500 text-white shadow-md shadow-amber-200 scale-105'
                                : 'bg-slate-100 text-slate-600 hover:bg-amber-50 hover:text-amber-700'
                            }`}
                        title="Izin"
                    >
                        I
                    </button>
                    <button
                        type="button"
                        onClick={() => onToggleStatus(member.uuid, 'S')}
                        className={`w-9 h-9 rounded-xl font-bold text-xs transition-all flex items-center justify-center ${status === 'S'
                                ? 'bg-blue-500 text-white shadow-md shadow-blue-200 scale-105'
                                : 'bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-700'
                            }`}
                        title="Sakit"
                    >
                        S
                    </button>
                    <button
                        type="button"
                        onClick={() => onToggleStatus(member.uuid, 'A')}
                        className={`w-9 h-9 rounded-xl font-bold text-xs transition-all flex items-center justify-center ${status === 'A'
                                ? 'bg-rose-600 text-white shadow-md shadow-rose-200 scale-105'
                                : 'bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-700'
                            }`}
                        title="Alfa"
                    >
                        A
                    </button>
                </div>
            </td>
            <td className="p-4 text-center">
                {time ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 text-slate-700 text-xs font-mono font-bold border border-slate-200">
                        <Clock size={12} className="text-slate-400" />
                        {time}
                    </span>
                ) : (
                    <span className="text-xs text-slate-300 italic">-</span>
                )}
            </td>
            <td className="p-4">
                {showNoteInput ? (
                    <input
                        type="text"
                        placeholder={
                            status === 'I'
                                ? 'Contoh: Lembur kerja...'
                                : 'Contoh: Demam...'
                        }
                        value={note}
                        onChange={(e) => onNoteChange(member.uuid, e.target.value)}
                        className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                    />
                ) : (
                    <span className="text-xs text-slate-300 italic">-</span>
                )}
            </td>
        </tr>
    );
}

interface AttendanceMemberTableProps {
    members: Member[];
    recordsMap: Record<string, AttendanceStatus>;
    notesMap: Record<string, string>;
    timesMap: Record<string, string>;
    sortBy: SortMode;
    onSortChange: Dispatch<SetStateAction<SortMode>>;
    onToggleStatus: (memberId: string, targetStatus?: AttendanceStatus) => void;
    onNoteChange: (memberId: string, text: string) => void;
}

/** Tabel presensi untuk tampilan desktop. */
export default function AttendanceMemberTable({
    members,
    recordsMap,
    notesMap,
    timesMap,
    sortBy,
    onSortChange,
    onToggleStatus,
    onNoteChange,
}: AttendanceMemberTableProps) {
    return (
        <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 text-slate-500 text-xs uppercase font-bold border-b border-slate-200">
                        <tr>
                            <th className="p-4 w-12 text-center cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => onSortChange('order')}>No</th>
                            <th className="p-4 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => onSortChange('name')}>Nama Jamaah</th>
                            <th className="p-4">Jenjang</th>
                            <th className="p-4">Kelompok</th>
                            <th className="p-4 text-center w-48">Status Presensi</th>
                            <th
                                className="p-4 text-center w-32 cursor-pointer hover:bg-slate-100 transition-colors select-none"
                                onClick={() => onSortChange(prev => prev === 'time_desc' ? 'time_asc' : 'time_desc')}
                                title="Klik untuk mengurutkan berdasarkan waktu absen"
                            >
                                <div className="flex items-center justify-center gap-1.5">
                                    <span>Waktu</span>
                                    <ArrowUpDown size={14} className={sortBy.startsWith('time') ? 'text-blue-600 font-bold' : 'text-slate-400'} />
                                </div>
                            </th>
                            <th className="p-4 w-64">Catatan / Alasan</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                        {members.map((m, idx) => (
                            <AttendanceMemberRow
                                key={m.uuid}
                                member={m}
                                index={idx}
                                status={recordsMap[m.uuid]}
                                note={notesMap[m.uuid] || ''}
                                time={timesMap[m.uuid]}
                                onToggleStatus={onToggleStatus}
                                onNoteChange={onNoteChange}
                            />
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
