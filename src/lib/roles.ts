import { PILOT_KELOMPOK } from '../constants/kelompok';
import type { UserProfile } from '../types/auth';

/**
 * Peran pengguna, disimpan sebagai angka di field `users/{uid}.status`.
 * Harus sama dengan angka yang dipakai di firestore.rules.
 */
export const ROLE = {
    SUPER_ADMIN: 0,
    ADMIN: 1,
    PENGURUS_DESA: 2,
    PENGURUS_KELOMPOK: 3,
    PENGURUS_MUDA_MUDI_DESA: 4,
    PENGURUS_MUDA_MUDI_KELOMPOK: 5,
} as const;

export type Role = typeof ROLE[keyof typeof ROLE];

export const ROLE_LABELS: Readonly<Record<number, string>> = {
    [ROLE.SUPER_ADMIN]: 'Super Admin',
    [ROLE.ADMIN]: 'Admin',
    [ROLE.PENGURUS_DESA]: 'Pengurus Desa',
    [ROLE.PENGURUS_KELOMPOK]: 'Pengurus Kelompok',
    [ROLE.PENGURUS_MUDA_MUDI_DESA]: 'Pengurus Muda/i Desa',
    [ROLE.PENGURUS_MUDA_MUDI_KELOMPOK]: 'Pengurus Muda/i Kelompok',
};

/** Peran yang boleh dipilih sendiri saat daftar (admin yang menyetujui). */
export const SELF_REGISTER_ROLES: readonly Role[] = [
    ROLE.PENGURUS_DESA,
    ROLE.PENGURUS_KELOMPOK,
    ROLE.PENGURUS_MUDA_MUDI_DESA,
    ROLE.PENGURUS_MUDA_MUDI_KELOMPOK,
];

export type RoleProfile = Pick<UserProfile, 'status'> & Partial<Pick<UserProfile, 'kelompok'>>;
type MaybeProfile = RoleProfile | null | undefined;

function hasRole(profile: MaybeProfile, roles: readonly number[]): boolean {
    return profile != null && roles.includes(profile.status);
}

export function isKnownRole(status: number): boolean {
    return Object.values(ROLE).some((role) => role === status);
}

export function isSuperAdmin(profile: MaybeProfile): boolean {
    return hasRole(profile, [ROLE.SUPER_ADMIN]);
}

/** Super Admin atau Admin. */
export function isAdmin(profile: MaybeProfile): boolean {
    return hasRole(profile, [ROLE.SUPER_ADMIN, ROLE.ADMIN]);
}

/** Peran tingkat desa (status 0, 1, 2, 4). Sama dengan `isDesaLevel()` di firestore.rules. */
export function isDesaLevel(profile: MaybeProfile): boolean {
    return hasRole(profile, [
        ROLE.SUPER_ADMIN,
        ROLE.ADMIN,
        ROLE.PENGURUS_DESA,
        ROLE.PENGURUS_MUDA_MUDI_DESA,
    ]);
}

/** Pengurus yang datanya dibatasi ke kelompoknya sendiri (status 3 dan 5). */
export function isKelompokScoped(profile: MaybeProfile): boolean {
    return hasRole(profile, [ROLE.PENGURUS_KELOMPOK, ROLE.PENGURUS_MUDA_MUDI_KELOMPOK]);
}

/** Pengurus Muda/i (status 4 dan 5): hanya melihat anggota berjenjang Muda/i. */
export function isMudaMudiPengurus(profile: MaybeProfile): boolean {
    return hasRole(profile, [ROLE.PENGURUS_MUDA_MUDI_DESA, ROLE.PENGURUS_MUDA_MUDI_KELOMPOK]);
}

/**
 * Boleh melihat dan mengubah info Muda/i (pekerjaan, sambung ngaji).
 * Harus sama dengan rules subcollection `muda_mudi_info`.
 */
export function canManageMudaMudiInfo(profile: MaybeProfile): boolean {
    return isAdmin(profile) || isMudaMudiPengurus(profile);
}

/** Boleh menambah/mengubah/menghapus keluarga (pengurus kelompok hanya kelompoknya). */
export function canEditFamilies(profile: MaybeProfile): boolean {
    return isAdmin(profile) || hasRole(profile, [ROLE.PENGURUS_KELOMPOK]);
}

/**
 * Pemesanan (pesanan & kategori): Super Admin, Admin, dan Pengurus Kelompok
 * di kelompok pilot. Harus sama dengan `canManageOrders()` di firestore.rules.
 */
export function canManageOrders(profile: MaybeProfile): boolean {
    if (isAdmin(profile)) return true;
    return hasRole(profile, [ROLE.PENGURUS_KELOMPOK]) && profile?.kelompok === PILOT_KELOMPOK;
}

/** Absensi: Super Admin, Admin, dan semua pengurus di kelompok pilot. */
export function canAccessAttendance(profile: MaybeProfile): boolean {
    if (isAdmin(profile)) return true;
    return profile?.kelompok === PILOT_KELOMPOK;
}
