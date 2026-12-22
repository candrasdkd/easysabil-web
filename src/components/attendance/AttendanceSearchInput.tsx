import { Search, X } from 'lucide-react';

interface AttendanceSearchInputProps {
    className: string;
    placeholder: string;
    searchQuery: string;
    onSearchChange: (query: string) => void;
}

export default function AttendanceSearchInput({
    className,
    placeholder,
    searchQuery,
    onSearchChange,
}: AttendanceSearchInputProps) {
    return (
        <div className={className}>
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
                type="text"
                placeholder={placeholder}
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 bg-white rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none text-sm shadow-sm"
            />
            {searchQuery && (
                <button
                    onClick={() => onSearchChange('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                >
                    <X size={16} />
                </button>
            )}
        </div>
    );
}
