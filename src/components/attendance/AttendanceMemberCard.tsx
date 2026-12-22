import { MessageSquare, Clock } from 'lucide-react';
import type { AttendanceStatus } from '../../repositories/attendanceRepository';
import type { Member } from '../../types/member';

interface AttendanceMemberCardProps {
    member: Member;
    index: number;
    status: AttendanceStatus | undefined;
    note: string;
    time: string | undefined;
    onToggleStatus: (memberId: string, targetStatus?: AttendanceStatus) => void;
    onNoteChange: (memberId: string, text: string) => void;
}

/** Kartu presensi satu anggota untuk tampilan mobile. */
export default function AttendanceMemberCard({
    member,
    index,
    status,
    note,
    time,
    onToggleStatus,
    onNoteChange,
}: AttendanceMemberCardProps) {
    const showNoteInput = status === 'I' || status === 'S';

    return (
        <div
            className={`bg-white rounded-2xl p-4 border transition-all space-y-3 ${status
                    ? status === 'H' ? 'border-emerald-300 bg-emerald-50/10 shadow-sm'
                        : status === 'I' ? 'border-amber-300 bg-amber-50/10 shadow-sm'
                            : status === 'S' ? 'border-blue-300 bg-blue-50/10 shadow-sm'
                                : 'border-rose-300 bg-rose-50/10 shadow-sm'
                    : 'border-slate-200 shadow-sm'
                }`}
        >
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-xl bg-slate-100 text-slate-500 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                        {member.order || index + 1}
                    </span>
                    <div className="min-w-0">
                        <h4 className="font-bold text-slate-900 text-base leading-snug truncate">{member.name}</h4>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            {member.alias && <span className="text-xs text-slate-400">Alias: {member.alias}</span>}
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                {member.level}
                            </span>
                        </div>
                    </div>
                </div>
                {time ? (
                    <div className="flex flex-col items-end flex-shrink-0">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200 shadow-xs">
                            <Clock size={12} className="text-blue-500" />
                            {time}
                        </span>
                    </div>
                ) : (
                    <span className="text-[11px] font-semibold text-slate-400 bg-slate-50 px-2 py-1 rounded-full border border-slate-100 flex-shrink-0">
                        Belum Absen
                    </span>
                )}
            </div>

            {/* Mobile Touch-Friendly Status Buttons */}
            <div className="grid grid-cols-4 gap-2 pt-1 border-t border-slate-100">
                <button
                    type="button"
                    onClick={() => onToggleStatus(member.uuid, 'H')}
                    className={`py-2.5 rounded-xl font-bold text-xs flex flex-col items-center justify-center transition-all ${status === 'H'
                            ? 'bg-emerald-600 text-white shadow-md shadow-emerald-200 ring-2 ring-emerald-600 scale-[1.02]'
                            : 'bg-slate-50 text-slate-700 border border-slate-200 active:bg-emerald-100'
                        }`}
                >
                    <span className="text-sm">H</span>
                    <span className="text-[10px] font-medium opacity-80">Hadir</span>
                </button>

                <button
                    type="button"
                    onClick={() => onToggleStatus(member.uuid, 'I')}
                    className={`py-2.5 rounded-xl font-bold text-xs flex flex-col items-center justify-center transition-all ${status === 'I'
                            ? 'bg-amber-500 text-white shadow-md shadow-amber-200 ring-2 ring-amber-500 scale-[1.02]'
                            : 'bg-slate-50 text-slate-700 border border-slate-200 active:bg-amber-100'
                        }`}
                >
                    <span className="text-sm">I</span>
                    <span className="text-[10px] font-medium opacity-80">Izin</span>
                </button>

                <button
                    type="button"
                    onClick={() => onToggleStatus(member.uuid, 'S')}
                    className={`py-2.5 rounded-xl font-bold text-xs flex flex-col items-center justify-center transition-all ${status === 'S'
                            ? 'bg-blue-500 text-white shadow-md shadow-blue-200 ring-2 ring-blue-500 scale-[1.02]'
                            : 'bg-slate-50 text-slate-700 border border-slate-200 active:bg-blue-100'
                        }`}
                >
                    <span className="text-sm">S</span>
                    <span className="text-[10px] font-medium opacity-80">Sakit</span>
                </button>

                <button
                    type="button"
                    onClick={() => onToggleStatus(member.uuid, 'A')}
                    className={`py-2.5 rounded-xl font-bold text-xs flex flex-col items-center justify-center transition-all ${status === 'A'
                            ? 'bg-rose-600 text-white shadow-md shadow-rose-200 ring-2 ring-rose-600 scale-[1.02]'
                            : 'bg-slate-50 text-slate-700 border border-slate-200 active:bg-rose-100'
                        }`}
                >
                    <span className="text-sm">A</span>
                    <span className="text-[10px] font-medium opacity-80">Alfa</span>
                </button>
            </div>

            {/* Catatan Input Box */}
            {showNoteInput && (
                <div className="pt-2 border-t border-slate-100 animate-in fade-in">
                    <label className="block text-[11px] font-bold text-amber-700 mb-1 flex items-center gap-1">
                        <MessageSquare size={12} />
                        {status === 'I' ? 'Alasan Izin' : 'Keterangan Sakit'}
                    </label>
                    <input
                        type="text"
                        placeholder={
                            status === 'I'
                                ? 'Contoh: Lembur kerja / Acara keluarga...'
                                : 'Contoh: Demam / Berobat...'
                        }
                        value={note}
                        onChange={(e) => onNoteChange(member.uuid, e.target.value)}
                        className="w-full px-3 py-2 bg-amber-50/50 border border-amber-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
                    />
                </div>
            )}
        </div>
    );
}
