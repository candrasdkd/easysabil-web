import { useState, useMemo, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import { useAuth } from '../../contexts/auth';
import toast from 'react-hot-toast';
import { Plus, RefreshCw } from 'lucide-react';

import { type Member } from '../../types/member';
import { logAudit } from '../../repositories/auditLogsRepository';
import { createMembers, deleteMember, deleteMembers } from '../../repositories/membersRepository';
import { useMembersStore, useRoleMembersStore } from '../../store/membersStore';
import { getErrorMessage } from '../../lib/errors';
import ConfirmDeleteModal from '../common/ConfirmDeleteModal';
import { isAdmin, isKelompokScoped, isMudaMudiPengurus } from '../../lib/roles';
import { useMemberFilters } from './useMemberFilters';
import { getMemberTableColumns } from './memberTableColumns';
import { buildMemberShareText } from './memberShareText';
import {
    EXPORT_COLUMNS,
    downloadMembersExcel,
    getMemberExportLabel,
    type ExportColumnKey,
    type MemberExportType,
} from './memberExcelExport';
import {
    downloadMemberImportTemplate,
    findRollbackCandidates,
    getMemberImportError,
    parseMemberImportRows,
    parseRollbackMatchKeys,
    readExcelRows,
} from './memberExcelImport';
import MemberListToolbar from './MemberListToolbar';
import MemberTable from './MemberTable';
import MemberListPagination from './MemberListPagination';
import MemberFilterModal from './MemberFilterModal';
import MemberImportModal from './MemberImportModal';
import MemberExportModal from './MemberExportModal';

dayjs.locale('id');

type Props = {
    loading?: boolean;
    members: Member[];
    refreshMembers: () => void;
};

export default function MemberList({ loading, members, refreshMembers }: Props) {
    const navigate = useNavigate();
    const { profile } = useAuth();

    const filters = useMemberFilters(members, profile);
    const { families: listFamily, processedMembers } = filters;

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

    // --- Actions ---

    const handleDelete = (member: Member) => {
        setMemberToDelete(member);
    };

    const handleConfirmDelete = async () => {
        if (!memberToDelete) return;
        setIsDeleting(true);
        const toastId = toast.loading('Menghapus data...');
        try {
            await deleteMember(memberToDelete.uuid);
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
        exportType: MemberExportType = 'simple',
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
            await downloadMembersExcel(processedMembers, exportType, customColumns);

            const exportLabel = getMemberExportLabel(exportType);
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
            await downloadMemberImportTemplate();
            toast.success('Template berhasil diunduh');
        } catch (error: unknown) {
            toast.error(`Gagal mengunduh template: ${getErrorMessage(error)}`);
        }
    };

    const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsImporting(true);
        const toastId = toast.loading('Memproses file Excel...');

        try {
            const jsonData = await readExcelRows(file);
            const importResult = parseMemberImportRows(jsonData, {
                existingMembers: members,
                families: listFamily,
                scopedKelompok: isKelompokScoped(profile) ? profile?.kelompok ?? '' : '',
            });

            const importError = getMemberImportError(importResult, listFamily.length);
            if (importError !== null) {
                throw new Error(importError);
            }

            const recordsToImport = importResult.records;
            toast.loading(`Memasukkan ${recordsToImport.length} data ke database...`, { id: toastId });

            await createMembers(recordsToImport);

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

    const handleRollbackImport = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsImporting(true);
        const toastId = toast.loading('Membaca file Excel untuk dibatalkan...');

        try {
            const jsonData = await readExcelRows(file);
            const keysToDelete = parseRollbackMatchKeys(jsonData);

            if (keysToDelete.size === 0) {
                throw new Error('Tidak ada nama yang ditemukan untuk dihapus.');
            }

            const membersToDelete = findRollbackCandidates(members, keysToDelete);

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
            await deleteMembers(rollbackCandidates.map((member) => member.uuid));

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

        const text = buildMemberShareText(processedMembers, filters.selectedLevel);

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

    const isMudaMudi = isMudaMudiPengurus(profile);
    const isAdminOrSuperAdmin = isAdmin(profile);

    const tableColumns = useMemo(
        () => getMemberTableColumns(isAdminOrSuperAdmin, isMudaMudi),
        [isAdminOrSuperAdmin, isMudaMudi]
    );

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

            <MemberListToolbar
                searchText={filters.searchText}
                hasActiveFilters={filters.hasActiveFilters}
                onSearchChange={filters.handleSearchChange}
                onOpenFilter={() => setIsFilterOpen(true)}
                onShare={handleShare}
                onOpenExport={() => setIsExportModalOpen(true)}
                onOpenImport={() => setIsImportModalOpen(true)}
            />

            {/* Table */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col">
                <MemberTable
                    columns={tableColumns}
                    members={filters.paginatedMembers}
                    searchText={filters.searchText}
                    sortConfig={filters.sortConfig}
                    showKelompok={isAdminOrSuperAdmin}
                    isMudaMudi={isMudaMudi}
                    onSort={filters.handleSort}
                    onOpen={(member) => navigate(`/members/${member.uuid}`)}
                    onEdit={(member) => navigate(`/members/${member.uuid}/edit`)}
                    onDelete={handleDelete}
                />

                <MemberListPagination
                    shownCount={filters.paginatedMembers.length}
                    totalCount={processedMembers.length}
                    pageSize={filters.pageSize}
                    currentPage={filters.currentPage}
                    totalPages={filters.totalPages}
                    onPageSizeChange={filters.handlePageSizeChange}
                    onPreviousPage={filters.goToPreviousPage}
                    onNextPage={filters.goToNextPage}
                />
            </div>

            {/* --- FILTER MODAL (Tailwind) --- */}
            {isFilterOpen && (
                <MemberFilterModal
                    members={members}
                    families={listFamily}
                    showKelompokFilter={!isKelompokScoped(profile)}
                    memberStatus={filters.memberStatus}
                    onMemberStatusChange={filters.setMemberStatus}
                    educateFilter={filters.educateFilter}
                    onEducateFilterChange={filters.setEducateFilter}
                    duafaFilter={filters.duafaFilter}
                    onDuafaFilterChange={filters.setDuafaFilter}
                    selectedKelompok={filters.selectedKelompok}
                    onSelectedKelompokChange={filters.setSelectedKelompok}
                    selectedFamily={filters.selectedFamily}
                    onSelectedFamilyChange={filters.setSelectedFamily}
                    familySearchKeyword={filters.familySearchKeyword}
                    onFamilySearchKeywordChange={filters.setFamilySearchKeyword}
                    isFamilyDropdownOpen={isFamilyDropdownOpen}
                    onFamilyDropdownOpenChange={setIsFamilyDropdownOpen}
                    selectedGender={filters.selectedGender}
                    onSelectedGenderChange={filters.setSelectedGender}
                    selectedLevel={filters.selectedLevel}
                    onSelectedLevelChange={filters.setSelectedLevel}
                    onReset={filters.handleResetFilter}
                    onClose={() => setIsFilterOpen(false)}
                />
            )}

            {/* --- IMPORT EXCEL MODAL --- */}
            {isImportModalOpen && (
                <MemberImportModal
                    isImporting={isImporting}
                    onClose={() => setIsImportModalOpen(false)}
                    onDownloadTemplate={handleDownloadTemplate}
                    onImportFileChange={handleFileUpload}
                    onRollbackFileChange={handleRollbackImport}
                />
            )}

            {/* --- EXPORT EXCEL MODAL --- */}
            {isExportModalOpen && (
                <MemberExportModal
                    selectedColumns={selectedExportColumns}
                    onSelectedColumnsChange={setSelectedExportColumns}
                    onExport={handleExportExcel}
                    onClose={() => setIsExportModalOpen(false)}
                />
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
