import { ArrowUpDown, ChevronLeft, ChevronRight, Pencil, Trash2, Users } from 'lucide-react';
import type { Family } from '../../types/member';

interface FamilyTableProps {
    /** Keluarga di halaman yang sedang ditampilkan. */
    pageFamilies: Family[];
    /** Jumlah keluarga setelah filter (semua halaman). */
    totalCount: number;
    isFirstLoad: boolean;
    canEdit: boolean;
    currentPage: number;
    totalPages: number;
    pageSize: number;
    onPageChange: (page: number) => void;
    onPageSizeChange: (pageSize: number) => void;
    onEdit: (family: Family) => void;
    onDelete: (family: Family) => void;
}

export default function FamilyTable({
    pageFamilies,
    totalCount,
    isFirstLoad,
    canEdit,
    currentPage,
    totalPages,
    pageSize,
    onPageChange,
    onPageSizeChange,
    onEdit,
    onDelete,
}: FamilyTableProps) {
    return (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            {isFirstLoad ? (
                <div className="flex items-center justify-center h-40 text-slate-400 text-sm">
                    <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mr-3" />
                    Memuat data...
                </div>
            ) : totalCount === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 text-slate-400">
                    <Users size={32} className="mb-2 opacity-40" />
                    <p className="text-sm">Belum ada data keluarga</p>
                </div>
            ) : (
                <table className="min-w-full divide-y divide-slate-100">
                    <thead>
                        <tr className="bg-slate-50">
                            <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">No</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Nama Keluarga</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Kelompok</th>
                            {canEdit && <th className="px-6 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">Aksi</th>}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                        {pageFamilies.map((f, i) => (
                            <tr key={f.id} className="hover:bg-slate-50 transition-colors">
                                <td className="px-6 py-3.5 text-sm text-slate-400 w-12">{((currentPage - 1) * pageSize) + i + 1}</td>
                                <td className="px-6 py-3.5 text-sm font-medium text-slate-800">{f.name}</td>
                                <td className="px-6 py-3.5 text-sm text-slate-500">
                                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded-full text-xs font-medium">
                                        {f.kelompok || '-'}
                                    </span>
                                </td>
                                {canEdit && (
                                    <td className="px-6 py-3.5 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            <button
                                                onClick={() => onEdit(f)}
                                                className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                                title="Edit"
                                            >
                                                <Pencil size={15} />
                                            </button>
                                            <button
                                                onClick={() => onDelete(f)}
                                                className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                title="Hapus"
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    </td>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}

            {/* Pagination Controls */}
            {totalCount > 0 && (
                <div className="bg-white border-t border-slate-200 px-6 py-4 flex flex-col sm:flex-row justify-between items-center gap-4">
                    <span className="text-sm text-slate-500">
                        Menampilkan <span className="font-bold text-slate-800">{pageFamilies.length}</span> dari <span className="font-bold text-slate-800">{totalCount}</span> data
                    </span>

                    <div className="flex items-center gap-3">
                        <div className="relative">
                            <select
                                value={pageSize}
                                onChange={(e) => onPageSizeChange(Number(e.target.value))}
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
                                onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                                disabled={currentPage === 1}
                                className="px-3 py-2 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed border-r border-slate-200 text-slate-600 transition-colors"
                            >
                                <ChevronLeft size={18} />
                            </button>
                            <div className="px-4 py-2 bg-white text-sm font-semibold text-slate-700 min-w-[80px] text-center">
                                {currentPage} / {totalPages || 1}
                            </div>
                            <button
                                onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                                disabled={currentPage === totalPages || totalPages === 0}
                                className="px-3 py-2 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed border-l border-slate-200 text-slate-600 transition-colors"
                            >
                                <ChevronRight size={18} />
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
