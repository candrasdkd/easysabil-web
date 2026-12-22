import { ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';

type Props = {
    shownCount: number;
    totalCount: number;
    pageSize: number;
    currentPage: number;
    totalPages: number;
    onPageSizeChange: (size: number) => void;
    onPreviousPage: () => void;
    onNextPage: () => void;
};

export default function MemberListPagination({
    shownCount,
    totalCount,
    pageSize,
    currentPage,
    totalPages,
    onPageSizeChange,
    onPreviousPage,
    onNextPage,
}: Props) {
    return (
        <div className="bg-white border-t border-slate-200 px-6 py-4 flex flex-col sm:flex-row justify-between items-center gap-4">
            <span className="text-sm text-slate-500">
                Menampilkan <span className="font-bold text-slate-800">{shownCount}</span> dari <span className="font-bold text-slate-800">{totalCount}</span> data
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
                        onClick={onPreviousPage}
                        disabled={currentPage === 1}
                        className="px-3 py-2 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed border-r border-slate-200 text-slate-600 transition-colors"
                    >
                        <ChevronLeft size={18} />
                    </button>
                    <div className="px-4 py-2 bg-white text-sm font-semibold text-slate-700 min-w-[80px] text-center">
                        {currentPage} / {totalPages || 1}
                    </div>
                    <button
                        onClick={onNextPage}
                        disabled={currentPage === totalPages || totalPages === 0}
                        className="px-3 py-2 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed border-l border-slate-200 text-slate-600 transition-colors"
                    >
                        <ChevronRight size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
}
