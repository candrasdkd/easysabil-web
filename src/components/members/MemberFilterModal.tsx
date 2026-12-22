import { Check, ChevronRight, Filter, X } from 'lucide-react';
import { GENDER_OPTIONS } from '../../constants/member';
import type { Family, Member } from '../../types/member';
import type { DuafaFilter, EducateFilter, MemberStatusFilter } from './memberFilters';

type Props = {
    members: Member[];
    families: Family[];
    showKelompokFilter: boolean;
    memberStatus: MemberStatusFilter;
    onMemberStatusChange: (status: MemberStatusFilter) => void;
    educateFilter: EducateFilter;
    onEducateFilterChange: (filter: EducateFilter) => void;
    duafaFilter: DuafaFilter;
    onDuafaFilterChange: (filter: DuafaFilter) => void;
    selectedKelompok: string;
    onSelectedKelompokChange: (kelompok: string) => void;
    selectedFamily: string;
    onSelectedFamilyChange: (familyName: string) => void;
    familySearchKeyword: string;
    onFamilySearchKeywordChange: (keyword: string) => void;
    isFamilyDropdownOpen: boolean;
    onFamilyDropdownOpenChange: (isOpen: boolean) => void;
    selectedGender: string[];
    onSelectedGenderChange: (genders: string[]) => void;
    selectedLevel: string[];
    onSelectedLevelChange: (levels: string[]) => void;
    onReset: () => void;
    onClose: () => void;
};

export default function MemberFilterModal({
    members,
    families,
    showKelompokFilter,
    memberStatus,
    onMemberStatusChange,
    educateFilter,
    onEducateFilterChange,
    duafaFilter,
    onDuafaFilterChange,
    selectedKelompok,
    onSelectedKelompokChange,
    selectedFamily,
    onSelectedFamilyChange,
    familySearchKeyword,
    onFamilySearchKeywordChange,
    isFamilyDropdownOpen,
    onFamilyDropdownOpenChange,
    selectedGender,
    onSelectedGenderChange,
    selectedLevel,
    onSelectedLevelChange,
    onReset,
    onClose,
}: Props) {
    const filteredFamilyOptions = families.filter(f =>
        f.name.toLowerCase().includes(familySearchKeyword.toLowerCase())
    );

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">

                <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 shrink-0">
                    <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2"><Filter size={18} className="text-blue-600" /> Filter Data</h3>
                    <button onClick={onClose} className="text-slate-400 hover:text-red-500 transition-colors"><X size={20} /></button>
                </div>

                <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar">

                    {/* 1. Status Keaktifan */}
                    <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Status Keaktifan</label>
                        <div className="relative">
                            <select
                                value={memberStatus}
                                onChange={(e) => onMemberStatusChange(e.target.value as MemberStatusFilter)}
                                className="w-full pl-4 pr-10 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none bg-white appearance-none cursor-pointer text-slate-700"
                            >
                                <option value="Aktif">Aktif Saja</option>
                                <option value="Tidak Aktif">Tidak Aktif Saja</option>
                                <option value="Semua">Semua Data</option>
                            </select>
                            <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none rotate-90" size={18} />
                        </div>
                    </div>

                    {/* Status Binaan */}
                    <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Jenis Anggota</label>
                        <div className="relative">
                            <select
                                value={educateFilter}
                                onChange={(e) => onEducateFilterChange(e.target.value as EducateFilter)}
                                className="w-full pl-4 pr-10 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none bg-white appearance-none cursor-pointer text-slate-700"
                            >
                                <option value="Semua">Semua (Jamaah & Binaan)</option>
                                <option value="Jamaah">Jamaah Saja (Bukan Binaan)</option>
                                <option value="Binaan">Binaan Saja</option>
                            </select>
                            <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none rotate-90" size={18} />
                        </div>
                    </div>

                    {/* Status Duafa */}
                    <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Status Duafa</label>
                        <div className="relative">
                            <select
                                value={duafaFilter}
                                onChange={(e) => onDuafaFilterChange(e.target.value as DuafaFilter)}
                                className="w-full pl-4 pr-10 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none bg-white appearance-none cursor-pointer text-slate-700"
                            >
                                <option value="Semua">Semua (Duafa & Non-Duafa)</option>
                                <option value="Duafa">Duafa Saja</option>
                                <option value="Bukan Duafa">Bukan Duafa Saja</option>
                            </select>
                            <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none rotate-90" size={18} />
                        </div>
                    </div>

                    {/* Kelompok Filter (Hanya tampil jika bukan admin kelompok) */}
                    {showKelompokFilter && (
                        <div>
                            <label className="block text-sm font-semibold text-slate-700 mb-2">Kelompok</label>
                            <div className="relative">
                                <select
                                    value={selectedKelompok}
                                    onChange={(e) => onSelectedKelompokChange(e.target.value)}
                                    className="w-full pl-4 pr-10 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none bg-white appearance-none cursor-pointer text-slate-700"
                                >
                                    <option value="">Semua Kelompok</option>
                                    {Array.from(new Set(families.map(f => f.kelompok))).filter(Boolean).sort().map(kelompok => (
                                        <option key={kelompok} value={kelompok}>{kelompok}</option>
                                    ))}
                                </select>
                                <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none rotate-90" size={18} />
                            </div>
                        </div>
                    )}

                    {/* 2. Kepala Keluarga (Searchable / Combobox) */}
                    <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Kepala Keluarga</label>
                        <div className="relative">
                            {isFamilyDropdownOpen && (
                                <div
                                    className="fixed inset-0 z-10"
                                    onClick={() => onFamilyDropdownOpenChange(false)}
                                />
                            )}

                            <div className="relative z-20">
                                <input
                                    type="text"
                                    placeholder="Cari atau pilih keluarga..."
                                    value={familySearchKeyword}
                                    onChange={(e) => {
                                        onFamilySearchKeywordChange(e.target.value);
                                        if (!isFamilyDropdownOpen) onFamilyDropdownOpenChange(true);
                                    }}
                                    onFocus={() => onFamilyDropdownOpenChange(true)}
                                    className="w-full pl-4 pr-10 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none bg-white text-slate-700 placeholder:text-slate-400"
                                />
                                {selectedFamily || familySearchKeyword ? (
                                    <button
                                        onClick={() => {
                                            onSelectedFamilyChange('');
                                            onFamilySearchKeywordChange('');
                                        }}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-red-500 p-1"
                                    >
                                        <X size={16} />
                                    </button>
                                ) : (
                                    <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none rotate-90" size={18} />
                                )}
                            </div>

                            {isFamilyDropdownOpen && (
                                <div className="absolute z-30 mt-2 w-full bg-white border border-slate-200 rounded-xl shadow-xl max-h-60 overflow-y-auto custom-scrollbar animate-in fade-in zoom-in-95 duration-100">
                                    <div
                                        className="px-4 py-2 hover:bg-slate-50 cursor-pointer text-slate-600 italic border-b border-slate-50"
                                        onClick={() => {
                                            onSelectedFamilyChange('');
                                            onFamilySearchKeywordChange('');
                                            onFamilyDropdownOpenChange(false);
                                        }}
                                    >
                                        -- Tampilkan Semua --
                                    </div>
                                    {filteredFamilyOptions.length > 0 ? (
                                        filteredFamilyOptions.map((family) => (
                                            <div
                                                key={family.id}
                                                className={`px-4 py-3 cursor-pointer flex items-center justify-between transition-colors
                                                            ${selectedFamily === family.name ? 'bg-blue-50 text-blue-700 font-medium' : 'text-slate-700 hover:bg-slate-50'}`}
                                                onClick={() => {
                                                    onSelectedFamilyChange(family.name);
                                                    onFamilySearchKeywordChange(family.name);
                                                    onFamilyDropdownOpenChange(false);
                                                }}
                                            >
                                                <span>{family.name}</span>
                                                {selectedFamily === family.name && <Check size={16} className="text-blue-600" />}
                                            </div>
                                        ))
                                    ) : (
                                        <div className="px-4 py-8 text-center text-slate-400 text-sm">
                                            Tidak ada nama keluarga "{familySearchKeyword}"
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Gender */}
                    <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Jenis Kelamin</label>
                        <div className="flex gap-3">
                            {GENDER_OPTIONS.map(g => (
                                <label key={g} className={`flex-1 flex items-center justify-center gap-2 cursor-pointer p-3 border rounded-xl transition-all ${selectedGender.includes(g) ? 'bg-blue-50 border-blue-200 text-blue-700 font-medium' : 'hover:bg-slate-50 border-slate-200 text-slate-600'}`}>
                                    <input
                                        type="checkbox"
                                        checked={selectedGender.includes(g)}
                                        onChange={(e) => {
                                            if (e.target.checked) onSelectedGenderChange([...selectedGender, g]);
                                            else onSelectedGenderChange(selectedGender.filter(x => x !== g));
                                        }}
                                        className="hidden"
                                    />
                                    {g}
                                </label>
                            ))}
                        </div>
                    </div>

                    {/* Level (Dropdown Multi) */}
                    <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Jenjang Pendidikan</label>
                        <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1 custom-scrollbar">
                            {Array.from(new Set(members.map(m => m.level))).filter(Boolean).sort().map(lvl => (
                                <label key={lvl} className={`flex items-center gap-2 cursor-pointer p-2.5 border rounded-lg transition-colors ${selectedLevel.includes(lvl) ? 'bg-blue-50 border-blue-200' : 'hover:bg-slate-50 border-slate-200'}`}>
                                    <input
                                        type="checkbox"
                                        checked={selectedLevel.includes(lvl)}
                                        onChange={(e) => {
                                            if (e.target.checked) onSelectedLevelChange([...selectedLevel, lvl]);
                                            else onSelectedLevelChange(selectedLevel.filter(x => x !== lvl));
                                        }}
                                        className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                                    />
                                    <span className={`text-sm ${selectedLevel.includes(lvl) ? 'text-blue-700 font-medium' : 'text-slate-600'}`}>{lvl}</span>
                                </label>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="px-6 py-4 bg-slate-50 flex justify-end gap-3 border-t border-slate-200 shrink-0">
                    <button
                        onClick={onReset}
                        className="px-4 py-2.5 text-slate-600 font-medium hover:bg-slate-200 rounded-xl transition-colors"
                    >
                        Reset
                    </button>
                    <button
                        onClick={onClose}
                        className="px-6 py-2.5 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200"
                    >
                        Terapkan
                    </button>
                </div>
            </div>
        </div>
    );
}
