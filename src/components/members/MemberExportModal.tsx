import type { Dispatch, SetStateAction } from 'react';
import { Download, X } from 'lucide-react';
import { EXPORT_COLUMNS, type ExportColumnKey, type MemberExportType } from './memberExcelExport';

type Props = {
    selectedColumns: ExportColumnKey[];
    onSelectedColumnsChange: Dispatch<SetStateAction<ExportColumnKey[]>>;
    onExport: (exportType: MemberExportType) => void;
    onClose: () => void;
};

export default function MemberExportModal({
    selectedColumns,
    onSelectedColumnsChange,
    onExport,
    onClose,
}: Props) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] shadow-2xl overflow-hidden flex flex-col">
                <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 shrink-0">
                    <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2">
                        <Download size={18} className="text-emerald-600" /> Export File Excel
                    </h3>
                    <button onClick={onClose} className="text-slate-400 hover:text-red-500 transition-colors">
                        <X size={20} />
                    </button>
                </div>
                <div className="p-6 space-y-4 overflow-y-auto">
                    <p className="text-sm text-slate-600">Pilih opsi format file Excel yang ingin diunduh:</p>

                    <div className="flex flex-col gap-3">
                        <button
                            onClick={() => onExport('simple')}
                            className="w-full text-left p-4 bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200 rounded-xl transition-all group"
                        >
                            <div className="flex items-center justify-between mb-1">
                                <span className="font-semibold text-emerald-900 group-hover:text-emerald-950 text-sm">Urutan &amp; Nama Saja</span>
                                <span className="px-2 py-0.5 bg-emerald-200/70 text-emerald-800 text-[11px] font-bold rounded-md">Ringkas</span>
                            </div>
                            <p className="text-xs text-emerald-700">Mendownload seluruh data jamaah dalam 1 tabel menyatu (tanpa pemisah KK) berisi No, Nama Panggilan, dan Nama Asli.</p>
                        </button>

                        <button
                            onClick={() => onExport('full')}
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
                                    onClick={() => onSelectedColumnsChange(EXPORT_COLUMNS.map((column) => column.key))}
                                    className="text-blue-700 hover:text-blue-900"
                                >
                                    Pilih semua
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onSelectedColumnsChange([])}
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
                                        checked={selectedColumns.includes(column.key)}
                                        onChange={() => onSelectedColumnsChange((current) =>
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
                            <span className="text-xs text-slate-500">{selectedColumns.length} kolom dipilih</span>
                            <button
                                type="button"
                                onClick={() => onExport('custom')}
                                disabled={selectedColumns.length === 0}
                                className="px-4 py-2.5 bg-blue-600 text-white font-semibold text-sm rounded-xl hover:bg-blue-700 transition-colors disabled:cursor-not-allowed disabled:bg-slate-300"
                            >
                                Download Excel Pilihan
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
