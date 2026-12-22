import { useState, useEffect, useCallback, useRef } from 'react';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import { logAudit } from '../../repositories/auditLogsRepository';
import {
    getAttendanceSession,
    getSessionDocId,
    saveAttendanceRecord,
    type AttendanceStatus,
    type SessionRecord,
} from '../../repositories/attendanceRepository';
import type { UserProfile } from '../../types/auth';
import { nextCycledStatus, withoutKey, type AttendanceMode, type SaveStatus } from './attendanceUtils';

const NOTE_SAVE_DELAY_MS = 400;

interface PendingNoteSave {
    timer: ReturnType<typeof setTimeout>;
    run: () => void;
}

interface UseAttendanceSessionParams {
    profile: UserProfile | null;
    mode: AttendanceMode;
    inputDate: string;
    selectedKelompok: string;
}

/** Data dan penyimpanan otomatis sesi absensi (tanggal + kelompok) di tab input. */
export function useAttendanceSession({ profile, mode, inputDate, selectedKelompok }: UseAttendanceSessionParams) {
    const [recordsMap, setRecordsMap] = useState<Record<string, AttendanceStatus>>({});
    const [notesMap, setNotesMap] = useState<Record<string, string>>({});
    const [timesMap, setTimesMap] = useState<Record<string, string>>({});
    const [isSessionLoading, setIsSessionLoading] = useState<boolean>(false);
    const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
    const [sessionDocExists, setSessionDocExists] = useState<boolean>(false);

    // Kunci sesi (tanggal + kelompok) yang sedang tampil, untuk mengabaikan
    // hasil fetch/simpan yang selesai setelah pengguna pindah tanggal.
    const activeSessionKeyRef = useRef<string>('');
    // Sesi yang sudah diketahui ada di server (dibuat/di-fetch).
    const knownSessionsRef = useRef<Set<string>>(new Set());
    const sessionRequestRef = useRef(0);
    const pendingSaveCountRef = useRef(0);
    const pendingNoteSavesRef = useRef<Map<string, PendingNoteSave>>(new Map());

    // --- 1. FETCH DAILY SESSION FOR INPUT MODE ---
    const fetchSession = useCallback(async () => {
        if (!inputDate || !selectedKelompok) return;
        const requestId = ++sessionRequestRef.current;
        const sessionKey = getSessionDocId(inputDate, selectedKelompok);
        setIsSessionLoading(true);
        setSaveStatus('idle');

        try {
            const session = await getAttendanceSession(inputDate, selectedKelompok);
            // Abaikan respons lama bila tanggal/kelompok sudah berganti.
            if (requestId !== sessionRequestRef.current) return;

            const rMap: Record<string, AttendanceStatus> = {};
            const nMap: Record<string, string> = {};
            const tMap: Record<string, string> = {};
            if (session) {
                knownSessionsRef.current.add(sessionKey);
                Object.entries(session.records ?? {}).forEach(([mId, rec]) => {
                    if (rec && rec.status) {
                        rMap[mId] = rec.status;
                        if (rec.note) nMap[mId] = rec.note;
                        if (rec.time) tMap[mId] = rec.time;
                    }
                });
            } else {
                knownSessionsRef.current.delete(sessionKey);
            }

            setSessionDocExists(Boolean(session));
            setRecordsMap(rMap);
            setNotesMap(nMap);
            setTimesMap(tMap);
            setSaveStatus(session ? 'saved' : 'idle');
        } catch (err) {
            if (requestId !== sessionRequestRef.current) return;
            console.error("Error fetching attendance session:", err);
            toast.error("Gagal memuat data absensi sesi");
        } finally {
            if (requestId === sessionRequestRef.current) setIsSessionLoading(false);
        }
    }, [inputDate, selectedKelompok]);

    useEffect(() => {
        activeSessionKeyRef.current = inputDate && selectedKelompok
            ? getSessionDocId(inputDate, selectedKelompok)
            : '';
    }, [inputDate, selectedKelompok]);

    useEffect(() => {
        if (mode === 'input') {
            fetchSession();
        }
    }, [fetchSession, mode]);

    // --- REALTIME AUTO SAVE (per anggota) ---
    const persistRecord = useCallback(async (
        date: string,
        kelompok: string,
        memberId: string,
        record: SessionRecord | null,
    ) => {
        if (!profile || !date || !kelompok) return;
        const sessionKey = getSessionDocId(date, kelompok);
        const isActiveSession = () => activeSessionKeyRef.current === sessionKey;
        const sessionExists = knownSessionsRef.current.has(sessionKey);
        // Tandai segera supaya tap berikutnya tidak ikut "membuat" sesi yang sama.
        if (!sessionExists && record) knownSessionsRef.current.add(sessionKey);

        pendingSaveCountRef.current += 1;
        if (isActiveSession()) setSaveStatus('saving');

        try {
            const { created } = await saveAttendanceRecord({
                date,
                kelompok,
                memberId,
                record,
                actorUid: profile.uid,
                sessionExists,
            });

            if (created) {
                await logAudit(
                    'CREATE',
                    'ATTENDANCE',
                    sessionKey,
                    `Absensi ${kelompok} - ${date}`,
                    profile,
                    { date, kelompok },
                    `Membuat sesi absensi baru tanggal ${date} untuk ${kelompok}`
                );
                if (isActiveSession()) setSessionDocExists(true);
            }
            if (isActiveSession() && pendingSaveCountRef.current === 1) setSaveStatus('saved');
        } catch (err) {
            if (!sessionExists) knownSessionsRef.current.delete(sessionKey);
            console.error("Auto save error:", err);
            toast.error("Gagal menyimpan absensi. Data dimuat ulang dari server.");
            if (isActiveSession()) {
                setSaveStatus('error');
                fetchSession();
            }
        } finally {
            pendingSaveCountRef.current -= 1;
        }
    }, [profile, fetchSession]);

    const cancelPendingNoteSave = (memberId: string) => {
        const pending = pendingNoteSavesRef.current.get(memberId);
        if (!pending) return;
        clearTimeout(pending.timer);
        pendingNoteSavesRef.current.delete(memberId);
    };

    const flushPendingNoteSaves = useCallback(() => {
        const pendingSaves = pendingNoteSavesRef.current;
        pendingSaves.forEach((pending) => {
            clearTimeout(pending.timer);
            pending.run();
        });
        pendingSaves.clear();
    }, []);

    // Catatan yang belum sempat tersimpan tetap dikirim saat pindah sesi / keluar halaman.
    useEffect(() => {
        return () => flushPendingNoteSaves();
    }, [inputDate, selectedKelompok, flushPendingNoteSaves]);

    // Instant Toggle Status with Automatic Saving
    const handleToggleMemberStatus = (memberId: string, targetStatus?: AttendanceStatus) => {
        // Jangan menulis ke sesi baru memakai data sesi lama yang masih tampil.
        if (isSessionLoading || !selectedKelompok) return;

        const current = recordsMap[memberId];
        const newStatus = targetStatus
            ? (current === targetStatus ? undefined : targetStatus)
            : nextCycledStatus(current);
        const keepNote = newStatus === 'I' || newStatus === 'S';
        const currentTime = dayjs().format('HH:mm');

        cancelPendingNoteSave(memberId);
        setRecordsMap(prev => newStatus ? { ...prev, [memberId]: newStatus } : withoutKey(prev, memberId));
        if (!keepNote) setNotesMap(prev => withoutKey(prev, memberId));
        setTimesMap(prev => newStatus ? { ...prev, [memberId]: currentTime } : withoutKey(prev, memberId));

        void persistRecord(
            inputDate,
            selectedKelompok,
            memberId,
            newStatus
                ? { status: newStatus, note: keepNote ? notesMap[memberId] : undefined, time: currentTime }
                : null,
        );
    };

    // Note Change Handler with Debounced Auto Saving
    const handleNoteChange = (memberId: string, text: string) => {
        setNotesMap(prev => ({ ...prev, [memberId]: text }));

        cancelPendingNoteSave(memberId);
        const status = recordsMap[memberId];
        if (!status || !selectedKelompok) return;

        const date = inputDate;
        const kelompok = selectedKelompok;
        const record: SessionRecord = { status, note: text, time: timesMap[memberId] };
        const run = () => { void persistRecord(date, kelompok, memberId, record); };
        const timer = setTimeout(() => {
            pendingNoteSavesRef.current.delete(memberId);
            run();
        }, NOTE_SAVE_DELAY_MS);
        pendingNoteSavesRef.current.set(memberId, { timer, run });
    };

    return {
        recordsMap,
        notesMap,
        timesMap,
        isSessionLoading,
        saveStatus,
        sessionDocExists,
        handleToggleMemberStatus,
        handleNoteChange,
    };
}
