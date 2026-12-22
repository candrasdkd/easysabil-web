import type { Timestamp } from 'firebase/firestore';

export interface Member {
    /** ID dokumen Firestore koleksi `sensus`. */
    uuid: string;
    name: string;
    alias: string;
    gender: string;
    /** Teks umur yang disimpan saat simpan, mis. "12 Tahun 3 Bulan". Tampilan memakai formatAge(date_of_birth). */
    age: string;
    date_of_birth: string;
    marriage_status: string;
    level: string;
    kelompok: string;
    family_name: string;
    family_id: string;
    is_active: boolean;
    is_educate: boolean;
    is_duafa: boolean;
    created_at: string;
    order: number;
    occupation_status?: string;
    sambung_ngaji_status?: string;
}

export interface Family {
    id: string;
    name: string;
    kelompok: string;
}

/** Isi dokumen `sensus/{id}/muda_mudi_info/detail` (hanya untuk jenjang Muda/i). */
export interface MudaMudiInfo {
    occupation_status?: string;
    sambung_ngaji_status?: string;
    updated_at?: Timestamp;
    updated_by?: string;
}
