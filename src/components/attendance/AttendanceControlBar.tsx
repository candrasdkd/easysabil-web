import type { ReactNode } from 'react';
import { Filter, ChevronDown, ChevronUp } from 'lucide-react';

interface AttendanceControlBarProps {
    dateFields: ReactNode;
    showFilters: boolean;
    activeFilterCount: number;
    onToggleFilters: () => void;
    filterPanel: ReactNode;
}

export default function AttendanceControlBar({
    dateFields,
    showFilters,
    activeFilterCount,
    onToggleFilters,
    filterPanel,
}: AttendanceControlBarProps) {
    return (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
            {/* Always Visible Top Bar (Date Fields + Toggle Filter Button) */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                {dateFields}

                <div>
                    <button
                        type="button"
                        onClick={onToggleFilters}
                        className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 border transition-all ${showFilters
                                ? 'bg-slate-100 text-slate-800 border-slate-300'
                                : activeFilterCount > 0
                                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                    >
                        <Filter size={16} />
                        {showFilters ? 'Sembunyikan Filter' : 'Tampilkan Filter'}
                        {activeFilterCount > 0 && !showFilters && (
                            <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center">
                                {activeFilterCount}
                            </span>
                        )}
                        {showFilters ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                </div>
            </div>

            {/* Collapsible Filter Section */}
            {showFilters && filterPanel}
        </div>
    );
}
