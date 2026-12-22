import {
    collection,
    doc,
    getDoc,
    getDocs,
    orderBy,
    query,
    where,
    type DocumentData,
    type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from '../firebase/client';
import type { Member } from '../types/Member';
import { hasGroupScopedAccess, type UserProfile } from '../types/auth';
import { isMudaMudiLevel } from '../constants/mudaMudiOptions';

const ALL_MEMBERS_ROLES = new Set([0, 1, 2, 4]);
const MUDA_ROLES = new Set([4, 5]);

export type RoleProfile = Pick<UserProfile, 'status'> & Partial<Pick<UserProfile, 'kelompok'>>;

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
    const scopedToKelompok = hasGroupScopedAccess(profile);
    if (scopedToKelompok && !profile.kelompok) return [];

    const membersQuery = scopedToKelompok
        ? query(
            collection(db, 'sensus'),
            where('kelompok', '==', profile.kelompok),
            orderBy('name', 'asc'),
        )
        : query(collection(db, 'sensus'), orderBy('name', 'asc'));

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
        const snapshot = await getDoc(doc(db, 'sensus', member.uuid, 'muda_mudi_info', 'detail'));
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
        query(collection(db, 'sensus'), where('is_active', '==', true)),
    );
    return snapshot.docs.map(mapMember);
}

export async function getMembersByRole(profile: RoleProfile): Promise<Member[]> {
    if (!ALL_MEMBERS_ROLES.has(profile.status) && !hasGroupScopedAccess(profile)) {
        return [];
    }

    let members = await fetchBaseMembers(profile);
    if (!MUDA_ROLES.has(profile.status)) return members;

    members = members.filter((member) => isMudaMudiLevel(member.level));
    return Promise.all(members.map(enrichMudaMember));
}
