import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import { saveAs } from 'file-saver';
import { doc, deleteDoc, writeBatch, collection } from 'firebase/firestore';
import { db } from '../firebase/client';
import { useAuth } from '../contexts/auth';
import toast from 'react-hot-toast';
import {
    Search,
    Plus,
    RefreshCw,
    Filter,
    Download,
    Upload,
    Edit,
    Trash2,
    ChevronLeft,
    ChevronRight,
    ArrowUpDown,
    ArrowUp,
    ArrowDown,
    X,
    Check,
    Share2
} from 'lucide-react';

import { type Family, type Member } from '../types/Member';
import { useFamiliesStore } from '../store/familiesStore';
import { logAudit } from '../utils/auditLogger';
import { useMembersStore, useRoleMembersStore } from '../store/membersStore';
import { getErrorMessage } from '../lib/errors';
import ConfirmDeleteModal from './ConfirmDeleteModal';
import { buildMemberMatchKey, formatAge, parseExcelDate, sanitizeExcelInput } from '../utils/formatters';
import { hasGroupScopedAccess } from '../types/auth';

dayjs.locale('id');

const INITIAL_PAGE_SIZE = 15;
const STORAGE_KEY = 'MEMBER_LIST_FILTERS_V1';

type Props = {
    loading?: boolean;
    members: Member[];
    refreshMembers: () => void;
};

type MemberStatusFilter = 'Aktif' | 'Tidak Aktif' | 'Semua';
type EducateFilter = 'Semua' | 'Jamaah' | 'Binaan';
type DuafaFilter = 'Semua' | 'Duafa' | 'Bukan Duafa';
type ExcelCell = string | number | boolean | null | undefined;
type ExcelRow = ExcelCell[];

const EXPORT_COLUMNS = [
    { key: 'number', label: 'No', width: 8, getValue: (_member: Member, index: number) => index + 1 },
    { key: 'alias', label: 'Nama Panggilan', width: 25, getValue: (member: Member) => sanitizeExcelInput(member.alias || member.name) },
    { key: 'name', label: 'Nama Asli', width: 30, getValue: (member: Member) => sanitizeExcelInput(member.name) },
    { key: 'family', label: 'Nama Keluarga', width: 28, getValue: (member: Member) => sanitizeExcelInput(member.family_name || 'Tanpa Keluarga') },
    { key: 'kelompok', label: 'Kelompok', width: 16, getValue: (member: Member) => sanitizeExcelInput(member.kelompok) },
    { key: 'level', label: 'Jenjang', width: 16, getValue: (member: Member) => sanitizeExcelInput(member.level) },
    { key: 'gender', label: 'Gender', width: 16, getValue: (member: Member) => sanitizeExcelInput(member.gender) },
    { key: 'age', label: 'Umur', width: 16, getValue: (member: Member) => formatAge(member.date_of_birth) },
    { key: 'date_of_birth', label: 'Tgl Lahir', width: 16, getValue: (member: Member) => member.date_of_birth ? dayjs(member.date_of_birth).format('DD MMM YYYY') : '-' },
    { key: 'marriage_status', label: 'Status Nikah', width: 18, getValue: (member: Member) => sanitizeExcelInput(member.marriage_status) },
    { key: 'active', label: 'Status Keaktifan', width: 18, getValue: (member: Member) => member.is_active ? 'Aktif' : 'Non-Aktif' },
    { key: 'educate', label: 'Status Binaan', width: 16, getValue: (member: Member) => member.is_educate ? 'Binaan' : 'Jamaah' },
    { key: 'duafa', label: 'Status Duafa', width: 16, getValue: (member: Member) => member.is_duafa ? 'Duafa' : 'Bukan Duafa' },
    { key: 'occupation_status', label: 'Status Pekerjaan', width: 22, getValue: (member: Member) => sanitizeExcelInput(member.occupation_status) },
    { key: 'sambung_ngaji_status', label: 'Status Sambung Ngaji', width: 24, getValue: (member: Member) => sanitizeExcelInput(member.sambung_ngaji_status) },
    { key: 'order', label: 'No Urut', width: 10, getValue: (member: Member) => member.order ?? '' },
    // ID tetap jamaah (tidak berubah walau nama diganti). Dipakai aplikasi absensi
    // untuk mencocokkan data saat impor ulang.
    { key: 'uuid', label: 'ID Sensus', width: 38, getValue: (member: Member) => member.uuid },
] satisfies { key: string; label: string; width: number; getValue: (member: Member, index: number) => ExcelCell }[];

type ExportColumnKey = (typeof EXPORT_COLUMNS)[number]['key'];

const Badge = ({ children, color }: { children: React.ReactNode, color: 'green' | 'red' | 'gray' | 'blue' }) => {
    const colors = {
        green: 'bg-emerald-100 text-emerald-700 border-emerald-200',
        red: 'bg-rose-100 text-rose-700 border-rose-200',
        gray: 'bg-slate-100 text-slate-600 border-slate-200',
        blue: 'bg-blue-100 text-blue-700 border-blue-200',
    };
    return (
        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${colors[color]}`}>
            {children}
        </span>
    );
};

export default function MemberList({ loading, members, refreshMembers }: Props) {
    const navigate = useNavigate();
    const { profile } = useAuth();

    // --- Helper Load State ---
    const getSavedState = <T,>(key: string, defaultValue: T): T => {
        try {
            const saved = sessionStorage.getItem(STORAGE_KEY);
            if (!saved) return defaultValue;
            const parsed = JSON.parse(saved);
            return parsed[key] !== undefined ? parsed[key] : defaultValue;
        } catch {
            return defaultValue;
        }
    };

    // --- State ---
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
    const loadingFamily = false;

    useEffect(() => {
        if (profile) fetchFamilies(profile);
    }, [profile, fetchFamilies]);

    // UI Toggles
    const [isFamilyDropdownOpen, setIsFamilyDropdownOpen] = useState(false);
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const [isExportModalOpen, setIsExportModalOpen] = useState(false);
    const [selectedExportColumns, setSelectedExportColumns] = useState<ExportColumnKey[]>(() =>
        EXPORT_COLUMNS.map((column) => column.key)
    );
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [isImporting, setIsImporting] = useState(false);
    const [memberToDelete, setMemberToDelete] = useState<Member | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [rollbackCandidates, setRollbackCandidates] = useState<Member[] | null>(null);
    const [isRollingBack, setIsRollingBack] = useState(false);

    // Sorting
    const [sortConfig, setSortConfig] = useState<{ key: keyof Member | 'actions'; direction: 'asc' | 'desc' }>({ key: 'order', direction: 'asc' });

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

    const highlightMatch = (text: string | number | null, search: string) => {
        const source = String(text ?? '');
        if (!search) return source;
        const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`(${escapedSearch})`, 'gi');
        const parts = source.split(regex);
        return (
            <>
                {parts.map((part, i) =>
                    part.toLowerCase() === search.toLowerCase() ? (
                        <span key={i} className="bg-yellow-200 text-slate-900 rounded-sm px-0.5">{part}</span>
                    ) : (
                        <span key={i}>{part}</span>
                    )
                )}
            </>
        );
    };

    // Filter Logic
    const processedMembers = useMemo(() => {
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
            const allowedFamilyNames = listFamily.filter(f => f.kelompok === selectedKelompok).map(f => f.name);
            filtered = filtered.filter(m => m.kelompok === selectedKelompok || allowedFamilyNames.includes(m.family_name || ''));
        }

        if (selectedGender.length) filtered = filtered.filter(m => selectedGender.includes(m.gender));
        if (selectedLevel.length) filtered = filtered.filter(m => selectedLevel.includes(m.level));
        if (selectedMarriageStatus.length) filtered = filtered.filter(m => selectedMarriageStatus.includes(m.marriage_status));

        if (debouncedSearchText.trim()) {
            const q = debouncedSearchText.toLowerCase();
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

        filtered.sort((a, b) => {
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
        });
        return filtered;
    }, [members, debouncedSearchText, memberStatus, selectedGender, selectedLevel, selectedMarriageStatus, sortConfig, selectedFamily, selectedKelompok, listFamily, educateFilter, duafaFilter]);

    const paginatedMembers = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return processedMembers.slice(start, start + pageSize);
    }, [processedMembers, currentPage, pageSize]);

    const totalPages = Math.ceil(processedMembers.length / pageSize);

    const filteredFamilyOptions = listFamily.filter(f =>
        f.name.toLowerCase().includes(familySearchKeyword.toLowerCase())
    );

    // --- Actions ---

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

    const handleDelete = (member: Member) => {
        setMemberToDelete(member);
    };

    const handleConfirmDelete = async () => {
        if (!memberToDelete) return;
        setIsDeleting(true);
        const toastId = toast.loading('Menghapus data...');
        try {
            await deleteDoc(doc(db, 'sensus', memberToDelete.uuid));
            await logAudit('DELETE', 'MEMBER', memberToDelete.uuid, memberToDelete.name, profile, null, `Menghapus anggota: ${memberToDelete.name}`);

            useMembersStore.getState().invalidate();
            useRoleMembersStore.getState().invalidate();

            toast.success('Data berhasil dihapus', { id: toastId });
            setMemberToDelete(null);
            refreshMembers();
        } catch (error: unknown) {
            toast.error(`Gagal: ${getErrorMessage(error)}`, { id: toastId });
        } finally {
            setIsDeleting(false);
        }
    };

    // --- ADVANCED EXCEL EXPORT (GROUPED BY FAMILY WITH OPTIONS) ---
    const handleExportExcel = async (
        exportType: 'simple' | 'full' | 'custom' = 'simple',
        customColumnKeys: ExportColumnKey[] = selectedExportColumns
    ) => {
        const customColumns = EXPORT_COLUMNS.filter((column) => customColumnKeys.includes(column.key));
        if (exportType === 'custom' && customColumns.length === 0) {
            toast.error('Pilih minimal satu kolom untuk diekspor.');
            return;
        }

        setIsExportModalOpen(false);
        const toastId = toast.loading('Menyiapkan file Excel...');

        try {
            const XLSX = await import('xlsx');

            // 1. Grouping Data berdasarkan Nama Keluarga
            const groupedData: Record<string, Member[]> = {};

        // Kita copy dulu dan sort berdasarkan Nama Keluarga biar rapi urutan groupnya
        const sortedForExcel = [...processedMembers].sort((a, b) =>
            (a.family_name || 'ZZZ').localeCompare(b.family_name || 'ZZZ')
        );

        sortedForExcel.forEach((member) => {
            const familyName = member.family_name || 'Tanpa Keluarga';
            if (!groupedData[familyName]) {
                groupedData[familyName] = [];
            }
            groupedData[familyName].push(member);
        });

        // 2. Membentuk Struktur Baris Excel (Array of Arrays)
        const excelRows: ExcelRow[] = [];

        if (exportType === 'simple') {
            const tableHeaders = ['No', 'Nama Panggilan', 'Nama Asli'];
            excelRows.push(tableHeaders);

            const sortedForExcel = [...processedMembers].sort((a, b) => {
                const orderDiff = (a.order || 999) - (b.order || 999);
                if (orderDiff !== 0) return orderDiff;
                const nameA = (a.alias || a.name || '').trim();
                const nameB = (b.alias || b.name || '').trim();
                return nameA.localeCompare(nameB, 'id', { sensitivity: 'base' });
            });

            sortedForExcel.forEach((row, index) => {
                excelRows.push([
                    index + 1,
                    row.alias || row.name,
                    row.name
                ]);
            });
        } else if (exportType === 'full') {
            const tableHeaders = [
                'No', 'Nama Panggilan', 'Nama Asli', 'Jenjang',
                'Gender', 'Umur', 'Tgl Lahir', 'Status Nikah', 'Status Keaktifan'
            ];

            Object.keys(groupedData).forEach((family) => {
                excelRows.push([`KELUARGA: ${family.toUpperCase()}`]);
                excelRows.push(tableHeaders);

                const familyMembers = groupedData[family].sort((a, b) => (a.order || 999) - (b.order || 999));

                familyMembers.forEach((row, index) => {
                    excelRows.push([
                        index + 1,
                        row.alias || row.name,
                        row.name,
                        row.level,
                        row.gender,
                        formatAge(row.date_of_birth),
                        row.date_of_birth ? dayjs(row.date_of_birth).format('DD MMM YYYY') : '-',
                        row.marriage_status,
                        row.is_active ? 'Aktif' : 'Non-Aktif'
                    ]);
                });

                excelRows.push(['']);
                excelRows.push(['']);
            });
        } else {
            excelRows.push(customColumns.map((column) => column.label));

            processedMembers.forEach((row, index) => {
                excelRows.push(customColumns.map((column) => column.getValue(row, index)));
            });
        }

        // 3. Buat Worksheet dari Array of Arrays
        const ws = XLSX.utils.aoa_to_sheet(excelRows);

        // 4. Atur lebar kolom
        if (exportType === 'simple') {
            ws['!cols'] = [
                { wch: 8 },  // No
                { wch: 25 }, // Nama Panggilan
                { wch: 35 }, // Nama Asli
            ];
        } else if (exportType === 'full') {
            ws['!cols'] = [
                { wch: 5 },  // No
                { wch: 20 }, // Nama Panggilan
                { wch: 30 }, // Nama Asli
                { wch: 10 }, // Jenjang
                { wch: 15 }, // Gender
                { wch: 10 }, // Umur
                { wch: 15 }, // Tgl Lahir
                { wch: 15 }, // Status Nikah
                { wch: 15 }, // Status
            ];
        } else {
            ws['!cols'] = customColumns.map((column) => ({ wch: column.width }));
        }

        const wb = XLSX.utils.book_new();
        const sheetName = exportType === 'simple' ? 'Urutan & Nama' : exportType === 'full' ? 'Data Per Keluarga' : 'Kolom Pilihan';
        XLSX.utils.book_append_sheet(wb, ws, sheetName);

        // 5. Download File
        const exportLabel = exportType === 'simple' ? 'Simple' : exportType === 'full' ? 'Lengkap' : 'Custom';
        const fileName = `Data_Jamaah_${exportLabel}_${dayjs().format('DD-MM-YYYY')}.xlsx`;
        const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        saveAs(new Blob([excelBuffer], { type: 'application/octet-stream' }), fileName);

        if (profile) {
            await logAudit(
                'EXPORT',
                'MEMBER',
                'ALL',
                `Export Excel (${exportLabel})`,
                profile,
                null,
                `Mengekspor ${processedMembers.length} data anggota ke Excel (${exportLabel}${exportType === 'custom' ? `: ${customColumns.map((column) => column.label).join(', ')}` : ''})`
            );
        }

        toast.success('File Excel berhasil diunduh', { id: toastId });
        } catch (error: unknown) {
            toast.error(`Gagal ekspor: ${getErrorMessage(error)}`, { id: toastId });
        }
    };

    // --- NEW: EXCEL IMPORT ---
    const handleDownloadTemplate = async () => {
        try {
            const XLSX = await import('xlsx');
            const headers = [
                'Nama Keluarga', 'Nama Asli', 'Nama Panggilan', 'Jenis Kelamin',
                'Tgl Lahir (YYYY-MM-DD)', 'Jenjang', 'Status Nikah', 'Status Aktif', 'No Urut'
            ];

            const sampleData = [
                ['KELUARGA BUDI', 'Budi Santoso', 'Budi', 'Laki - Laki', '1980-05-15', 'Dewasa', 'Menikah', 'Aktif', 1],
                ['KELUARGA BUDI', 'Siti Aminah', 'Siti', 'Perempuan', '1985-08-20', 'Dewasa', 'Menikah', 'Aktif', 2],
                ['KELUARGA BUDI', 'Joko Anwar', 'Joko', 'Laki - Laki', '2010-02-10', 'Remaja', 'Belum Menikah', 'Aktif', 3]
            ];

            const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleData]);

            ws['!cols'] = [
                { wch: 25 }, // Nama Keluarga
                { wch: 30 }, // Nama Asli
                { wch: 20 }, // Nama Panggilan
                { wch: 15 }, // Jenis Kelamin
                { wch: 25 }, // Tgl Lahir
                { wch: 15 }, // Jenjang
                { wch: 15 }, // Status Nikah
                { wch: 15 }, // Status Aktif
                { wch: 10 }, // No Urut
            ];

            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Template Import');

            const fileName = 'Template_Import_Jamaah.xlsx';
            const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
            saveAs(new Blob([excelBuffer], { type: 'application/octet-stream' }), fileName);
            toast.success('Template berhasil diunduh');
        } catch (error: unknown) {
            toast.error(`Gagal mengunduh template: ${getErrorMessage(error)}`);
        }
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsImporting(true);
        const toastId = toast.loading('Memproses file Excel...');

        try {
            const XLSX = await import('xlsx');
            const data = await file.arrayBuffer();
            const workbook = XLSX.read(data);
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];

            // Definisikan tipe untuk row JSON
            const jsonData = XLSX.utils.sheet_to_json<ExcelRow>(worksheet, { header: 1 });

            // Cari header text row index
            let headerRowIndex = -1;
            for (let i = 0; i < jsonData.length; i++) {
                if (jsonData[i] && jsonData[i].includes('Nama Keluarga')) {
                    headerRowIndex = i;
                    break;
                }
            }

            if (headerRowIndex === -1) {
                throw new Error('Format template tidak valid. Pastikan menggunakan file template yang benar.');
            }

            // Mapping column indices
            const headers = jsonData[headerRowIndex].map((value) => String(value ?? ''));
            const getColIndex = (name: string) => headers.findIndex(h => typeof h === 'string' && h.includes(name));

            const colFamily = getColIndex('Nama Keluarga');
            const colName = getColIndex('Nama Asli');
            const colKelompok = getColIndex('Kelompok');
            const colAlias = getColIndex('Nama Panggilan');
            const colGender = getColIndex('Jenis Kelamin');
            const colDob = getColIndex('Tgl Lahir');
            const colLevel = getColIndex('Jenjang');
            const colMarriage = getColIndex('Status Nikah');
            const colActive = getColIndex('Status Aktif');
            const colOrder = getColIndex('No Urut');

            if (colFamily === -1 || colName === -1) {
                throw new Error('Kolom Nama Keluarga atau Nama Asli tidak ditemukan di tabel.');
            }

            const recordsToImport = [];
            const unknownFamilies = new Set<string>();
            const invalidDateRows: string[] = [];
            const missingKelompokRows: string[] = [];
            const duplicateRows: string[] = [];
            const existingMemberKeys = new Set(
                members.map(m => buildMemberMatchKey(m.name, m.family_name, m.date_of_birth)),
            );
            const scopedKelompok = hasGroupScopedAccess(profile) ? profile?.kelompok ?? '' : '';

            for (let i = headerRowIndex + 1; i < jsonData.length; i++) {
                const row = jsonData[i];
                if (!row || row.length === 0 || !row[colName]) continue;
                const excelRowNumber = String(i + 1);

                const familyName = row[colFamily]?.toString().trim() || '';
                const rowKelompok = colKelompok !== -1 ? sanitizeExcelInput(row[colKelompok]) : '';
                const familyObj = familyName
                    ? listFamily.find(f =>
                        f.name.toLowerCase() === familyName.toLowerCase()
                        && (!rowKelompok || f.kelompok === rowKelompok))
                    : undefined;

                if (!familyObj) {
                    unknownFamilies.add(familyName || '(Kosong)');
                }

                // Sel kosong disimpan kosong (bukan tanggal hari ini); format
                // yang tidak dikenali ditolak supaya umur tidak jadi "NaN".
                const dobStr = colDob !== -1 ? parseExcelDate(row[colDob]) : '';
                if (dobStr === null) {
                    invalidDateRows.push(excelRowNumber);
                    continue;
                }

                // Kelompok anggota mengikuti keluarganya (template tidak punya
                // kolom Kelompok); pengurus kelompok selalu ke kelompoknya sendiri.
                const finalKelompok = scopedKelompok || familyObj?.kelompok || rowKelompok;
                if (familyObj && !finalKelompok) {
                    missingKelompokRows.push(excelRowNumber);
                }

                const memberName = sanitizeExcelInput(row[colName]);
                const resolvedFamilyName = familyObj ? familyObj.name : sanitizeExcelInput(familyName);
                const matchKey = buildMemberMatchKey(memberName, resolvedFamilyName, dobStr);
                if (existingMemberKeys.has(matchKey)) {
                    duplicateRows.push(`${excelRowNumber} (${memberName})`);
                    continue;
                }
                existingMemberKeys.add(matchKey);

                const isActiveStr = row[colActive]?.toString().toLowerCase() || '';
                const isActive = isActiveStr === 'aktif' || isActiveStr === 'true' || isActiveStr === '1';

                recordsToImport.push({
                    name: memberName,
                    alias: sanitizeExcelInput(row[colAlias]) || memberName,
                    kelompok: finalKelompok,
                    date_of_birth: dobStr,
                    gender: sanitizeExcelInput(row[colGender]),
                    level: sanitizeExcelInput(row[colLevel]),
                    marriage_status: sanitizeExcelInput(row[colMarriage]),
                    family_id: familyObj ? familyObj.id : null,
                    family_name: resolvedFamilyName,
                    is_active: isActive,
                    is_educate: false,
                    order: parseInt(row[colOrder]?.toString() || '999', 10) || 999,
                    age: formatAge(dobStr),
                    created_at: new Date().toISOString()
                });
            }

            if (invalidDateRows.length > 0) {
                throw new Error(`Format Tgl Lahir tidak dikenali di baris: ${invalidDateRows.join(', ')}. Gunakan YYYY-MM-DD atau DD/MM/YYYY.`);
            }

            if (missingKelompokRows.length > 0) {
                throw new Error(`Keluarga di baris ${missingKelompokRows.join(', ')} belum punya Kelompok. Lengkapi kelompok keluarga tersebut di menu Keluarga.`);
            }

            if (duplicateRows.length > 0) {
                throw new Error(`Data berikut sudah ada di sensus (nama, keluarga, dan tgl lahir sama), jadi tidak diimport ulang:\nBaris ${duplicateRows.join(', ')}\n\nHapus baris tersebut dari file lalu import lagi.`);
            }

            if (recordsToImport.length === 0) {
                throw new Error('Tidak ada data yang ditemukan untuk diimport.');
            }

            if (listFamily.length === 0) {
                throw new Error('Gagal Import: Data Keluarga masih kosong. Silakan tambahkan minimal satu Kepala Keluarga terlebih dahulu di menu Daftar Keluarga.');
            }

            if (unknownFamilies.size > 0) {
                const unknownArr = Array.from(unknownFamilies);
                throw new Error(`Keluarga tidak terdaftar dalam sistem:\n${unknownArr.join(', ')}\n\nSilakan tambahkan nama keluarga ini di sistem terlebih dahulu atau perbaiki penulisannya agar cocok.`);
            }

            toast.loading(`Memasukkan ${recordsToImport.length} data ke database...`, { id: toastId });

            const sensusColRef = collection(db, 'sensus');

            // Firestore max 500 writes per batch. Jika > 500, split
            const chunks = [];
            for (let i = 0; i < recordsToImport.length; i += 450) {
                chunks.push(recordsToImport.slice(i, i + 450));
            }

            for (const chunk of chunks) {
                const chBatch = writeBatch(db);
                for (const record of chunk) {
                    const newRef = doc(sensusColRef);
                    chBatch.set(newRef, record);
                }
                await chBatch.commit();
            }

            useMembersStore.getState().invalidate();
            useRoleMembersStore.getState().invalidate();

            if (profile) {
                await logAudit(
                    'IMPORT',
                    'MEMBER',
                    'BATCH',
                    'Import Excel',
                    profile,
                    null,
                    `Mengimpor ${recordsToImport.length} anggota baru ke database dari file Excel`
                );
            }

            toast.success(`${recordsToImport.length} data berhasil diimport`, { id: toastId });
            setIsImportModalOpen(false);
            refreshMembers();

        } catch (error: unknown) {
            toast.error(`Gagal import: ${getErrorMessage(error)}`, { id: toastId, duration: 8000 });
        } finally {
            setIsImporting(false);
            e.target.value = ''; // Reset file input
        }
    };

    const handleRollbackImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsImporting(true);
        const toastId = toast.loading('Membaca file Excel untuk dibatalkan...');

        try {
            const XLSX = await import('xlsx');
            const data = await file.arrayBuffer();
            const workbook = XLSX.read(data);
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];

            const jsonData = XLSX.utils.sheet_to_json<ExcelRow>(worksheet, { header: 1 });

            let headerRowIndex = -1;
            for (let i = 0; i < jsonData.length; i++) {
                if (jsonData[i] && jsonData[i].includes('Nama Asli')) {
                    headerRowIndex = i;
                    break;
                }
            }

            if (headerRowIndex === -1) {
                throw new Error('Format template tidak valid. Pastikan menggunakan file template yang sama.');
            }

            const headers = jsonData[headerRowIndex].map((value) => String(value ?? ''));
            const getColIndex = (name: string) => headers.findIndex(h => typeof h === 'string' && h.includes(name));
            const colName = getColIndex('Nama Asli');
            const colFamily = getColIndex('Nama Keluarga');
            const colDob = getColIndex('Tgl Lahir');

            if (colName === -1 || colFamily === -1 || colDob === -1) {
                throw new Error('Kolom Nama Keluarga, Nama Asli, atau Tgl Lahir tidak ditemukan. Gunakan file yang sama dengan saat import.');
            }

            // Cocokkan nama + keluarga + tgl lahir, supaya anggota lama yang
            // kebetulan bernama sama tidak ikut terhapus.
            const keysToDelete = new Set<string>();
            for (let i = headerRowIndex + 1; i < jsonData.length; i++) {
                const row = jsonData[i];
                if (!row || row.length === 0 || !row[colName]) continue;
                const dob = parseExcelDate(row[colDob]);
                if (dob === null) continue;
                keysToDelete.add(buildMemberMatchKey(
                    sanitizeExcelInput(row[colName]),
                    row[colFamily]?.toString() ?? '',
                    dob,
                ));
            }

            if (keysToDelete.size === 0) {
                throw new Error('Tidak ada nama yang ditemukan untuk dihapus.');
            }

            const membersToDelete = members.filter(m =>
                keysToDelete.has(buildMemberMatchKey(m.name, m.family_name, m.date_of_birth)));

            if (membersToDelete.length === 0) {
                toast.success('Tidak ada data yang cocok untuk dihapus (Mungkin sudah dihapus).', { id: toastId });
                setIsImportModalOpen(false);
                return;
            }

            toast.dismiss(toastId);
            setIsImportModalOpen(false);
            setRollbackCandidates(membersToDelete);

        } catch (error: unknown) {
            toast.error(`Gagal rollback: ${getErrorMessage(error)}`, { id: toastId, duration: 8000 });
        } finally {
            setIsImporting(false);
            e.target.value = ''; // Reset file input
        }
    };

    const handleConfirmRollback = async () => {
        if (!rollbackCandidates || rollbackCandidates.length === 0) return;
        setIsRollingBack(true);
        const toastId = toast.loading(`Menghapus ${rollbackCandidates.length} data dari database...`);
        try {
            const sensusColRef = collection(db, 'sensus');
            const chunks = [];
            for (let i = 0; i < rollbackCandidates.length; i += 450) {
                chunks.push(rollbackCandidates.slice(i, i + 450));
            }

            for (const chunk of chunks) {
                const chBatch = writeBatch(db);
                for (const record of chunk) {
                    const docRef = doc(sensusColRef, record.uuid);
                    chBatch.delete(docRef);
                }
                await chBatch.commit();
            }

            useMembersStore.getState().invalidate();
            useRoleMembersStore.getState().invalidate();

            if (profile) {
                await logAudit(
                    'DELETE',
                    'MEMBER',
                    'ROLLBACK',
                    'Rollback Import Excel',
                    profile,
                    null,
                    `Membatalkan (rollback) ${rollbackCandidates.length} anggota dari database`
                );
            }

            toast.success(`${rollbackCandidates.length} data berhasil dibatalkan (dihapus)`, { id: toastId });
            setRollbackCandidates(null);
            refreshMembers();
        } catch (error: unknown) {
            toast.error(`Gagal rollback: ${getErrorMessage(error)}`, { id: toastId, duration: 8000 });
        } finally {
            setIsRollingBack(false);
        }
    };

    const handleShare = async () => {
        if (processedMembers.length === 0) {
            toast.error('Tidak ada data untuk dibagikan');
            return;
        }

        const levelTitle = selectedLevel.length > 0 ? ` Jenjang ${selectedLevel.join(', ')}` : '';
        let text = `*Data Jamaah${levelTitle}*\n\n`;

        const groupedData: Record<string, Member[]> = {};
        const sortedForShare = [...processedMembers].sort((a, b) =>
            (a.family_name || 'ZZZ').localeCompare(b.family_name || 'ZZZ')
        );

        sortedForShare.forEach((member) => {
            const familyName = member.family_name || 'Tanpa Keluarga';
            if (!groupedData[familyName]) {
                groupedData[familyName] = [];
            }
            groupedData[familyName].push(member);
        });

        Object.keys(groupedData).forEach((family) => {
            text += `*KELUARGA: ${family.toUpperCase()}*\n`;

            const familyMembers = groupedData[family].sort((a, b) => (a.order || 999) - (b.order || 999));

            familyMembers.forEach((m, i) => {
                const name = m.alias || m.name;
                const level = m.level && m.level !== '-' ? m.level : 'Tanpa Jenjang';
                text += `${i + 1}. ${name} (${level})\n`;
            });
            text += '\n';
        });

        const copyToClipboard = async () => {
            try {
                await navigator.clipboard.writeText(text);
                toast.success('Data berhasil disalin ke clipboard');
            } catch {
                toast.error('Gagal menyalin data');
            }
        };

        try {
            if (navigator.share) {
                await navigator.share({
                    title: 'Data Jamaah',
                    text: text
                });
            } else {
                await copyToClipboard();
            }
        } catch (error) {
            if ((error as Error).name !== 'AbortError') {
                await copyToClipboard();
            }
        }
    };

    const SortIcon = ({ columnKey }: { columnKey: keyof Member }) => {
        if (sortConfig.key !== columnKey) return <ArrowUpDown size={14} className="text-slate-400 opacity-50" />;
        return sortConfig.direction === 'asc'
            ? <ArrowUp size={14} className="text-blue-600" />
            : <ArrowDown size={14} className="text-blue-600" />;
    };

    const isMudaMudi = profile?.status === 4 || profile?.status === 5;
    const isAdminOrSuperAdmin = profile?.status === 0 || profile?.status === 1;

    const tableColumns = useMemo(() => {
        const cols: { label: string; key: keyof Member; width: string }[] = [
            { label: 'Nama Panggilan', key: 'name', width: 'min-w-[200px]' },
            { label: 'Jenjang', key: 'level', width: 'min-w-[120px]' },
            { label: 'Gender', key: 'gender', width: 'min-w-[120px]' },
        ];

        if (isAdminOrSuperAdmin) {
            cols.push({ label: 'Kelompok', key: 'kelompok', width: 'min-w-[130px]' });
        }

        cols.push(
            { label: 'Umur', key: 'age', width: 'w-24' },
            { label: 'Tgl Lahir', key: 'date_of_birth', width: 'min-w-[150px]' }
        );

        if (isMudaMudi) {
            cols.push(
                { label: 'Status Pekerjaan', key: 'occupation_status', width: 'min-w-[160px]' },
                { label: 'Sambung Ngaji', key: 'sambung_ngaji_status', width: 'min-w-[160px]' }
            );
        } else {
            cols.push(
                { label: 'Status Nikah', key: 'marriage_status', width: 'min-w-[140px]' }
            );
        }

        cols.push({ label: 'Keluarga', key: 'family_name', width: 'min-w-[120px]' });

        if (!isMudaMudi) {
            cols.push({ label: 'No', key: 'order', width: 'w-16' });
        }

        return cols;
    }, [isAdminOrSuperAdmin, isMudaMudi]);

    return (
        <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8 font-sans text-slate-900">

            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Database Anggota</h1>
                    <p className="text-sm text-slate-500 mt-1">Kelola data sensus jamaah secara terpusat.</p>
                </div>
                <div className="flex gap-3 w-full sm:w-auto">
                    <button
                        onClick={() => { refreshMembers(); toast.success('Data diperbarui'); }}
                        className="p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 transition-all shadow-sm"
                        title="Refresh Data"
                    >
                        <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                    </button>
                    <button
                        onClick={() => navigate('/members/new')}
                        className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 shadow-md shadow-blue-200 transition-all"
                    >
                        <Plus size={18} /> Tambah Anggota
                    </button>
                </div>
            </div>

            {/* Toolbar */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm mb-6 flex flex-col md:flex-row gap-4 justify-between items-center">
                <div className="relative w-full md:w-96">
                    <input
                        type="text"
                        placeholder="Cari nama, keluarga, dll..."
                        value={searchText}
                        onChange={(e) => {
                            setSearchText(e.target.value);
                            setCurrentPage(1);
                        }}
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                    />
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    {searchText && (
                        <button
                            onClick={() => {
                                setSearchText('');
                                setCurrentPage(1);
                            }}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 transition-colors"
                            title="Hapus pencarian"
                            type="button"
                        >
                            <X size={15} />
                        </button>
                    )}
                </div>

                <div className="flex gap-2 w-full md:w-auto">
                    <button
                        onClick={() => setIsFilterOpen(true)}
                        className={`flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 border rounded-xl font-medium transition-all flex-1 md:flex-none
                            ${(selectedGender.length || selectedLevel.length || selectedMarriageStatus.length || memberStatus !== 'Aktif' || selectedFamily || educateFilter !== 'Semua' || duafaFilter !== 'Semua')
                                ? 'bg-blue-50 border-blue-200 text-blue-700'
                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                    >
                        <Filter size={18} />
                        <span className="hidden sm:inline">Filter</span>
                        {(selectedGender.length || selectedLevel.length || selectedMarriageStatus.length || memberStatus !== 'Aktif' || selectedFamily || educateFilter !== 'Semua' || duafaFilter !== 'Semua')
                            ? <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold sm:hidden">!</span>
                            : null}
                    </button>
                    <button
                        onClick={handleShare}
                        className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 bg-blue-50 border border-blue-100 text-blue-700 rounded-xl font-medium hover:bg-blue-100 transition-all flex-1 md:flex-none"
                    >
                        <Share2 size={18} />
                        <span className="hidden sm:inline">Bagikan</span>
                    </button>
                    <button
                        onClick={() => setIsExportModalOpen(true)}
                        className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 bg-emerald-50 border border-emerald-100 text-emerald-700 rounded-xl font-medium hover:bg-emerald-100 transition-all flex-1 md:flex-none"
                    >
                        <Download size={18} />
                        <span className="hidden sm:inline">Excel</span>
                    </button>
                    <button
                        onClick={() => setIsImportModalOpen(true)}
                        className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 bg-blue-50 border border-blue-100 text-blue-700 rounded-xl font-medium hover:bg-blue-100 transition-all flex-1 md:flex-none"
                    >
                        <Upload size={18} />
                        <span className="hidden sm:inline">Import</span>
                    </button>
                </div>
            </div>

            {/* Table */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 font-semibold">
                                {tableColumns.map((col) => (
                                    <th
                                        key={col.key}
                                        className={`px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors ${col.width}`}
                                        onClick={() => handleSort(col.key)}
                                    >
                                        <div className="flex items-center gap-2">
                                            {col.label}
                                            <SortIcon columnKey={col.key} />
                                        </div>
                                    </th>
                                ))}
                                <th className="px-6 py-4 text-center w-24 sticky right-0 bg-slate-50 z-20 shadow-[-5px_0_10px_-5px_rgba(0,0,0,0.05)]">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="text-sm text-slate-700 divide-y divide-slate-100">
                            {paginatedMembers.length > 0 ? paginatedMembers.map((row) => (
                                <tr
                                    key={row.uuid}
                                    className="hover:bg-blue-50 transition-colors cursor-pointer group"
                                    onClick={() => navigate(`/members/${row.uuid}`)}
                                >
                                    <td className="px-6 py-4 font-medium text-slate-900">
                                        {highlightMatch(row.alias || row.name, searchText)}
                                        {row.alias && row.alias !== row.name && (
                                            <div className="text-xs text-slate-400 font-normal mt-0.5">{row.name}</div>
                                        )}
                                        {!row.is_active && <span className="ml-2 text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded border border-red-200">NON-AKTIF</span>}
                                        {row.is_educate && <span className="ml-2 text-[10px] bg-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded border border-indigo-200 uppercase">Binaan</span>}
                                        {row.is_duafa && <span className="ml-2 text-[10px] bg-rose-100 text-rose-600 px-1.5 py-0.5 rounded border border-rose-200 uppercase font-semibold">Duafa</span>}
                                    </td>
                                    <td className="px-6 py-4"><Badge color="blue">{row.level}</Badge></td>
                                    <td className="px-6 py-4">{row.gender}</td>
                                    {isAdminOrSuperAdmin && (
                                        <td className="px-6 py-4">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                                {highlightMatch(row.kelompok || '-', searchText)}
                                            </span>
                                        </td>
                                    )}
                                    <td className="px-6 py-4 font-medium">{formatAge(row.date_of_birth)}</td>
                                    <td className="px-6 py-4 text-slate-500">
                                        {row.date_of_birth ? dayjs(row.date_of_birth).format('DD MMM YYYY') : '-'}
                                    </td>
                                    {isMudaMudi ? (
                                        <>
                                            <td className="px-6 py-4 text-slate-600">{row.occupation_status || <span className="text-slate-300">-</span>}</td>
                                            <td className="px-6 py-4 text-slate-600">{row.sambung_ngaji_status || <span className="text-slate-300">-</span>}</td>
                                        </>
                                    ) : (
                                        <>
                                            <td className="px-6 py-4">{row.marriage_status}</td>
                                        </>
                                    )}
                                    <td className="px-6 py-4 text-slate-500">{highlightMatch(row.family_name, searchText)}</td>
                                    {!isMudaMudi && (
                                        <td className="px-6 py-4 text-slate-400 font-mono text-xs">#{row.order}</td>
                                    )}

                                    <td
                                        className="px-6 py-4 text-center sticky right-0 z-20 bg-white group-hover:bg-blue-50 shadow-[-5px_0_10px_-5px_rgba(0,0,0,0.05)]"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <div className="flex justify-center gap-1">
                                            <button
                                                onClick={() => navigate(`/members/${row.uuid}/edit`)}
                                                className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-white rounded-lg transition-colors"
                                                title="Edit"
                                            >
                                                <Edit size={16} />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(row)}
                                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-white rounded-lg transition-colors"
                                                title="Hapus"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={tableColumns.length + 1} className="px-6 py-12 text-center text-slate-500">
                                        <div className="flex flex-col items-center gap-2">
                                            <Search size={32} className="text-slate-300 mb-2" />
                                            <p className="font-medium">Data tidak ditemukan</p>
                                            <p className="text-xs">Coba ubah kata kunci atau filter pencarian Anda.</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="bg-white border-t border-slate-200 px-6 py-4 flex flex-col sm:flex-row justify-between items-center gap-4">
                    <span className="text-sm text-slate-500">
                        Menampilkan <span className="font-bold text-slate-800">{paginatedMembers.length}</span> dari <span className="font-bold text-slate-800">{processedMembers.length}</span> data
                    </span>

                    <div className="flex items-center gap-3">
                        <div className="relative">
                            <select
                                value={pageSize}
                                onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                                className="appearance-none bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-lg pl-3 pr-8 py-2 outline-none focus:border-blue-500 cursor-pointer"
                            >
                                <option value={15}>15 baris</option>
                                <option value={30}>30 baris</option>
                                <option value={50}>50 baris</option>
                                <option value={100}>100 baris</option>
                            </select>
                            <ArrowUpDown className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={14} />
                        </div>

                        <div className="flex items-center rounded-lg border border-slate-200 overflow-hidden shadow-sm">
                            <button
                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                disabled={currentPage === 1}
                                className="px-3 py-2 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed border-r border-slate-200 text-slate-600 transition-colors"
                            >
                                <ChevronLeft size={18} />
                            </button>
                            <div className="px-4 py-2 bg-white text-sm font-semibold text-slate-700 min-w-[80px] text-center">
                                {currentPage} / {totalPages || 1}
                            </div>
                            <button
                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                disabled={currentPage === totalPages || totalPages === 0}
                                className="px-3 py-2 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed border-l border-slate-200 text-slate-600 transition-colors"
                            >
                                <ChevronRight size={18} />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* --- FILTER MODAL (Tailwind) --- */}
            {isFilterOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in">
                    <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">

                        <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 shrink-0">
                            <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2"><Filter size={18} className="text-blue-600" /> Filter Data</h3>
                            <button onClick={() => setIsFilterOpen(false)} className="text-slate-400 hover:text-red-500 transition-colors"><X size={20} /></button>
                        </div>

                        <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar">

                            {/* 1. Status Keaktifan */}
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-2">Status Keaktifan</label>
                                <div className="relative">
                                    <select
                                        value={memberStatus}
                                        onChange={(e) => setMemberStatus(e.target.value as MemberStatusFilter)}
                                        className="w-full pl-4 pr-10 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none bg-white appearance-none cursor-pointer text-slate-700"
                                    >
                                        <option value="Aktif">Aktif Saja</option>
                                        <option value="Tidak Aktif">Tidak Aktif Saja</option>
                                        <option value="Semua">Semua Data</option>
                                    </select>
                                    <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none rotate-90" size={18} />
                                </div>
                            </div>

                            {/* Status Binaan */}
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-2">Jenis Anggota</label>
                                <div className="relative">
                                    <select
                                        value={educateFilter}
                                        onChange={(e) => setEducateFilter(e.target.value as EducateFilter)}
                                        className="w-full pl-4 pr-10 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none bg-white appearance-none cursor-pointer text-slate-700"
                                    >
                                        <option value="Semua">Semua (Jamaah & Binaan)</option>
                                        <option value="Jamaah">Jamaah Saja (Bukan Binaan)</option>
                                        <option value="Binaan">Binaan Saja</option>
                                    </select>
                                    <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none rotate-90" size={18} />
                                </div>
                            </div>

                            {/* Status Duafa */}
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-2">Status Duafa</label>
                                <div className="relative">
                                    <select
                                        value={duafaFilter}
                                        onChange={(e) => setDuafaFilter(e.target.value as DuafaFilter)}
                                        className="w-full pl-4 pr-10 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none bg-white appearance-none cursor-pointer text-slate-700"
                                    >
                                        <option value="Semua">Semua (Duafa & Non-Duafa)</option>
                                        <option value="Duafa">Duafa Saja</option>
                                        <option value="Bukan Duafa">Bukan Duafa Saja</option>
                                    </select>
                                    <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none rotate-90" size={18} />
                                </div>
                            </div>

                            {/* Kelompok Filter (Hanya tampil jika bukan admin kelompok) */}
                            {!hasGroupScopedAccess(profile) && (
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-2">Kelompok</label>
                                    <div className="relative">
                                        <select
                                            value={selectedKelompok}
                                            onChange={(e) => setSelectedKelompok(e.target.value)}
                                            className="w-full pl-4 pr-10 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none bg-white appearance-none cursor-pointer text-slate-700"
                                        >
                                            <option value="">Semua Kelompok</option>
                                            {Array.from(new Set(listFamily.map(f => f.kelompok))).filter(Boolean).sort().map(kelompok => (
                                                <option key={kelompok} value={kelompok}>{kelompok}</option>
                                            ))}
                                        </select>
                                        <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none rotate-90" size={18} />
                                    </div>
                                </div>
                            )}

                            {/* 2. Kepala Keluarga (Searchable / Combobox) */}
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-2">Kepala Keluarga</label>
                                <div className="relative">
                                    {isFamilyDropdownOpen && (
                                        <div
                                            className="fixed inset-0 z-10"
                                            onClick={() => setIsFamilyDropdownOpen(false)}
                                        />
                                    )}

                                    <div className="relative z-20">
                                        <input
                                            type="text"
                                            placeholder={loadingFamily ? 'Memuat data keluarga...' : 'Cari atau pilih keluarga...'}
                                            value={familySearchKeyword}
                                            disabled={loadingFamily}
                                            onChange={(e) => {
                                                setFamilySearchKeyword(e.target.value);
                                                if (!isFamilyDropdownOpen) setIsFamilyDropdownOpen(true);
                                            }}
                                            onFocus={() => setIsFamilyDropdownOpen(true)}
                                            className="w-full pl-4 pr-10 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none bg-white text-slate-700 placeholder:text-slate-400"
                                        />
                                        {selectedFamily || familySearchKeyword ? (
                                            <button
                                                onClick={() => {
                                                    setSelectedFamily('');
                                                    setFamilySearchKeyword('');
                                                }}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-red-500 p-1"
                                            >
                                                <X size={16} />
                                            </button>
                                        ) : (
                                            <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none rotate-90" size={18} />
                                        )}
                                    </div>

                                    {isFamilyDropdownOpen && (
                                        <div className="absolute z-30 mt-2 w-full bg-white border border-slate-200 rounded-xl shadow-xl max-h-60 overflow-y-auto custom-scrollbar animate-in fade-in zoom-in-95 duration-100">
                                            <div
                                                className="px-4 py-2 hover:bg-slate-50 cursor-pointer text-slate-600 italic border-b border-slate-50"
                                                onClick={() => {
                                                    setSelectedFamily('');
                                                    setFamilySearchKeyword('');
                                                    setIsFamilyDropdownOpen(false);
                                                }}
                                            >
                                                -- Tampilkan Semua --
                                            </div>
                                            {filteredFamilyOptions.length > 0 ? (
                                                filteredFamilyOptions.map((family) => (
                                                    <div
                                                        key={family.id}
                                                        className={`px-4 py-3 cursor-pointer flex items-center justify-between transition-colors
                                                            ${selectedFamily === family.name ? 'bg-blue-50 text-blue-700 font-medium' : 'text-slate-700 hover:bg-slate-50'}`}
                                                        onClick={() => {
                                                            setSelectedFamily(family.name);
                                                            setFamilySearchKeyword(family.name);
                                                            setIsFamilyDropdownOpen(false);
                                                        }}
                                                    >
                                                        <span>{family.name}</span>
                                                        {selectedFamily === family.name && <Check size={16} className="text-blue-600" />}
                                                    </div>
                                                ))
                                            ) : (
                                                <div className="px-4 py-8 text-center text-slate-400 text-sm">
                                                    Tidak ada nama keluarga "{familySearchKeyword}"
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Gender */}
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-2">Jenis Kelamin</label>
                                <div className="flex gap-3">
                                    {['Laki - Laki', 'Perempuan'].map(g => (
                                        <label key={g} className={`flex-1 flex items-center justify-center gap-2 cursor-pointer p-3 border rounded-xl transition-all ${selectedGender.includes(g) ? 'bg-blue-50 border-blue-200 text-blue-700 font-medium' : 'hover:bg-slate-50 border-slate-200 text-slate-600'}`}>
                                            <input
                                                type="checkbox"
                                                checked={selectedGender.includes(g)}
                                                onChange={(e) => {
                                                    if (e.target.checked) setSelectedGender([...selectedGender, g]);
                                                    else setSelectedGender(selectedGender.filter(x => x !== g));
                                                }}
                                                className="hidden"
                                            />
                                            {g}
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/* Level (Dropdown Multi) */}
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-2">Jenjang Pendidikan</label>
                                <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1 custom-scrollbar">
                                    {Array.from(new Set(members.map(m => m.level))).filter(Boolean).sort().map(lvl => (
                                        <label key={lvl} className={`flex items-center gap-2 cursor-pointer p-2.5 border rounded-lg transition-colors ${selectedLevel.includes(lvl) ? 'bg-blue-50 border-blue-200' : 'hover:bg-slate-50 border-slate-200'}`}>
                                            <input
                                                type="checkbox"
                                                checked={selectedLevel.includes(lvl)}
                                                onChange={(e) => {
                                                    if (e.target.checked) setSelectedLevel([...selectedLevel, lvl]);
                                                    else setSelectedLevel(selectedLevel.filter(x => x !== lvl));
                                                }}
                                                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                                            />
                                            <span className={`text-sm ${selectedLevel.includes(lvl) ? 'text-blue-700 font-medium' : 'text-slate-600'}`}>{lvl}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="px-6 py-4 bg-slate-50 flex justify-end gap-3 border-t border-slate-200 shrink-0">
                            <button
                                onClick={handleResetFilter}
                                className="px-4 py-2.5 text-slate-600 font-medium hover:bg-slate-200 rounded-xl transition-colors"
                            >
                                Reset
                            </button>
                            <button
                                onClick={() => setIsFilterOpen(false)}
                                className="px-6 py-2.5 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200"
                            >
                                Terapkan
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* --- IMPORT EXCEL MODAL --- */}
            {isImportModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in">
                    <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
                        <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 shrink-0">
                            <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2">
                                <Upload size={18} className="text-blue-600" /> Import File Excel
                            </h3>
                            <button onClick={() => setIsImportModalOpen(false)} className="text-slate-400 hover:text-red-500 transition-colors">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-6 space-y-5">
                            <div className="p-4 bg-blue-50 border border-blue-100 rounded-xl">
                                <h4 className="font-semibold text-blue-800 text-sm mb-1">Penting:</h4>
                                <ul className="text-sm text-blue-700 list-disc list-inside space-y-1">
                                    <li>Gunakan template excel yang telah disediakan.</li>
                                    <li>Kolom <b>Nama Keluarga</b> harus sama dengan yang terdaftar di sistem.</li>
                                    <li>Jangan mengubah format header pada template.</li>
                                </ul>
                            </div>

                            <div className="flex flex-col gap-3">
                                <button
                                    onClick={handleDownloadTemplate}
                                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-slate-300 text-slate-700 rounded-xl font-medium hover:bg-slate-50 transition-all"
                                >
                                    <Download size={18} className="text-slate-500" /> Download Template Import
                                </button>

                                <label className="w-full relative flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-all shadow-md shadow-blue-200 cursor-pointer text-center">
                                    <Upload size={18} />
                                    {isImporting ? 'Memproses...' : 'Pilih File Excel & Import'}
                                    <input
                                        type="file"
                                        accept=".xlsx, .xls"
                                        onChange={handleFileUpload}
                                        className="hidden"
                                        disabled={isImporting}
                                    />
                                </label>

                                <div className="pt-4 border-t border-slate-200 mt-2">
                                    <h5 className="text-sm font-semibold text-slate-700 mb-2">Pernah salah import data?</h5>
                                    <label className="w-full relative flex items-center justify-center gap-2 px-4 py-2 bg-white border border-rose-200 text-rose-600 rounded-xl text-sm font-medium hover:bg-rose-50 transition-all cursor-pointer text-center">
                                        <Trash2 size={16} />
                                        {isImporting ? 'Memproses...' : 'Hapus (Rollback) Data dari Excel Sama'}
                                        <input
                                            type="file"
                                            accept=".xlsx, .xls"
                                            onChange={handleRollbackImport}
                                            className="hidden"
                                            disabled={isImporting}
                                        />
                                    </label>
                                    <p className="text-xs text-slate-500 mt-2 text-center">Pilih file Excel yang salah, dan sistem akan menghapus member di database yang memiliki nama yang sama dengan di file Anda.</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* --- EXPORT EXCEL MODAL --- */}
            {isExportModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in">
                    <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] shadow-2xl overflow-hidden flex flex-col">
                        <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 shrink-0">
                            <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2">
                                <Download size={18} className="text-emerald-600" /> Export File Excel
                            </h3>
                            <button onClick={() => setIsExportModalOpen(false)} className="text-slate-400 hover:text-red-500 transition-colors">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-6 space-y-4 overflow-y-auto">
                            <p className="text-sm text-slate-600">Pilih opsi format file Excel yang ingin diunduh:</p>

                            <div className="flex flex-col gap-3">
                                <button
                                    onClick={() => handleExportExcel('simple')}
                                    className="w-full text-left p-4 bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200 rounded-xl transition-all group"
                                >
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="font-semibold text-emerald-900 group-hover:text-emerald-950 text-sm">Urutan &amp; Nama Saja</span>
                                        <span className="px-2 py-0.5 bg-emerald-200/70 text-emerald-800 text-[11px] font-bold rounded-md">Ringkas</span>
                                    </div>
                                    <p className="text-xs text-emerald-700">Mendownload seluruh data jamaah dalam 1 tabel menyatu (tanpa pemisah KK) berisi No, Nama Panggilan, dan Nama Asli.</p>
                                </button>

                                <button
                                    onClick={() => handleExportExcel('full')}
                                    className="w-full text-left p-4 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-all group"
                                >
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="font-semibold text-slate-800 group-hover:text-slate-900 text-sm">Data Lengkap (Terkini)</span>
                                        <span className="px-2 py-0.5 bg-slate-200 text-slate-700 text-[11px] font-bold rounded-md">Detail</span>
                                    </div>
                                    <p className="text-xs text-slate-500">Mendownload seluruh kolom detail (Jenjang, Gender, Umur, Tgl Lahir, Status Nikah, Keaktifan).</p>
                                </button>
                            </div>

                            <div className="border-t border-slate-200 pt-4 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h4 className="font-semibold text-sm text-slate-800">Pilih kolom sendiri</h4>
                                        <p className="text-xs text-slate-500 mt-1">Kolom yang dicentang akan dimasukkan ke file Excel.</p>
                                    </div>
                                    <div className="flex gap-3 text-xs font-medium">
                                        <button
                                            type="button"
                                            onClick={() => setSelectedExportColumns(EXPORT_COLUMNS.map((column) => column.key))}
                                            className="text-blue-700 hover:text-blue-900"
                                        >
                                            Pilih semua
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedExportColumns([])}
                                            className="text-slate-500 hover:text-slate-700"
                                        >
                                            Kosongkan
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-52 overflow-y-auto rounded-xl border border-slate-200 p-3">
                                    {EXPORT_COLUMNS.map((column) => (
                                        <label
                                            key={column.key}
                                            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                                        >
                                            <input
                                                type="checkbox"
                                                checked={selectedExportColumns.includes(column.key)}
                                                onChange={() => setSelectedExportColumns((current) =>
                                                    current.includes(column.key)
                                                        ? current.filter((key) => key !== column.key)
                                                        : EXPORT_COLUMNS.filter((item) => current.includes(item.key) || item.key === column.key).map((item) => item.key)
                                                )}
                                                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                            />
                                            <span>{column.label}</span>
                                        </label>
                                    ))}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <span className="text-xs text-slate-500">{selectedExportColumns.length} kolom dipilih</span>
                                    <button
                                        type="button"
                                        onClick={() => handleExportExcel('custom')}
                                        disabled={selectedExportColumns.length === 0}
                                        className="px-4 py-2.5 bg-blue-600 text-white font-semibold text-sm rounded-xl hover:bg-blue-700 transition-colors disabled:cursor-not-allowed disabled:bg-slate-300"
                                    >
                                        Download Excel Pilihan
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <ConfirmDeleteModal
                isOpen={Boolean(memberToDelete)}
                onClose={() => setMemberToDelete(null)}
                onConfirm={handleConfirmDelete}
                uploading={isDeleting}
                title="Hapus Anggota?"
                description={`Apakah Anda yakin ingin menghapus data "${memberToDelete?.alias || memberToDelete?.name}"? Aksi ini tidak dapat dibatalkan.`}
                confirmLabel="Ya, Hapus"
            />

            <ConfirmDeleteModal
                isOpen={Boolean(rollbackCandidates)}
                onClose={() => setRollbackCandidates(null)}
                onConfirm={handleConfirmRollback}
                uploading={isRollingBack}
                title="Batalkan (Rollback) Import?"
                description={`Ditemukan ${rollbackCandidates?.length || 0} orang dari Excel yang cocok di database. Seluruh data ini akan dihapus permanen. Lanjutkan?`}
                confirmLabel="Ya, Hapus Semua"
            />

        </div>
    );
}
