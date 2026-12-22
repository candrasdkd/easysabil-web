import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import toast from 'react-hot-toast';
import { saveAs } from 'file-saver';
import { useRoleMembersStore } from '../../store/membersStore';
import { useAuth } from '../../contexts/auth';
import { getKelompokSlug } from '../../constants/kelompok';
import { MUDA_MUDI_LEVELS } from '../../constants/member';
import { isKelompokScoped, isMudaMudiPengurus } from '../../lib/roles';
import {
    getAttendanceSessionsInRange,
    type AttendanceSession,
} from '../../repositories/attendanceRepository';
import AttendanceActionButtons from './AttendanceActionButtons';
import AttendanceControlBar from './AttendanceControlBar';
import { RekapDateRangeFields, SessionDateField } from './AttendanceDateFields';
import AttendanceFilterPanel from './AttendanceFilterPanel';
import AttendanceHeader from './AttendanceHeader';
import AttendanceInputView from './AttendanceInputView';
import AttendanceRekapView from './AttendanceRekapView';
import ShareRekapModal from './ShareRekapModal';
import { buildRekapShareMessage, buildRekapWorkbook, buildSessionWorkbook } from './attendanceExport';
import {
    EMPTY_OVERALL_SUMMARY,
    calculateRekap,
    filterRekapRows,
    type LevelSummary,
    type MemberRekapRow,
    type OverallSummary,
} from './attendanceRekap';
import {
    ATTENDANCE_LEVEL_OPTIONS,
    filterInputMembers,
    type AttendanceMode,
    type SortMode,
} from './attendanceUtils';
import { useAttendanceSession } from './useAttendanceSession';

dayjs.locale('id');

export default function AttendanceLog() {
    const { profile } = useAuth();
    const { members, fetchByRole } = useRoleMembersStore();

    // Mode tab: 'input' | 'rekap'
    const [mode, setMode] = useState<AttendanceMode>('input');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [showFilters, setShowFilters] = useState<boolean>(false);

    // --- STATE INPUT HARIAN ---
    const [inputDate, setInputDate] = useState<string>(dayjs().format('YYYY-MM-DD'));
    const [selectedKelompok, setSelectedKelompok] = useState<string>('');
    const [selectedGender, setSelectedGender] = useState<string>('SEMUA');
    const [selectedLevel, setSelectedLevel] = useState<string>('SEMUA');
    const [availableKelompoks, setAvailableKelompoks] = useState<string[]>([]);
    const [sortBy, setSortBy] = useState<SortMode>('order');

    const rekapRequestRef = useRef(0);

    // --- STATE REKAP SESSIONS & SUMMARIES ---
    const [rekapStartDate, setRekapStartDate] = useState<string>(dayjs().startOf('month').format('YYYY-MM-DD'));
    const [rekapEndDate, setRekapEndDate] = useState<string>(dayjs().endOf('month').format('YYYY-MM-DD'));
    const [rekapKelompok, setRekapKelompok] = useState<string>('SEMUA');
    const [rekapGender, setRekapGender] = useState<string>('SEMUA');
    const [rekapLevel, setRekapLevel] = useState<string>('SEMUA');
    const [isRekapLoading, setIsRekapLoading] = useState<boolean>(false);

    const [fetchedSessions, setFetchedSessions] = useState<AttendanceSession[]>([]);
    const [selectedSessionDates, setSelectedSessionDates] = useState<string[]>([]);

    const [overallSummary, setOverallSummary] = useState<OverallSummary>(EMPTY_OVERALL_SUMMARY);
    const [levelSummaries, setLevelSummaries] = useState<LevelSummary[]>([]);
    const [rekapData, setRekapData] = useState<MemberRekapRow[]>([]);
    const [totalScheduledDays, setTotalScheduledDays] = useState<number>(0);

    // Modal Share WA
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);

    // Initial Fetch Members based on logged in user role
    useEffect(() => {
        if (profile) {
            fetchByRole(profile);
        }
    }, [profile, fetchByRole]);

    // Available Level Options for current user status
    const availableLevelOptions = useMemo(() => {
        if (isMudaMudiPengurus(profile)) {
            return [...MUDA_MUDI_LEVELS];
        }
        return [...ATTENDANCE_LEVEL_OPTIONS];
    }, [profile]);

    // Active Filter Count calculation
    const activeFilterCount = useMemo(() => {
        let count = 0;
        if (mode === 'input') {
            if (selectedGender !== 'SEMUA') count++;
            if (selectedLevel !== 'SEMUA') count++;
            if (selectedKelompok && !isKelompokScoped(profile)) count++;
        } else {
            if (rekapGender !== 'SEMUA') count++;
            if (rekapLevel !== 'SEMUA') count++;
            if (rekapKelompok !== 'SEMUA' && !isKelompokScoped(profile)) count++;
        }
        return count;
    }, [mode, selectedGender, selectedLevel, selectedKelompok, rekapGender, rekapLevel, rekapKelompok, profile]);

    // Populate Available Kelompoks from members data
    useEffect(() => {
        if (members && members.length > 0) {
            const list = Array.from(new Set(members.map(m => m.kelompok).filter(Boolean))).sort();
            setAvailableKelompoks(list);

            if (profile) {
                if (isKelompokScoped(profile) && profile.kelompok) {
                    setSelectedKelompok(profile.kelompok);
                    setRekapKelompok(profile.kelompok);
                } else if (!selectedKelompok && list.length > 0) {
                    setSelectedKelompok(list[0]);
                }
            }
        }
    }, [members, profile, selectedKelompok]);

    // --- 1. DAILY SESSION (INPUT MODE): fetch, realtime auto save, notes ---
    const {
        recordsMap,
        notesMap,
        timesMap,
        isSessionLoading,
        saveStatus,
        sessionDocExists,
        handleToggleMemberStatus,
        handleNoteChange,
    } = useAttendanceSession({ profile, mode, inputDate, selectedKelompok });

    // Filter members for Input Tab
    const filteredInputMembers = useMemo(
        () => filterInputMembers(members, {
            searchQuery,
            profile,
            selectedKelompok,
            selectedGender,
            selectedLevel,
            sortBy,
            timesMap,
        }),
        [members, selectedKelompok, selectedGender, selectedLevel, profile, searchQuery, sortBy, timesMap],
    );

    // --- 2. REKAP ABSENSI AGGREGATOR ---
    const fetchRekapData = useCallback(async () => {
        if (!rekapStartDate || !rekapEndDate) return;
        if (dayjs(rekapEndDate).isBefore(dayjs(rekapStartDate))) {
            toast.error("Tanggal akhir harus setelah tanggal mulai");
            return;
        }

        const requestId = ++rekapRequestRef.current;
        setIsRekapLoading(true);

        try {
            const sessionDocs = await getAttendanceSessionsInRange(
                rekapStartDate,
                rekapEndDate,
                rekapKelompok === 'SEMUA' ? null : rekapKelompok,
            );
            // Abaikan respons lama bila filter sudah berganti.
            if (requestId !== rekapRequestRef.current) return;

            setFetchedSessions(sessionDocs);
            setSelectedSessionDates(Array.from(new Set(sessionDocs.map(s => s.date))));
        } catch (err) {
            if (requestId !== rekapRequestRef.current) return;
            console.error("Error fetching sessions for rekap:", err);
            toast.error("Gagal memuat data sesi pengajian");
        } finally {
            if (requestId === rekapRequestRef.current) setIsRekapLoading(false);
        }
    }, [rekapStartDate, rekapEndDate, rekapKelompok]);

    useEffect(() => {
        if (mode === 'rekap') {
            fetchRekapData();
        }
    }, [fetchRekapData, mode]);

    // Satu tanggal bisa punya beberapa sesi (beda kelompok) saat filter "SEMUA".
    const sessionDates = useMemo(
        () => Array.from(new Set(fetchedSessions.map(s => s.date))),
        [fetchedSessions],
    );

    // Recalculate Rekap Summaries (3 Categories: Hadir, Izin&Sakit, Alfa)
    useEffect(() => {
        if (mode !== 'rekap') return;

        const activeSessions = fetchedSessions.filter(s => selectedSessionDates.includes(s.date));
        const totalSessionsCount = activeSessions.length;
        setTotalScheduledDays(totalSessionsCount);

        const rekap = calculateRekap(activeSessions, members, { profile, rekapKelompok, rekapGender, rekapLevel });
        setOverallSummary(rekap.overallSummary);
        setLevelSummaries(rekap.levelSummaries);
        setRekapData(rekap.rows);
    }, [mode, selectedSessionDates, fetchedSessions, members, rekapKelompok, rekapGender, rekapLevel, profile]);

    // Session Date Toggle
    const toggleSessionDate = (date: string) => {
        setSelectedSessionDates(prev =>
            prev.includes(date) ? prev.filter(d => d !== date) : [...prev, date]
        );
    };

    const handleToggleAllSessions = () => {
        if (selectedSessionDates.length === sessionDates.length) {
            setSelectedSessionDates([]);
        } else {
            setSelectedSessionDates(sessionDates);
        }
    };

    // Filter Rekap Data by Search Query
    const filteredRekapData = useMemo(
        () => filterRekapRows(rekapData, searchQuery),
        [rekapData, searchQuery],
    );
    // --- EXPORT FUNCTIONALITIES ---
    const handleExportExcel = async () => {
        try {
            const XLSX = await import('xlsx');
            if (mode === 'input') {
                const wb = buildSessionWorkbook(XLSX, {
                    selectedKelompok,
                    inputDate,
                    members: filteredInputMembers,
                    recordsMap,
                    timesMap,
                    notesMap,
                });
                saveAs(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })]), `Absensi_Sesi_${getKelompokSlug(selectedKelompok)}_${inputDate}.xlsx`);
                toast.success("File Excel Absensi Sesi berhasil diunduh");
            } else {
                const wb = buildRekapWorkbook(XLSX, {
                    rekapKelompok,
                    rekapStartDate,
                    rekapEndDate,
                    selectedSessionDates,
                    overallSummary,
                    levelSummaries,
                    rows: filteredRekapData,
                });
                saveAs(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })]), `Rekap_Absensi_${rekapKelompok}_${rekapStartDate}_${rekapEndDate}.xlsx`);
                toast.success("File Excel Rekap berhasil diunduh (2 Sheet)");
            }
        } catch (error) {
            console.error("Gagal export excel:", error);
            toast.error("Gagal mendownload file Excel");
        }
    };

    const executeShareWA = () => {
        const msg = buildRekapShareMessage({
            rekapKelompok,
            rekapStartDate,
            rekapEndDate,
            overallSummary,
            levelSummaries,
            rows: filteredRekapData,
        });

        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
        setIsShareModalOpen(false);
    };

    return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-800 pb-24 md:pb-12">
            {/* Header Sticky Navigation */}
            <AttendanceHeader mode={mode} onModeChange={setMode} />

            {/* MAIN CONTENT AREA */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
                <div className="space-y-6">
                    {/* Control Bar */}
                    <AttendanceControlBar
                        dateFields={mode === 'input' ? (
                            <SessionDateField inputDate={inputDate} onInputDateChange={setInputDate} />
                        ) : (
                            <RekapDateRangeFields
                                rekapStartDate={rekapStartDate}
                                rekapEndDate={rekapEndDate}
                                onRekapStartDateChange={setRekapStartDate}
                                onRekapEndDateChange={setRekapEndDate}
                            />
                        )}
                        showFilters={showFilters}
                        activeFilterCount={activeFilterCount}
                        onToggleFilters={() => setShowFilters(!showFilters)}
                        filterPanel={mode === 'input' ? (
                            <AttendanceFilterPanel
                                profile={profile}
                                selectedKelompok={selectedKelompok}
                                allKelompokOption={{ value: '', label: '-- Pilih Kelompok --' }}
                                availableKelompoks={availableKelompoks}
                                onKelompokChange={setSelectedKelompok}
                                selectedGender={selectedGender}
                                onGenderChange={setSelectedGender}
                                selectedLevel={selectedLevel}
                                levelOptions={availableLevelOptions}
                                onLevelChange={setSelectedLevel}
                            />
                        ) : (
                            <AttendanceFilterPanel
                                profile={profile}
                                selectedKelompok={rekapKelompok}
                                allKelompokOption={{ value: 'SEMUA', label: '-- Semua Kelompok --' }}
                                availableKelompoks={availableKelompoks}
                                onKelompokChange={setRekapKelompok}
                                selectedGender={rekapGender}
                                onGenderChange={setRekapGender}
                                selectedLevel={rekapLevel}
                                levelOptions={availableLevelOptions}
                                onLevelChange={setRekapLevel}
                            />
                        )}
                    />

                    {mode === 'input' ? (
                        /* ================= TAB 1: INPUT ABSENSI SESI ================= */
                        <AttendanceInputView
                            searchQuery={searchQuery}
                            onSearchChange={setSearchQuery}
                            sortBy={sortBy}
                            onSortChange={setSortBy}
                            saveStatus={saveStatus}
                            sessionDocExists={sessionDocExists}
                            isSessionLoading={isSessionLoading}
                            members={filteredInputMembers}
                            recordsMap={recordsMap}
                            notesMap={notesMap}
                            timesMap={timesMap}
                            onToggleStatus={handleToggleMemberStatus}
                            onNoteChange={handleNoteChange}
                        />
                    ) : (
                        /* ================= TAB 2: REKAP RANGE TANGGAL ================= */
                        <AttendanceRekapView
                            fetchedSessionCount={fetchedSessions.length}
                            sessionDates={sessionDates}
                            selectedSessionDates={selectedSessionDates}
                            onToggleSessionDate={toggleSessionDate}
                            onToggleAllSessions={handleToggleAllSessions}
                            overallSummary={overallSummary}
                            levelSummaries={levelSummaries}
                            searchQuery={searchQuery}
                            onSearchChange={setSearchQuery}
                            totalScheduledDays={totalScheduledDays}
                            isRekapLoading={isRekapLoading}
                            rows={filteredRekapData}
                        />
                    )}
                </div>
            </div>

            {/* FLOATING ACTION BUTTONS (Excel & WhatsApp) */}
            <AttendanceActionButtons
                mode={mode}
                onExportExcel={handleExportExcel}
                onOpenShare={() => setIsShareModalOpen(true)}
            />

            {/* Modal Share WA */}
            {isShareModalOpen && (
                <ShareRekapModal
                    onClose={() => setIsShareModalOpen(false)}
                    onShare={executeShareWA}
                />
            )}
        </div>
    );
}
