import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../contexts/auth';
import { canEditFamilies, isKelompokScoped } from '../../lib/roles';
import { KELOMPOK_OPTIONS } from '../../constants/kelompok';
import {
    countFamilyMembers,
    createFamilies,
    createFamily,
    deleteFamilies,
    getFamilyIdsWithMembers,
    removeFamily,
    updateFamilyAndMembers,
    type FamilyInput,
} from '../../repositories/familiesRepository';
import { useMembersStore, useRoleMembersStore } from '../../store/membersStore';
import toast from 'react-hot-toast';
import { Plus, X, Upload, ChevronDown, RefreshCw } from 'lucide-react';
import { useFamiliesStore } from '../../store/familiesStore';
import { logAudit } from '../../repositories/auditLogsRepository';
import type { Family } from '../../types/member';
import { getErrorMessage } from '../../lib/errors';
import ConfirmDeleteModal from '../common/ConfirmDeleteModal';
import FamilyFormModal from './FamilyFormModal';
import FamilyImportModal from './FamilyImportModal';
import FamilyTable from './FamilyTable';
import {
    downloadFamilyTemplate,
    familyKey,
    parseFamilyImportRows,
    parseFamilyRollbackKeys,
    readFirstSheetRows,
} from './familyExcel';
import { FAMILY_INPUT_CLASS } from './familyFormStyles';

const INITIAL_PAGE_SIZE = 15;

const EMPTY_FORM: FamilyInput = { name: '', kelompok: '' };

export default function FamilyList() {
    const [saving, setSaving] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [editingFamily, setEditingFamily] = useState<Family | null>(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [familyToDelete, setFamilyToDelete] = useState<Family | null>(null);
    const [isDeletingFamily, setIsDeletingFamily] = useState(false);
    const [rollbackCandidates, setRollbackCandidates] = useState<Family[] | null>(null);
    const [isRollingBack, setIsRollingBack] = useState(false);
    const [search, setSearch] = useState('');
    const [kelompokFilter, setKelompokFilter] = useState('');
    const { profile } = useAuth();

    // Import Modal State
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [isImporting, setIsImporting] = useState(false);

    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(INITIAL_PAGE_SIZE);

    // Admin: semua kelompok; Pengurus Kelompok: kelompoknya sendiri; peran lain: hanya lihat.
    const canEdit = canEditFamilies(profile);
    const isKelompokEditor = canEdit && isKelompokScoped(profile);
    // Pengurus Kelompok: kelompok di template/import selalu kelompoknya sendiri.
    const fixedKelompok = isKelompokEditor && profile?.kelompok ? profile.kelompok : undefined;

    // Ambil data families dari store (ter-cache)
    const { families, loading, isInitialized, fetchFamilies, invalidate } = useFamiliesStore();

    useEffect(() => {
        if (profile) fetchFamilies(profile);
    }, [profile, fetchFamilies]);

    // Helper: refresh store setelah mutasi
    const refreshStore = () => {
        if (profile) { invalidate(); fetchFamilies(profile); }
    };

    const openCreate = () => {
        setEditingFamily(null);
        // Status 3: auto-set kelompok to their own
        setForm({ name: '', kelompok: isKelompokEditor ? (profile?.kelompok ?? '') : '' });
        setShowModal(true);
    };

    const openEdit = (f: Family) => {
        setEditingFamily(f);
        setForm({ name: f.name, kelompok: f.kelompok });
        setShowModal(true);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.name.trim() || !form.kelompok) {
            toast.error('Mohon lengkapi nama dan kelompok');
            return;
        }
        setSaving(true);
        try {
            if (editingFamily) {
                const changes = { name: form.name.trim(), kelompok: form.kelompok };
                // Nama keluarga & kelompok anggotanya ikut diperbarui.
                const updatedMembers = await updateFamilyAndMembers(editingFamily, changes);
                const auditChanges: Record<string, unknown> = {};
                if (editingFamily.name !== changes.name) auditChanges.name = { old: editingFamily.name, new: changes.name };
                if (editingFamily.kelompok !== changes.kelompok) auditChanges.kelompok = { old: editingFamily.kelompok, new: changes.kelompok };
                auditChanges.updated_members = updatedMembers;
                await logAudit('UPDATE', 'FAMILY', editingFamily.id, changes.name, profile, auditChanges, `Mengubah data keluarga: ${changes.name}`);
                if (updatedMembers > 0) {
                    useMembersStore.getState().invalidate();
                    useRoleMembersStore.getState().invalidate();
                }
                toast.success(updatedMembers > 0
                    ? `Keluarga berhasil diperbarui (${updatedMembers} anggota ikut diperbarui)`
                    : 'Keluarga berhasil diperbarui');
            } else {
                const familyId = await createFamily({
                    name: form.name.trim(),
                    kelompok: form.kelompok,
                });
                await logAudit('CREATE', 'FAMILY', familyId, form.name.trim(), profile, { name: form.name.trim(), kelompok: form.kelompok }, `Menambahkan keluarga baru: ${form.name.trim()}`);
                toast.success('Keluarga berhasil ditambahkan');
            }
            setShowModal(false);
            refreshStore();
        } catch (e) {
            console.error(e);
            toast.error(`Gagal menyimpan data: ${getErrorMessage(e)}`);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = (f: Family) => {
        setFamilyToDelete(f);
    };

    const handleConfirmDelete = async () => {
        if (!familyToDelete) return;
        setIsDeletingFamily(true);
        try {
            // Jangan sampai anggota menunjuk ke keluarga yang sudah tidak ada.
            const memberCount = await countFamilyMembers(familyToDelete);
            if (memberCount > 0) {
                toast.error(`Keluarga ${familyToDelete.name} masih punya ${memberCount} anggota. Pindahkan atau hapus anggotanya dulu di menu Sensus.`, { duration: 6000 });
                setFamilyToDelete(null);
                return;
            }

            await removeFamily(familyToDelete.id);
            if (profile) {
                await logAudit('DELETE', 'FAMILY', familyToDelete.id, familyToDelete.name, profile, null, `Menghapus keluarga: ${familyToDelete.name}`);
            }
            toast.success('Keluarga berhasil dihapus');
            setFamilyToDelete(null);
            refreshStore();
        } catch (error) {
            toast.error(`Gagal menghapus keluarga: ${getErrorMessage(error)}`);
        } finally {
            setIsDeletingFamily(false);
        }
    };

    // --- EXCEL IMPORT ---
    const handleDownloadTemplate = async () => {
        try {
            await downloadFamilyTemplate(fixedKelompok);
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
            const jsonData = await readFirstSheetRows(file);
            const recordsToImport = parseFamilyImportRows(jsonData, { existingFamilies: families, fixedKelompok });

            toast.loading(`Memasukkan ${recordsToImport.length} data ke database...`, { id: toastId });

            await createFamilies(recordsToImport);

            if (profile) {
                await logAudit('IMPORT', 'FAMILY', 'BATCH', 'Import Excel', profile, null, `Mengimpor ${recordsToImport.length} data keluarga baru dari file Excel`);
            }

            toast.success(`${recordsToImport.length} data keluarga berhasil diimport`, { id: toastId });
            setIsImportModalOpen(false);
            refreshStore();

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
            const jsonData = await readFirstSheetRows(file);
            const keysToDelete = parseFamilyRollbackKeys(jsonData, { fixedKelompok });

            // Hanya keluarga yang memang terlihat oleh pengguna ini (sudah difilter per peran).
            const matchedFamilies = families.filter(f => keysToDelete.has(familyKey(f.name, f.kelompok)));

            // Keluarga yang sudah punya anggota tidak ikut di-rollback.
            const idsWithMembers = await getFamilyIdsWithMembers(matchedFamilies.map(f => f.id));
            const familiesToDelete = matchedFamilies.filter(f => !idsWithMembers.has(f.id));
            if (idsWithMembers.size > 0) {
                toast(`${idsWithMembers.size} keluarga dilewati karena sudah punya anggota.`, { duration: 6000 });
            }

            if (familiesToDelete.length === 0) {
                toast.success('Tidak ada data keluarga yang cocok untuk dihapus (Mungkin sudah dihapus).', { id: toastId });
                setIsImportModalOpen(false);
                return;
            }

            toast.dismiss(toastId);
            setIsImportModalOpen(false);
            setRollbackCandidates(familiesToDelete);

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
        const toastId = toast.loading(`Menghapus ${rollbackCandidates.length} data keluarga dari database...`);
        try {
            await deleteFamilies(rollbackCandidates.map((family) => family.id));

            if (profile) {
                await logAudit('DELETE', 'FAMILY', 'ROLLBACK', 'Rollback Import Excel', profile, null, `Membatalkan (rollback) ${rollbackCandidates.length} data keluarga dari database`);
            }

            toast.success(`${rollbackCandidates.length} data keluarga berhasil dibatalkan (dihapus)`, { id: toastId });
            setRollbackCandidates(null);
            refreshStore();
        } catch (error: unknown) {
            toast.error(`Gagal rollback: ${getErrorMessage(error)}`, { id: toastId, duration: 8000 });
        } finally {
            setIsRollingBack(false);
        }
    };

    const displayed = useMemo(() => {
        return families.filter(f => {
            const matchSearch = f.name.toLowerCase().includes(search.toLowerCase());
            const matchKelompok = kelompokFilter ? f.kelompok === kelompokFilter : true;
            // Hanya pengurus kelompok (status 3/5) yang dibatasi ke kelompoknya sendiri.
            // Status 4 (Muda/i Desa) adalah tingkat desa dan tidak punya kelompok.
            const matchRole = !isKelompokScoped(profile) || f.kelompok === profile?.kelompok;
            return matchSearch && matchKelompok && matchRole;
        });
    }, [families, search, kelompokFilter, profile]);

    const paginatedDisplayed = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return displayed.slice(start, start + pageSize);
    }, [displayed, currentPage, pageSize]);

    const totalPages = Math.ceil(displayed.length / pageSize);

    // Reset pagination to page 1 on search/filter changes
    useEffect(() => {
        setCurrentPage(1);
    }, [search, kelompokFilter]);

    return (
        <div className="p-6 max-w-5xl mx-auto">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Daftar Keluarga</h1>
                    <p className="text-slate-500 text-sm mt-0.5">{displayed.length} keluarga ditemukan</p>
                </div>
                {canEdit && (
                    <div className="flex items-center gap-2">
                        <button
                            onClick={refreshStore}
                            className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 font-semibold rounded-xl text-sm transition-all"
                            title="Refresh Data"
                        >
                            <RefreshCw size={16} className={loading && !isInitialized ? "animate-spin" : ""} />
                            <span className="hidden sm:inline">Refresh</span>
                        </button>
                        <button
                            onClick={() => setIsImportModalOpen(true)}
                            className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 bg-emerald-50 border border-emerald-100 text-emerald-700 hover:bg-emerald-100 font-semibold rounded-xl text-sm transition-all"
                            title="Import Excel"
                        >
                            <Upload size={16} /> <span className="hidden sm:inline">Import</span>
                        </button>
                        <button
                            onClick={openCreate}
                            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm shadow-md shadow-blue-200 transition-all"
                        >
                            <Plus size={16} /> Tambah Keluarga
                        </button>
                    </div>
                )}
            </div>

            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-3 mb-5">
                <div className="relative sm:max-w-xs w-full">
                    <input
                        type="text"
                        placeholder="Cari nama keluarga..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className={FAMILY_INPUT_CLASS + ' pr-10 w-full'}
                    />
                    {search && (
                        <button
                            onClick={() => setSearch('')}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 transition-colors"
                            title="Hapus pencarian"
                            type="button"
                        >
                            <X size={15} />
                        </button>
                    )}
                </div>
                {!isKelompokScoped(profile) && (
                    <div className="relative sm:w-48">
                        <select
                            value={kelompokFilter}
                            onChange={e => setKelompokFilter(e.target.value)}
                            className={FAMILY_INPUT_CLASS + ' appearance-none pr-10 cursor-pointer'}
                        >
                            <option value="">Semua Kelompok</option>
                            {KELOMPOK_OPTIONS.map(k => (
                                <option key={k} value={k}>{k}</option>
                            ))}
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={18} />
                    </div>
                )}
            </div>

            <FamilyTable
                pageFamilies={paginatedDisplayed}
                totalCount={displayed.length}
                isFirstLoad={!isInitialized && loading}
                canEdit={canEdit}
                currentPage={currentPage}
                totalPages={totalPages}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }}
                onEdit={openEdit}
                onDelete={handleDelete}
            />

            {/* Modal Add / Edit */}
            {showModal && (
                <FamilyFormModal
                    isEditing={Boolean(editingFamily)}
                    form={form}
                    onChange={setForm}
                    onSubmit={handleSave}
                    onClose={() => setShowModal(false)}
                    saving={saving}
                    isKelompokEditor={isKelompokEditor}
                />
            )}

            {/* --- IMPORT EXCEL MODAL --- */}
            {isImportModalOpen && (
                <FamilyImportModal
                    isImporting={isImporting}
                    isKelompokEditor={isKelompokEditor}
                    onClose={() => setIsImportModalOpen(false)}
                    onDownloadTemplate={handleDownloadTemplate}
                    onImportFile={handleFileUpload}
                    onRollbackFile={handleRollbackImport}
                />
            )}

            {/* Modals */}
            <ConfirmDeleteModal
                isOpen={Boolean(familyToDelete)}
                onClose={() => setFamilyToDelete(null)}
                onConfirm={handleConfirmDelete}
                uploading={isDeletingFamily}
                title="Hapus Keluarga?"
                description={`Apakah Anda yakin ingin menghapus data keluarga "${familyToDelete?.name}"? Aksi ini tidak dapat dibatalkan.`}
                confirmLabel="Ya, Hapus"
            />

            <ConfirmDeleteModal
                isOpen={Boolean(rollbackCandidates)}
                onClose={() => setRollbackCandidates(null)}
                onConfirm={handleConfirmRollback}
                uploading={isRollingBack}
                title="Batalkan (Rollback) Import Keluarga?"
                description={`Ditemukan ${rollbackCandidates?.length || 0} keluarga dari Excel yang cocok di database. Seluruh data keluarga ini akan dihapus permanen. Lanjutkan?`}
                confirmLabel="Ya, Hapus Semua"
            />
        </div>
    );
}
