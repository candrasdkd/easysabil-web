import type { ChangeEvent } from 'react';
import { Download, Trash2, Upload, X } from 'lucide-react';

type Props = {
    isImporting: boolean;
    onClose: () => void;
    onDownloadTemplate: () => void;
    onImportFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
    onRollbackFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
};

export default function MemberImportModal({
    isImporting,
    onClose,
    onDownloadTemplate,
    onImportFileChange,
    onRollbackFileChange,
}: Props) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
                <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 shrink-0">
                    <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2">
                        <Upload size={18} className="text-blue-600" /> Import File Excel
                    </h3>
                    <button onClick={onClose} className="text-slate-400 hover:text-red-500 transition-colors">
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
                            onClick={onDownloadTemplate}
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
                                onChange={onImportFileChange}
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
                                    onChange={onRollbackFileChange}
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
    );
}
