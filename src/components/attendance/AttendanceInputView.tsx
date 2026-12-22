import type { Dispatch, SetStateAction } from 'react';
import { Loader2, Users, Check, ArrowUpDown } from 'lucide-react';
import type { AttendanceStatus } from '../../repositories/attendanceRepository';
import type { Member } from '../../types/member';
import AttendanceMemberCard from './AttendanceMemberCard';
import AttendanceMemberTable from './AttendanceMemberTable';
import AttendanceSearchInput from './AttendanceSearchInput';
import type { SaveStatus, SortMode } from './attendanceUtils';

interface AttendanceInputViewProps {
    searchQuery: string;
    onSearchChange: (query: string) => void;
    sortBy: SortMode;
    onSortChange: Dispatch<SetStateAction<SortMode>>;
    saveStatus: SaveStatus;
    sessionDocExists: boolean;
    isSessionLoading: boolean;
    members: Member[];
    recordsMap: Record<string, AttendanceStatus>;
    notesMap: Record<string, string>;
    timesMap: Record<string, string>;
    onToggleStatus: (memberId: string, targetStatus?: AttendanceStatus) => void;
    onNoteChange: (memberId: string, text: string) => void;
}

/** Isi tab input: pencarian, urutan, status simpan, dan daftar presensi anggota. */
export default function AttendanceInputView({
    searchQuery,
    onSearchChange,
    sortBy,
    onSortChange,
    saveStatus,
    sessionDocExists,
    isSessionLoading,
    members,
    recordsMap,
    notesMap,
    timesMap,
    onToggleStatus,
    onNoteChange,
}: AttendanceInputViewProps) {
    return (
        <>
            {/* Search & Counter & Sort Bar */}
            <div className="space-y-3">
                {/* SEARCH BAR */}
                <AttendanceSearchInput
                    className="relative w-full"
                    placeholder="Cari nama jamaah atau alias..."
                    searchQuery={searchQuery}
                    onSearchChange={onSearchChange}
                />

                {/* SORT DROPDOWN + SAVE STATUS INDICATOR */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-sm text-xs font-semibold text-slate-700">
                        <ArrowUpDown size={14} className="text-slate-400 flex-shrink-0" />
                        <span className="text-slate-400 hidden sm:inline">Urutkan:</span>
                        <select
                            value={sortBy}
                            onChange={(e) => onSortChange(e.target.value as SortMode)}
                            className="bg-transparent font-bold outline-none cursor-pointer text-slate-800 text-xs"
                        >
                            <option value="order">Urutan No</option>
                            <option value="time_desc">Waktu Terakhir</option>
                            <option value="time_asc">Waktu Terawal</option>
                            <option value="name">Nama (A-Z)</option>
                        </select>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-500 bg-white px-3.5 py-2 rounded-xl border border-slate-200 shadow-sm">
                        <span className={`w-2.5 h-2.5 rounded-full ${saveStatus === 'saving'
                                ? 'bg-blue-500 animate-pulse'
                                : saveStatus === 'saved'
                                    ? 'bg-emerald-500'
                                    : saveStatus === 'error'
                                        ? 'bg-rose-500'
                                        : 'bg-emerald-500'
                            }`} />
                        <span className="font-semibold text-slate-700">
                            {saveStatus === 'saving' ? (
                                <span className="text-blue-600 font-bold flex items-center gap-1">
                                    <Loader2 size={12} className="animate-spin inline" /> Menyimpan...
                                </span>
                            ) : saveStatus === 'saved' ? (
                                <span className="text-emerald-700 font-bold flex items-center gap-1">
                                    <Check size={14} className="inline text-emerald-600" /> Tersimpan
                                </span>
                            ) : saveStatus === 'error' ? (
                                <span className="text-rose-600 font-bold">Gagal</span>
                            ) : (
                                <span>{sessionDocExists ? 'Tersimpan' : 'Sesi Baru'}</span>
                            )}
                        </span>
                        <span className="text-slate-300">|</span>
                        <span className="font-bold text-slate-800">{members.length} Jamaah</span>
                    </div>
                </div>
            </div>

            {/* Presensi List / Table Container */}
            {isSessionLoading ? (
                <div className="bg-white rounded-2xl p-16 flex flex-col items-center justify-center text-slate-400 border border-slate-200 shadow-sm">
                    <Loader2 className="animate-spin mb-2" size={32} />
                    <p className="text-sm font-medium">Memuat data absensi sesi...</p>
                </div>
            ) : members.length === 0 ? (
                <div className="bg-white rounded-2xl p-12 text-center text-slate-500 border border-slate-200 shadow-sm">
                    <Users size={40} className="mx-auto mb-3 text-slate-300" />
                    <p className="font-bold text-slate-700">Tidak ada data anggota</p>
                    <p className="text-xs text-slate-400 mt-1">Coba ubah kata kunci pencarian atau kriteria filter.</p>
                </div>
            ) : (
                <>
                    {/* MOBILE LIST VIEW (< md) */}
                    <div className="md:hidden space-y-3">
                        {members.map((m, idx) => (
                            <AttendanceMemberCard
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
                    </div>

                    {/* DESKTOP TABLE VIEW (>= md) */}
                    <AttendanceMemberTable
                        members={members}
                        recordsMap={recordsMap}
                        notesMap={notesMap}
                        timesMap={timesMap}
                        sortBy={sortBy}
                        onSortChange={onSortChange}
                        onToggleStatus={onToggleStatus}
                        onNoteChange={onNoteChange}
                    />
                </>
            )}
        </>
    );
}
