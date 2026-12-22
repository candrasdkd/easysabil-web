import { Loader2, AlertCircle } from 'lucide-react';
import AttendanceSearchInput from './AttendanceSearchInput';
import RekapLevelSummaries from './RekapLevelSummaries';
import RekapMemberCard from './RekapMemberCard';
import RekapMemberTable from './RekapMemberTable';
import RekapOverallSummary from './RekapOverallSummary';
import RekapSessionDates from './RekapSessionDates';
import type { LevelSummary, MemberRekapRow, OverallSummary } from './attendanceRekap';

interface AttendanceRekapViewProps {
    fetchedSessionCount: number;
    sessionDates: string[];
    selectedSessionDates: string[];
    onToggleSessionDate: (date: string) => void;
    onToggleAllSessions: () => void;
    overallSummary: OverallSummary;
    levelSummaries: LevelSummary[];
    searchQuery: string;
    onSearchChange: (query: string) => void;
    totalScheduledDays: number;
    isRekapLoading: boolean;
    rows: MemberRekapRow[];
}

/** Isi tab rekap: pilihan tanggal sesi, ringkasan, pencarian, dan rekap per anggota. */
export default function AttendanceRekapView({
    fetchedSessionCount,
    sessionDates,
    selectedSessionDates,
    onToggleSessionDate,
    onToggleAllSessions,
    overallSummary,
    levelSummaries,
    searchQuery,
    onSearchChange,
    totalScheduledDays,
    isRekapLoading,
    rows,
}: AttendanceRekapViewProps) {
    return (
        <>
            {/* SESSION DATES SELECTION BOX */}
            <RekapSessionDates
                fetchedSessionCount={fetchedSessionCount}
                sessionDates={sessionDates}
                selectedSessionDates={selectedSessionDates}
                onToggleSessionDate={onToggleSessionDate}
                onToggleAllSessions={onToggleAllSessions}
            />

            {/* RINGKASAN GABUNGAN (DONUT CHART) & PER LEVEL */}
            {selectedSessionDates.length > 0 && (
                <div className="space-y-6">
                    {/* GABUNGAN SEMUA JENJANG (PIE / DONUT CHART CARD) */}
                    <RekapOverallSummary overallSummary={overallSummary} />

                    {/* PER LEVEL BREAKDOWN CARDS GRID */}
                    {levelSummaries.length > 0 && (
                        <RekapLevelSummaries levelSummaries={levelSummaries} />
                    )}
                </div>
            )}

            {/* Search & Export Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                {/* SEARCH BAR REKAP */}
                <AttendanceSearchInput
                    className="relative flex-1"
                    placeholder="Cari rekap jamaah atau alias..."
                    searchQuery={searchQuery}
                    onSearchChange={onSearchChange}
                />

                <div className="flex items-center justify-between sm:justify-end gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 shadow-sm">
                        <span>Total Sesi:</span>
                        <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-lg">{totalScheduledDays} Sesi</span>
                    </div>
                </div>
            </div>

            {/* Rekap Table / List Container */}
            {isRekapLoading ? (
                <div className="bg-white rounded-2xl p-16 flex flex-col items-center justify-center text-slate-400 border border-slate-200 shadow-sm">
                    <Loader2 className="animate-spin mb-2" size={32} />
                    <p className="text-sm font-medium">Kalkulasi rekap presensi...</p>
                </div>
            ) : rows.length === 0 ? (
                <div className="bg-white rounded-2xl p-12 text-center text-slate-500 border border-slate-200 shadow-sm">
                    <AlertCircle size={40} className="mx-auto mb-3 text-slate-300" />
                    <p className="font-bold text-slate-700">Data rekap tidak ditemukan</p>
                    <p className="text-xs text-slate-400 mt-1">Coba ubah rentang tanggal, pencarian, atau kriteria filter kelompok.</p>
                </div>
            ) : (
                <>
                    {/* REKAP MOBILE CARDS (< md) */}
                    <div className="md:hidden space-y-3">
                        {rows.map((row, idx) => (
                            <RekapMemberCard key={row.memberId} row={row} index={idx} />
                        ))}
                    </div>

                    {/* REKAP DESKTOP TABLE (>= md) */}
                    <RekapMemberTable rows={rows} />
                </>
            )}
        </>
    );
}
