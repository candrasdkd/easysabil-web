// Penyimpanan filter daftar anggota di sessionStorage. Dipisah dari hook-nya
// supaya AuthProvider bisa menghapusnya saat logout tanpa ikut memuat halaman Sensus.

const STORAGE_KEY = 'MEMBER_LIST_FILTERS_V1';

export function getSavedMemberFilter<T>(key: string, defaultValue: T): T {
    try {
        const saved = sessionStorage.getItem(STORAGE_KEY);
        if (!saved) return defaultValue;
        const parsed = JSON.parse(saved);
        return parsed[key] !== undefined ? parsed[key] : defaultValue;
    } catch {
        return defaultValue;
    }
}

export function saveMemberFilters(filters: Record<string, unknown>) {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(filters));
}

/** Hapus filter tersimpan (dipanggil saat logout) agar tidak terbawa ke akun berikutnya. */
export function clearSavedMemberFilters() {
    try {
        sessionStorage.removeItem(STORAGE_KEY);
    } catch {
        // sessionStorage tidak tersedia (mis. mode privat yang ketat): tidak ada yang perlu dihapus.
    }
}
