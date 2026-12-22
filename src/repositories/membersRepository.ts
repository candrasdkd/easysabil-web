import {
    addDoc,
    collection,
    deleteDoc,
    deleteField,
    doc,
    getDoc,
    getDocs,
    orderBy,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    where,
    writeBatch,
    type DocumentData,
    type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from '../firebase/client';
import type { Member, MudaMudiInfo } from '../types/member';
import { MUDA_MUDI_INFO_DOC_ID, isMudaMudiLevel } from '../constants/member';
import { commitInBatches } from './batchWrites';
import {
    isDesaLevel,
    isKelompokScoped,
    isMudaMudiPengurus,
    type RoleProfile,
} from '../lib/roles';

const MEMBERS_COLLECTION = 'sensus';
const MUDA_MUDI_INFO_COLLECTION = 'muda_mudi_info';

const memberRef = (memberId: string) => doc(db, MEMBERS_COLLECTION, memberId);
const mudaMudiInfoRef = (memberId: string) =>
    doc(db, MEMBERS_COLLECTION, memberId, MUDA_MUDI_INFO_COLLECTION, MUDA_MUDI_INFO_DOC_ID);

function stringValue(value: unknown): string {
    return typeof value === 'string' ? value : value == null ? '' : String(value);
}

function booleanValue(value: unknown): boolean {
    return value === true;
}

function mapMember(snapshot: QueryDocumentSnapshot<DocumentData>): Member {
    const data = snapshot.data();
    return {
        uuid: snapshot.id,
        name: stringValue(data.name),
        alias: stringValue(data.alias),
        gender: stringValue(data.gender),
        age: stringValue(data.age),
        date_of_birth: stringValue(data.date_of_birth),
        marriage_status: stringValue(data.marriage_status),
        level: stringValue(data.level),
        kelompok: stringValue(data.kelompok),
        family_name: stringValue(data.family_name),
        family_id: stringValue(data.family_id),
        is_active: booleanValue(data.is_active),
        is_educate: booleanValue(data.is_educate),
        is_duafa: booleanValue(data.is_duafa),
        created_at: stringValue(data.created_at),
        order: Number(data.order) || 0,
        occupation_status: data.occupation_status !== undefined ? stringValue(data.occupation_status) : undefined,
        sambung_ngaji_status: data.sambung_ngaji_status !== undefined ? stringValue(data.sambung_ngaji_status) : undefined,
    };
}

async function fetchBaseMembers(profile: RoleProfile): Promise<Member[]> {
    const scopedToKelompok = isKelompokScoped(profile);
    if (scopedToKelompok && !profile.kelompok) return [];

    const membersQuery = scopedToKelompok
        ? query(
            collection(db, MEMBERS_COLLECTION),
            where('kelompok', '==', profile.kelompok),
            orderBy('name', 'asc'),
        )
        : query(collection(db, MEMBERS_COLLECTION), orderBy('name', 'asc'));

    const snapshot = await getDocs(membersQuery);
    return snapshot.docs.map(mapMember);
}

/**
 * Subcollection `muda_mudi_info/detail` adalah sumber data utama. Nilai di
 * dokumen `sensus` hanya dipakai sebagai cadangan untuk data lama yang belum
 * dipindahkan.
 */
async function enrichMudaMember(member: Member): Promise<Member> {
    const legacy = {
        occupation_status: member.occupation_status ?? '',
        sambung_ngaji_status: member.sambung_ngaji_status ?? '',
    };

    try {
        const snapshot = await getDoc(mudaMudiInfoRef(member.uuid));
        if (!snapshot.exists()) return { ...member, ...legacy };

        const data = snapshot.data();
        return {
            ...member,
            occupation_status: stringValue(data.occupation_status),
            sambung_ngaji_status: stringValue(data.sambung_ngaji_status),
        };
    } catch (error) {
        console.error(`Gagal mengambil data muda/i untuk ${member.uuid}:`, error);
        return { ...member, ...legacy };
    }
}

export async function getActiveMembers(): Promise<Member[]> {
    const snapshot = await getDocs(
        query(collection(db, MEMBERS_COLLECTION), where('is_active', '==', true)),
    );
    return snapshot.docs.map(mapMember);
}

export async function getMembersByRole(profile: RoleProfile): Promise<Member[]> {
    if (!isDesaLevel(profile) && !isKelompokScoped(profile)) {
        return [];
    }

    let members = await fetchBaseMembers(profile);
    if (!isMudaMudiPengurus(profile)) return members;

    members = members.filter((member) => isMudaMudiLevel(member.level));
    return Promise.all(members.map(enrichMudaMember));
}

/**
 * Data mentah dokumen anggota, atau `null` kalau tidak ada. Dipakai form edit
 * (untuk menghitung perubahan di audit log) dan halaman detail.
 */
export async function getMemberDocument(memberId: string): Promise<DocumentData | null> {
    const snapshot = await getDoc(memberRef(memberId));
    return snapshot.exists() ? snapshot.data() : null;
}

/** Info Muda/i dari subcollection, tanpa cadangan dari dokumen utama. */
export async function getMudaMudiInfo(memberId: string): Promise<MudaMudiInfo | null> {
    const snapshot = await getDoc(mudaMudiInfoRef(memberId));
    return snapshot.exists() ? (snapshot.data() as MudaMudiInfo) : null;
}

export type MudaMudiInfoInput = Required<Pick<MudaMudiInfo, 'occupation_status' | 'sambung_ngaji_status'>>;

export function saveMudaMudiInfo(memberId: string, info: MudaMudiInfoInput, actorUid: string): Promise<void> {
    return setDoc(mudaMudiInfoRef(memberId), {
        ...info,
        updated_at: serverTimestamp(),
        updated_by: actorUid,
    }, { merge: true });
}

/** Membuat anggota baru dan mengembalikan ID dokumennya. */
export async function createMember(data: DocumentData): Promise<string> {
    const created = await addDoc(collection(db, MEMBERS_COLLECTION), data);
    return created.id;
}

export function updateMember(memberId: string, data: DocumentData): Promise<void> {
    return updateDoc(memberRef(memberId), data);
}

/**
 * Mengubah dokumen anggota sekaligus info Muda/i-nya dalam satu batch: kalau
 * salah satu ditolak rules, keduanya batal (tidak ada info Muda/i yang
 * berubah tanpa tercatat). Salinan lama info Muda/i di dokumen utama dihapus.
 */
export function updateMemberWithMudaMudiInfo(
    memberId: string,
    data: DocumentData,
    info: MudaMudiInfoInput,
    actorUid: string,
): Promise<void> {
    const batch = writeBatch(db);
    batch.update(memberRef(memberId), {
        ...data,
        occupation_status: deleteField(),
        sambung_ngaji_status: deleteField(),
    });
    batch.set(mudaMudiInfoRef(memberId), {
        ...info,
        updated_at: serverTimestamp(),
        updated_by: actorUid,
    }, { merge: true });
    return batch.commit();
}

export function deleteMember(memberId: string): Promise<void> {
    return deleteDoc(memberRef(memberId));
}

/** Menambah banyak anggota sekaligus (import Excel). */
export function createMembers(records: readonly DocumentData[]): Promise<void> {
    const membersCollection = collection(db, MEMBERS_COLLECTION);
    return commitInBatches(records, (batch, record) => batch.set(doc(membersCollection), record));
}

/** Menghapus banyak anggota sekaligus (rollback import). */
export function deleteMembers(memberIds: readonly string[]): Promise<void> {
    return commitInBatches(memberIds, (batch, memberId) => batch.delete(memberRef(memberId)));
}
