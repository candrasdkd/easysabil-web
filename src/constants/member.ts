/** Nilai yang disimpan di Firestore (field `gender`). */
export const GENDER = {
    MALE: 'Laki - Laki',
    FEMALE: 'Perempuan',
} as const;

export const GENDER_OPTIONS = [GENDER.MALE, GENDER.FEMALE] as const;

/** Nilai field `marriage_status`. */
export const MARRIAGE_STATUS = {
    SINGLE: 'Belum Menikah',
    MARRIED: 'Menikah',
    WIDOW: 'Janda',
    WIDOWER: 'Duda',
} as const;

export const MARRIAGE_STATUS_OPTIONS = Object.values(MARRIAGE_STATUS);

/** Jenjang pembinaan (field `level`) beserta label rentang umurnya. */
export const LEVEL_OPTIONS = [
    { value: 'Batita', label: 'Batita (0-3 Tahun)' },
    { value: 'Paud', label: 'Paud (3-5 Tahun)' },
    { value: 'Cabe Rawit', label: 'Cabe Rawit (5-12 Tahun)' },
    { value: 'Pra Remaja', label: 'Pra Remaja (12-15 Tahun)' },
    { value: 'Remaja', label: 'Remaja (15-19 Tahun)' },
    { value: 'Pra Nikah', label: 'Pra Nikah (19-30 Tahun)' },
    { value: 'Dewasa', label: 'Dewasa (Sudah Menikah / 30-60 Tahun)' },
    { value: 'Lansia', label: 'Lansia (70+ Tahun)' },
] as const;

/** Jenjang otomatis untuk anggota yang statusnya "Menikah". */
export const MARRIED_LEVEL = 'Dewasa';

export const MUDA_MUDI_LEVELS = ['Pra Remaja', 'Remaja', 'Pra Nikah'] as const;

/** Apakah jenjang termasuk Muda/i (tidak peka huruf besar/kecil). */
export const isMudaMudiLevel = (level?: string): boolean => {
    if (!level) return false;
    const normalized = level.trim().toLowerCase();
    return MUDA_MUDI_LEVELS.some((mudaLevel) => mudaLevel.toLowerCase() === normalized);
};

export const OCCUPATION_STATUS_OPTIONS = [
    'Pelajar/Mahasiswa',
    'Bekerja',
    'Belum Bekerja',
] as const;

export const SAMBUNG_NGAJI_STATUS_OPTIONS = [
    'Lancar',
    'Kurang Lancar',
    'Tidak Lancar',
] as const;

/** ID dokumen info Muda/i di subcollection `sensus/{id}/muda_mudi_info`. */
export const MUDA_MUDI_INFO_DOC_ID = 'detail';

/** Nomor urut default untuk anggota tanpa nomor urut. */
export const DEFAULT_MEMBER_ORDER = 999;
