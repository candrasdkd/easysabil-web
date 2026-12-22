import type { User } from 'firebase/auth';

export interface UserProfile {
    uid: string;
    email: string;
    status: number;
    kelompok: string;
    isActive: boolean;
    createdAt?: unknown;
}

export interface AuthContextValue {
    user: User | null;
    profile: UserProfile | null;
    loading: boolean;
    signOut: () => Promise<void>;
    resetPassword: (email: string) => Promise<void>;
}

export const STATUS_LABELS: Readonly<Record<number, string>> = {
    0: 'Super Admin',
    1: 'Admin',
    2: 'Pengurus Desa',
    3: 'Pengurus Kelompok',
    4: 'Pengurus Muda/i Desa',
    5: 'Pengurus Muda/i Kelompok',
};

export function isKnownUserStatus(status: number): boolean {
    return Number.isInteger(status) && status >= 0 && status <= 5;
}

export function hasGroupScopedAccess(
    profile: Pick<UserProfile, 'status'> | null | undefined,
): boolean {
    return profile?.status === 3 || profile?.status === 5;
}

/**
 * Pemesanan (pesanan & kategori): Super Admin, Admin, dan Pengurus Kelompok
 * (status 3) Kelompok 1. Harus sama dengan `canManageOrders()` di firestore.rules.
 */
export function canManageOrders(
    profile: Pick<UserProfile, 'status' | 'kelompok'> | null | undefined,
): boolean {
    if (!profile) return false;
    if (profile.status === 0 || profile.status === 1) return true;
    return profile.status === 3 && profile.kelompok === 'Kelompok 1';
}

export function canAccessAttendance(
    profile: Pick<UserProfile, 'status' | 'kelompok'> | null | undefined,
): boolean {
    if (!profile) return false;
    // Super Admin & Admin: akses penuh
    if (profile.status === 0 || profile.status === 1) return true;
    // Selain superadmin dan admin, role apapun boleh asalkan kelompok 1
    return profile.kelompok === 'Kelompok 1';
}
