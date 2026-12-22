import dayjs from 'dayjs';
import type { Family, Member } from '../../types/member';

export type MemberStatusFilter = 'Aktif' | 'Tidak Aktif' | 'Semua';
export type EducateFilter = 'Semua' | 'Jamaah' | 'Binaan';
export type DuafaFilter = 'Semua' | 'Duafa' | 'Bukan Duafa';

export type MemberSortConfig = { key: keyof Member | 'actions'; direction: 'asc' | 'desc' };

export type MemberFilterCriteria = {
    searchText: string;
    memberStatus: MemberStatusFilter;
    educateFilter: EducateFilter;
    duafaFilter: DuafaFilter;
    selectedFamily: string;
    selectedKelompok: string;
    selectedGender: string[];
    selectedLevel: string[];
    selectedMarriageStatus: string[];
    sortConfig: MemberSortConfig;
};

function compareMembers(a: Member, b: Member, sortConfig: MemberSortConfig): number {
    const sortKey = sortConfig.key === 'actions' ? 'order' : sortConfig.key;
    let aVal: Member[keyof Member] = a[sortKey];
    let bVal: Member[keyof Member] = b[sortKey];

    if (sortConfig.key === 'name') {
        aVal = a.alias || a.name;
        bVal = b.alias || b.name;
    }

    // Kolom "age" berisi teks ("10 Tahun" < "9 Tahun" secara string), jadi urutkan
    // dari tanggal lahir: makin muda = tanggal lahir makin besar.
    if (sortConfig.key === 'age') {
        if (!a.date_of_birth) return 1;
        if (!b.date_of_birth) return -1;
        const ageComparison = b.date_of_birth.localeCompare(a.date_of_birth);
        return sortConfig.direction === 'asc' ? ageComparison : -ageComparison;
    }

    if (aVal == null) return 1;
    if (bVal == null) return -1;

    let comparison = 0;
    if (typeof aVal === 'number' && typeof bVal === 'number') {
        comparison = aVal - bVal;
    } else {
        comparison = String(aVal).localeCompare(String(bVal));
    }

    return sortConfig.direction === 'asc' ? comparison : -comparison;
}

export function filterAndSortMembers(members: Member[], families: Family[], criteria: MemberFilterCriteria): Member[] {
    const {
        searchText,
        memberStatus,
        educateFilter,
        duafaFilter,
        selectedFamily,
        selectedKelompok,
        selectedGender,
        selectedLevel,
        selectedMarriageStatus,
        sortConfig,
    } = criteria;

    let filtered = [...members];

    if (educateFilter === 'Jamaah') filtered = filtered.filter(m => !m.is_educate);
    if (educateFilter === 'Binaan') filtered = filtered.filter(m => m.is_educate);

    if (duafaFilter === 'Duafa') filtered = filtered.filter(m => m.is_duafa);
    if (duafaFilter === 'Bukan Duafa') filtered = filtered.filter(m => !m.is_duafa);

    if (memberStatus === 'Aktif') filtered = filtered.filter(m => m.is_active);
    if (memberStatus === 'Tidak Aktif') filtered = filtered.filter(m => !m.is_active);
    if (selectedFamily) filtered = filtered.filter(m => m.family_name === selectedFamily);
    if (selectedKelompok) {
        // Kita filter berdasarkan m.kelompok (langsung) ATAU keluarga anggota yang punya kelompok = selectedKelompok
        const allowedFamilyNames = families.filter(f => f.kelompok === selectedKelompok).map(f => f.name);
        filtered = filtered.filter(m => m.kelompok === selectedKelompok || allowedFamilyNames.includes(m.family_name || ''));
    }

    if (selectedGender.length) filtered = filtered.filter(m => selectedGender.includes(m.gender));
    if (selectedLevel.length) filtered = filtered.filter(m => selectedLevel.includes(m.level));
    if (selectedMarriageStatus.length) filtered = filtered.filter(m => selectedMarriageStatus.includes(m.marriage_status));

    if (searchText.trim()) {
        const q = searchText.toLowerCase();
        filtered = filtered.filter(m => {
            if (m.name && m.name.toLowerCase().includes(q)) return true;
            if (m.alias && m.alias.toLowerCase().includes(q)) return true;
            if (m.family_name && m.family_name.toLowerCase().includes(q)) return true;
            if (m.kelompok && m.kelompok.toLowerCase().includes(q)) return true;
            if (m.level && m.level.toLowerCase().includes(q)) return true;
            if (m.gender && m.gender.toLowerCase().includes(q)) return true;
            if (m.marriage_status && m.marriage_status.toLowerCase().includes(q)) return true;
            if (m.occupation_status && m.occupation_status.toLowerCase().includes(q)) return true;
            if (m.sambung_ngaji_status && m.sambung_ngaji_status.toLowerCase().includes(q)) return true;
            if (m.date_of_birth && dayjs(m.date_of_birth).format('DD MMMM YYYY').toLowerCase().includes(q)) return true;
            return false;
        });
    }

    filtered.sort((a, b) => compareMembers(a, b, sortConfig));
    return filtered;
}
