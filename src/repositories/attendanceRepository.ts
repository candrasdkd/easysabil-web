import {
    collection,
    deleteField,
    doc,
    FieldPath,
    getDoc,
    getDocs,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    where,
    type Timestamp,
} from 'firebase/firestore';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import { db } from '../firebase/client';
import { getErrorCode } from '../lib/errors';
import { getKelompokSlug } from '../constants/mudaMudiOptions';

const SESSIONS_COLLECTION = 'attendance_sessions';

export type AttendanceStatus = 'H' | 'I' | 'S' | 'A';

export interface SessionRecord {
    status: AttendanceStatus;
    note?: string;
    time?: string;
}

export interface AttendanceSession {
    date: string;
    kelompok: string;
    day_label: string;
    records: Record<string, SessionRecord>;
    created_at?: Timestamp;
    created_by?: string;
    updated_at?: Timestamp;
    updated_by?: string;
}

export function getSessionDocId(date: string, kelompok: string): string {
    return `${date}__${getKelompokSlug(kelompok)}`;
}

function sessionRef(date: string, kelompok: string) {
    return doc(db, SESSIONS_COLLECTION, getSessionDocId(date, kelompok));
}

/** Firestore menolak nilai `undefined`, jadi hanya kirim key yang terisi. */
function toFirestoreRecord(record: SessionRecord): SessionRecord {
    const clean: SessionRecord = { status: record.status };
    const note = record.note?.trim();
    if (note) clean.note = note;
    if (record.time) clean.time = record.time;
    return clean;
}

export async function getAttendanceSession(
    date: string,
    kelompok: string,
): Promise<AttendanceSession | null> {
    const snapshot = await getDoc(sessionRef(date, kelompok));
    return snapshot.exists() ? (snapshot.data() as AttendanceSession) : null;
}

export async function getAttendanceSessionsInRange(
    startDate: string,
    endDate: string,
    kelompok: string | null,
): Promise<AttendanceSession[]> {
    const constraints = [
        where('date', '>=', startDate),
        where('date', '<=', endDate),
    ];
    if (kelompok) constraints.push(where('kelompok', '==', kelompok));

    const snapshot = await getDocs(query(collection(db, SESSIONS_COLLECTION), ...constraints));
    return snapshot.docs
        .map((sessionDocument) => sessionDocument.data() as AttendanceSession)
        .sort((a, b) => a.date.localeCompare(b.date));
}

interface SaveAttendanceRecordInput {
    date: string;
    kelompok: string;
    memberId: string;
    /** `null` berarti presensi anggota ini dihapus (kembali "Belum Absen"). */
    record: SessionRecord | null;
    actorUid: string;
    /** Apakah dokumen sesi sudah diketahui ada di server. */
    sessionExists: boolean;
}

/**
 * Menyimpan presensi SATU anggota saja.
 *
 * Hanya field `records.<memberId>` yang ditulis, sehingga:
 * - menghapus presensi / catatan benar-benar menghapus data di Firestore
 *   (bukan di-merge dengan nilai lama), dan
 * - dua pengurus yang mengisi sesi yang sama tidak saling menimpa.
 */
export async function saveAttendanceRecord({
    date,
    kelompok,
    memberId,
    record,
    actorUid,
    sessionExists,
}: SaveAttendanceRecordInput): Promise<{ created: boolean }> {
    const ref = sessionRef(date, kelompok);

    if (sessionExists) {
        try {
            await updateDoc(
                ref,
                new FieldPath('records', memberId),
                record ? toFirestoreRecord(record) : deleteField(),
                'updated_at',
                serverTimestamp(),
                'updated_by',
                actorUid,
            );
            return { created: false };
        } catch (error) {
            // Dokumen dihapus di tempat lain: lanjut buat ulang di bawah.
            if (getErrorCode(error) !== 'not-found') throw error;
        }
    }

    // Tidak ada yang perlu dihapus dari sesi yang belum ada.
    if (!record) return { created: false };

    await setDoc(
        ref,
        {
            date,
            kelompok,
            day_label: dayjs(date).locale('id').format('dddd'),
            records: { [memberId]: toFirestoreRecord(record) },
            created_at: serverTimestamp(),
            created_by: actorUid,
            updated_at: serverTimestamp(),
            updated_by: actorUid,
        },
        { merge: true },
    );
    return { created: true };
}
