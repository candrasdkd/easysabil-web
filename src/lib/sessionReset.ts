type ResetFn = () => void;

const resetters = new Set<ResetFn>();

/**
 * Mendaftarkan pengosong cache yang dipanggil saat logout atau ganti akun.
 * Store mendaftar sendiri saat modulnya dimuat, jadi AuthProvider tidak perlu
 * mengimpor (dan memasukkan ke bundle utama) semua store.
 */
export function onSessionReset(reset: ResetFn): void {
    resetters.add(reset);
}

/** Mengosongkan semua cache data milik akun yang sedang/terakhir login. */
export function resetSessionData(): void {
    resetters.forEach((reset) => reset());
}
