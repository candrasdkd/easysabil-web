import { Download, Filter, Search, Share2, Upload, X } from 'lucide-react';

type Props = {
    searchText: string;
    hasActiveFilters: boolean;
    onSearchChange: (value: string) => void;
    onOpenFilter: () => void;
    onShare: () => void;
    onOpenExport: () => void;
    onOpenImport: () => void;
};

export default function MemberListToolbar({
    searchText,
    hasActiveFilters,
    onSearchChange,
    onOpenFilter,
    onShare,
    onOpenExport,
    onOpenImport,
}: Props) {
    return (
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm mb-6 flex flex-col md:flex-row gap-4 justify-between items-center">
            <div className="relative w-full md:w-96">
                <input
                    type="text"
                    placeholder="Cari nama, keluarga, dll..."
                    value={searchText}
                    onChange={(e) => onSearchChange(e.target.value)}
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                />
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                {searchText && (
                    <button
                        onClick={() => onSearchChange('')}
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
                    onClick={onOpenFilter}
                    className={`flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 border rounded-xl font-medium transition-all flex-1 md:flex-none
                            ${hasActiveFilters
                                ? 'bg-blue-50 border-blue-200 text-blue-700'
                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                >
                    <Filter size={18} />
                    <span className="hidden sm:inline">Filter</span>
                    {hasActiveFilters
                        ? <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold sm:hidden">!</span>
                        : null}
                </button>
                <button
                    onClick={onShare}
                    className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 bg-blue-50 border border-blue-100 text-blue-700 rounded-xl font-medium hover:bg-blue-100 transition-all flex-1 md:flex-none"
                >
                    <Share2 size={18} />
                    <span className="hidden sm:inline">Bagikan</span>
                </button>
                <button
                    onClick={onOpenExport}
                    className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 bg-emerald-50 border border-emerald-100 text-emerald-700 rounded-xl font-medium hover:bg-emerald-100 transition-all flex-1 md:flex-none"
                >
                    <Download size={18} />
                    <span className="hidden sm:inline">Excel</span>
                </button>
                <button
                    onClick={onOpenImport}
                    className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 bg-blue-50 border border-blue-100 text-blue-700 rounded-xl font-medium hover:bg-blue-100 transition-all flex-1 md:flex-none"
                >
                    <Upload size={18} />
                    <span className="hidden sm:inline">Import</span>
                </button>
            </div>
        </div>
    );
}
