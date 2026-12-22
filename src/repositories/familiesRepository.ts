import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDocs,
    orderBy,
    query,
    where,
    writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase/client';
import { isKelompokScoped, type RoleProfile } from '../lib/roles';
import type { Family } from '../types/member';
import { getKelompokSlug } from '../constants/kelompok';
import { BATCH_LIMIT, commitInBatches } from './batchWrites';
/** Batas jumlah nilai untuk operator `in` di Firestore. */
const IN_QUERY_LIMIT = 30;

export async function getFamiliesByRole(profile: RoleProfile): Promise<Family[]> {
    const scopedToKelompok = isKelompokScoped(profile);
    if (scopedToKelompok && !profile.kelompok) return [];

    const familiesQuery = scopedToKelompok
        ? query(
            collection(db, 'families'),
            where('kelompok', '==', profile.kelompok),
            orderBy('name', 'asc'),
        )
        : query(collection(db, 'families'), orderBy('name', 'asc'));

    const snapshot = await getDocs(familiesQuery);
    return snapshot.docs.map((familyDocument) => {
        const data = familyDocument.data();
        return {
            id: familyDocument.id,
            name: typeof data.name === 'string' ? data.name : '',
            kelompok: typeof data.kelompok === 'string' ? data.kelompok : '',
        };
    });
}

/**
 * ID dokumen sensus milik sebuah keluarga. Anggota baru terhubung lewat
 * `family_id`; data lama yang belum punya `family_id` dicocokkan lewat nama
 * keluarga di kelompok yang sama.
 */
async function getFamilyMemberIds(family: Family): Promise<string[]> {
    const [byId, byName] = await Promise.all([
        getDocs(query(collection(db, 'sensus'), where('family_id', '==', family.id))),
        getDocs(query(collection(db, 'sensus'), where('family_name', '==', family.name))),
    ]);

    const ids = new Set(byId.docs.map((memberDocument) => memberDocument.id));
    byName.docs.forEach((memberDocument) => {
        const data = memberDocument.data();
        const familyId = data.family_id == null ? '' : String(data.family_id);
        const sameKelompok = getKelompokSlug(String(data.kelompok ?? '')) === getKelompokSlug(family.kelompok);
        if (sameKelompok && (!familyId || familyId === family.id)) ids.add(memberDocument.id);
    });
    return Array.from(ids);
}

export async function countFamilyMembers(family: Family): Promise<number> {
    return (await getFamilyMemberIds(family)).length;
}

/** ID keluarga (dari daftar) yang masih punya minimal satu anggota lewat `family_id`. */
export async function getFamilyIdsWithMembers(familyIds: string[]): Promise<Set<string>> {
    const withMembers = new Set<string>();
    for (let i = 0; i < familyIds.length; i += IN_QUERY_LIMIT) {
        const chunk = familyIds.slice(i, i + IN_QUERY_LIMIT);
        const snapshot = await getDocs(query(collection(db, 'sensus'), where('family_id', 'in', chunk)));
        snapshot.docs.forEach((memberDocument) => {
            withMembers.add(String(memberDocument.data().family_id));
        });
    }
    return withMembers;
}

/**
 * Mengubah nama/kelompok keluarga sekaligus `family_name` dan `kelompok` semua
 * anggotanya, supaya anggota tidak "tertinggal" di kelompok lama.
 * Mengembalikan jumlah anggota yang ikut diperbarui.
 */
export async function updateFamilyAndMembers(
    family: Family,
    changes: { name: string; kelompok: string },
): Promise<number> {
    const memberIds = await getFamilyMemberIds(family);

    // Keluarga + anggota pertama dalam satu batch (atomik untuk kasus umum).
    const firstChunkSize = BATCH_LIMIT - 1;
    const chunks = [memberIds.slice(0, firstChunkSize)];
    for (let i = firstChunkSize; i < memberIds.length; i += BATCH_LIMIT) {
        chunks.push(memberIds.slice(i, i + BATCH_LIMIT));
    }

    for (const [index, chunk] of chunks.entries()) {
        const batch = writeBatch(db);
        if (index === 0) batch.update(doc(db, 'families', family.id), changes);
        chunk.forEach((memberId) => {
            batch.update(doc(db, 'sensus', memberId), {
                family_id: family.id,
                family_name: changes.name,
                kelompok: changes.kelompok,
            });
        });
        await batch.commit();
    }

    return memberIds.length;
}

export function removeFamily(familyId: string): Promise<void> {
    return deleteDoc(doc(db, 'families', familyId));
}

export type FamilyInput = Pick<Family, 'name' | 'kelompok'>;

/** Membuat keluarga baru dan mengembalikan ID dokumennya. */
export async function createFamily(family: FamilyInput): Promise<string> {
    const created = await addDoc(collection(db, 'families'), family);
    return created.id;
}

/** Menambah banyak keluarga sekaligus (import Excel). */
export function createFamilies(families: readonly FamilyInput[]): Promise<void> {
    const familiesCollection = collection(db, 'families');
    return commitInBatches(families, (batch, family) => batch.set(doc(familiesCollection), family));
}

/** Menghapus banyak keluarga sekaligus (rollback import). */
export function deleteFamilies(familyIds: readonly string[]): Promise<void> {
    return commitInBatches(familyIds, (batch, familyId) => batch.delete(doc(db, 'families', familyId)));
}
