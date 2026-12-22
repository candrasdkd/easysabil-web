import {
    collection,
    doc,
    getDocs,
    onSnapshot,
    setDoc,
    updateDoc,
    type DocumentData,
} from 'firebase/firestore';
import { db } from '../firebase/client';
import type { UserProfile } from '../types/auth';

const USERS_COLLECTION = 'users';

function mapUserProfile(uid: string, data: DocumentData, fallbackEmail = ''): UserProfile {
    return {
        uid,
        email: typeof data.email === 'string' ? data.email : fallbackEmail,
        status: Number(data.status),
        kelompok: typeof data.kelompok === 'string' ? data.kelompok : '',
        isActive: data.isActive === true,
        createdAt: data.createdAt,
    };
}

/**
 * Mendengarkan perubahan profil pengguna. `onChange` menerima `null` kalau
 * dokumen profil belum ada. Mengembalikan fungsi untuk berhenti mendengarkan.
 */
export function subscribeUserProfile(
    uid: string,
    fallbackEmail: string,
    onChange: (profile: UserProfile | null) => void,
    onError: (error: Error) => void,
): () => void {
    return onSnapshot(
        doc(db, USERS_COLLECTION, uid),
        (snapshot) => {
            onChange(snapshot.exists() ? mapUserProfile(uid, snapshot.data(), fallbackEmail) : null);
        },
        onError,
    );
}

/** Profil pengguna baru selalu dibuat nonaktif; admin yang mengaktifkan. */
export function createPendingUserProfile(
    uid: string,
    { email, status, kelompok }: Pick<UserProfile, 'email' | 'status' | 'kelompok'>,
): Promise<void> {
    return setDoc(doc(db, USERS_COLLECTION, uid), {
        uid,
        email,
        status,
        kelompok,
        isActive: false,
        createdAt: new Date(),
    });
}

export async function getUsers(): Promise<UserProfile[]> {
    const snapshot = await getDocs(collection(db, USERS_COLLECTION));
    return snapshot.docs.map((userDoc) => mapUserProfile(userDoc.id, userDoc.data()));
}

export function setUserActive(uid: string, isActive: boolean): Promise<void> {
    return updateDoc(doc(db, USERS_COLLECTION, uid), { isActive });
}

export function setUserRole(uid: string, status: number): Promise<void> {
    return updateDoc(doc(db, USERS_COLLECTION, uid), { status });
}
