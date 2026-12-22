export const KELOMPOK_OPTIONS = ['Kelompok 1', 'Kelompok 2', 'Kelompok 3', 'Kelompok 4', 'Kelompok 5'] as const;

export type Kelompok = typeof KELOMPOK_OPTIONS[number];

export const isKelompokOption = (value: string): value is Kelompok =>
    (KELOMPOK_OPTIONS as readonly string[]).includes(value);

/**
 * Kelompok tempat fitur Pemesanan dan Absensi dipakai. Pengurus di kelompok
 * lain belum memakai fitur tersebut (lihat canManageOrders/canAccessAttendance
 * dan firestore.rules).
 */
export const PILOT_KELOMPOK = 'Kelompok 1';

/**
 * Slug kelompok untuk ID dokumen, mis. "Kelompok 3" -> "kelompok-3".
 */
export const getKelompokSlug = (kelompokName: string): string =>
    kelompokName.trim().toLowerCase().replace(/\s+/g, '-');
