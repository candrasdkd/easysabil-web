import type { ReactNode } from 'react';
import dayjs from 'dayjs';
import { ArrowDown, ArrowUp, ArrowUpDown, Edit, Search, Trash2 } from 'lucide-react';
import { formatAge } from '../../lib/formatters';
import type { Member } from '../../types/member';
import type { MemberSortConfig } from './memberFilters';
import type { MemberTableColumn } from './memberTableColumns';

type Props = {
    columns: MemberTableColumn[];
    members: Member[];
    searchText: string;
    sortConfig: MemberSortConfig;
    showKelompok: boolean;
    isMudaMudi: boolean;
    onSort: (key: keyof Member) => void;
    onOpen: (member: Member) => void;
    onEdit: (member: Member) => void;
    onDelete: (member: Member) => void;
};

const Badge = ({ children, color }: { children: ReactNode, color: 'green' | 'red' | 'gray' | 'blue' }) => {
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

const SortIcon = ({ columnKey, sortConfig }: { columnKey: keyof Member; sortConfig: MemberSortConfig }) => {
    if (sortConfig.key !== columnKey) return <ArrowUpDown size={14} className="text-slate-400 opacity-50" />;
    return sortConfig.direction === 'asc'
        ? <ArrowUp size={14} className="text-blue-600" />
        : <ArrowDown size={14} className="text-blue-600" />;
};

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

export default function MemberTable({
    columns,
    members,
    searchText,
    sortConfig,
    showKelompok,
    isMudaMudi,
    onSort,
    onOpen,
    onEdit,
    onDelete,
}: Props) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
                <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 font-semibold">
                        {columns.map((col) => (
                            <th
                                key={col.key}
                                className={`px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors ${col.width}`}
                                onClick={() => onSort(col.key)}
                            >
                                <div className="flex items-center gap-2">
                                    {col.label}
                                    <SortIcon columnKey={col.key} sortConfig={sortConfig} />
                                </div>
                            </th>
                        ))}
                        <th className="px-6 py-4 text-center w-24 sticky right-0 bg-slate-50 z-20 shadow-[-5px_0_10px_-5px_rgba(0,0,0,0.05)]">Aksi</th>
                    </tr>
                </thead>
                <tbody className="text-sm text-slate-700 divide-y divide-slate-100">
                    {members.length > 0 ? members.map((row) => (
                        <tr
                            key={row.uuid}
                            className="hover:bg-blue-50 transition-colors cursor-pointer group"
                            onClick={() => onOpen(row)}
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
                            {showKelompok && (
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
                                        onClick={() => onEdit(row)}
                                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-white rounded-lg transition-colors"
                                        title="Edit"
                                    >
                                        <Edit size={16} />
                                    </button>
                                    <button
                                        onClick={() => onDelete(row)}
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
                            <td colSpan={columns.length + 1} className="px-6 py-12 text-center text-slate-500">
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
    );
}
