import { useEffect, useMemo, useState } from 'react';
import { useFamiliesStore } from '../../store/familiesStore';
import type { UserProfile } from '../../types/auth';
import type { Family, Member } from '../../types/member';
import {
    filterAndSortMembers,
    type DuafaFilter,
    type EducateFilter,
    type MemberSortConfig,
    type MemberStatusFilter,
} from './memberFilters';

const INITIAL_PAGE_SIZE = 15;
const STORAGE_KEY = 'MEMBER_LIST_FILTERS_V1';

function getSavedState<T>(key: string, defaultValue: T): T {
    try {
        const saved = sessionStorage.getItem(STORAGE_KEY);
        if (!saved) return defaultValue;
        const parsed = JSON.parse(saved);
        return parsed[key] !== undefined ? parsed[key] : defaultValue;
    } catch {
        return defaultValue;
    }
}

/**
 * State filter, urutan, dan paginasi daftar anggota (disimpan di sessionStorage),
 * beserta daftar keluarga yang dipakai filter Kelompok dan Kepala Keluarga.
 */
export function useMemberFilters(members: Member[], profile: UserProfile | null) {
    const [searchText, setSearchText] = useState(() => getSavedState('searchText', ''));
    const [debouncedSearchText, setDebouncedSearchText] = useState(searchText);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearchText(searchText);
        }, 250);
        return () => clearTimeout(timer);
    }, [searchText]);
    const [currentPage, setCurrentPage] = useState(() => getSavedState('currentPage', 1));
    const [pageSize, setPageSize] = useState(() => getSavedState('pageSize', INITIAL_PAGE_SIZE));

    // Filters
    const [selectedGender, setSelectedGender] = useState<string[]>(() => getSavedState('selectedGender', []));
    const [selectedLevel, setSelectedLevel] = useState<string[]>(() => getSavedState('selectedLevel', []));
    const [selectedMarriageStatus, setSelectedMarriageStatus] = useState<string[]>(() => getSavedState('selectedMarriageStatus', []));
    const [memberStatus, setMemberStatus] = useState<MemberStatusFilter>(() => getSavedState('memberStatus', 'Aktif'));

    // Family Filter
    const [selectedFamily, setSelectedFamily] = useState<string>(() => getSavedState('selectedFamily', ''));
    const [familySearchKeyword, setFamilySearchKeyword] = useState(() => getSavedState('familySearchKeyword', ''));

    // Kelompok Filter
    const [selectedKelompok, setSelectedKelompok] = useState<string>(() => getSavedState('selectedKelompok', ''));

    // Educate Filter
    const [educateFilter, setEducateFilter] = useState<EducateFilter>(() => getSavedState('educateFilter', 'Semua'));

    // Duafa Filter
    const [duafaFilter, setDuafaFilter] = useState<DuafaFilter>(() => getSavedState('duafaFilter', 'Semua'));

    // Data State: families dari store (ter-cache, tidak re-fetch tiap navigasi)
    const { families: familiesFromStore, fetchFamilies } = useFamiliesStore();
    const listFamily: Family[] = familiesFromStore;

    useEffect(() => {
        if (profile) fetchFamilies(profile);
    }, [profile, fetchFamilies]);

    // Sorting
    const [sortConfig, setSortConfig] = useState<MemberSortConfig>({ key: 'order', direction: 'asc' });

    // --- Effects: Simpan filter ke sessionStorage ---
    useEffect(() => {
        const filtersToSave = {
            searchText,
            currentPage,
            pageSize,
            selectedGender,
            selectedLevel,
            selectedMarriageStatus,
            memberStatus,
            selectedFamily,
            familySearchKeyword,
            selectedKelompok,
            educateFilter,
            duafaFilter
        };
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(filtersToSave));
    }, [searchText, currentPage, pageSize, selectedGender, selectedLevel, selectedMarriageStatus, memberStatus, selectedFamily, familySearchKeyword, selectedKelompok, educateFilter, duafaFilter]);

    // Filter Logic
    const processedMembers = useMemo(() => filterAndSortMembers(members, listFamily, {
        searchText: debouncedSearchText,
        memberStatus,
        educateFilter,
        duafaFilter,
        selectedFamily,
        selectedKelompok,
        selectedGender,
        selectedLevel,
        selectedMarriageStatus,
        sortConfig,
    }), [members, debouncedSearchText, memberStatus, selectedGender, selectedLevel, selectedMarriageStatus, sortConfig, selectedFamily, selectedKelompok, listFamily, educateFilter, duafaFilter]);

    const paginatedMembers = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return processedMembers.slice(start, start + pageSize);
    }, [processedMembers, currentPage, pageSize]);

    const totalPages = Math.ceil(processedMembers.length / pageSize);

    const hasActiveFilters = Boolean(selectedGender.length || selectedLevel.length || selectedMarriageStatus.length || memberStatus !== 'Aktif' || selectedFamily || educateFilter !== 'Semua' || duafaFilter !== 'Semua');

    const handleSearchChange = (value: string) => {
        setSearchText(value);
        setCurrentPage(1);
    };

    const handlePageSizeChange = (size: number) => {
        setPageSize(size);
        setCurrentPage(1);
    };

    const goToPreviousPage = () => setCurrentPage(p => Math.max(1, p - 1));
    const goToNextPage = () => setCurrentPage(p => Math.min(totalPages, p + 1));

    const handleResetFilter = () => {
        setSelectedGender([]);
        setSelectedLevel([]);
        setSelectedMarriageStatus([]);
        setMemberStatus('Aktif');
        setSelectedFamily('');
        setFamilySearchKeyword('');
        setSelectedKelompok('');
        setEducateFilter('Semua');
        setDuafaFilter('Semua');
        setSearchText('');
        setCurrentPage(1);
        sessionStorage.removeItem(STORAGE_KEY);
    };

    const handleSort = (key: keyof Member) => {
        setSortConfig(current => ({
            key,
            direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
        }));
    };

    return {
        families: listFamily,
        searchText,
        handleSearchChange,
        currentPage,
        pageSize,
        totalPages,
        handlePageSizeChange,
        goToPreviousPage,
        goToNextPage,
        selectedGender,
        setSelectedGender,
        selectedLevel,
        setSelectedLevel,
        memberStatus,
        setMemberStatus,
        selectedFamily,
        setSelectedFamily,
        familySearchKeyword,
        setFamilySearchKeyword,
        selectedKelompok,
        setSelectedKelompok,
        educateFilter,
        setEducateFilter,
        duafaFilter,
        setDuafaFilter,
        hasActiveFilters,
        handleResetFilter,
        sortConfig,
        handleSort,
        processedMembers,
        paginatedMembers,
    };
}
