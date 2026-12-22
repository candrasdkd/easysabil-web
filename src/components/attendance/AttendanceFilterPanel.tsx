import { GENDER_OPTIONS } from '../../constants/member';
import { isKelompokScoped, isMudaMudiPengurus } from '../../lib/roles';
import type { UserProfile } from '../../types/auth';

interface AttendanceFilterPanelProps {
    profile: UserProfile | null;
    selectedKelompok: string;
    allKelompokOption: { value: string; label: string };
    availableKelompoks: string[];
    onKelompokChange: (kelompok: string) => void;
    selectedGender: string;
    onGenderChange: (gender: string) => void;
    selectedLevel: string;
    levelOptions: readonly string[];
    onLevelChange: (level: string) => void;
}

export default function AttendanceFilterPanel({
    profile,
    selectedKelompok,
    allKelompokOption,
    availableKelompoks,
    onKelompokChange,
    selectedGender,
    onGenderChange,
    selectedLevel,
    levelOptions,
    onLevelChange,
}: AttendanceFilterPanelProps) {
    return (
        <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4 animate-in fade-in">
            <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Kelompok
                </label>
                {profile && isKelompokScoped(profile) ? (
                    <input
                        type="text"
                        readOnly
                        value={profile.kelompok}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-700 font-semibold outline-none text-sm"
                    />
                ) : (
                    <select
                        value={selectedKelompok}
                        onChange={(e) => onKelompokChange(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-white font-semibold text-sm"
                    >
                        <option value={allKelompokOption.value}>{allKelompokOption.label}</option>
                        {availableKelompoks.map(k => (
                            <option key={k} value={k}>{k}</option>
                        ))}
                    </select>
                )}
            </div>

            <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Jenis Kelamin
                </label>
                <select
                    value={selectedGender}
                    onChange={(e) => onGenderChange(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-white font-semibold text-sm"
                >
                    <option value="SEMUA">Semua Jenis Kelamin</option>
                    {GENDER_OPTIONS.map(gender => (
                        <option key={gender} value={gender}>{gender}</option>
                    ))}
                </select>
            </div>

            <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Jenjang / Level
                </label>
                <select
                    value={selectedLevel}
                    onChange={(e) => onLevelChange(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-white font-semibold text-sm"
                >
                    <option value="SEMUA">
                        {isMudaMudiPengurus(profile) ? 'Semua Level Muda/i' : 'Semua Level'}
                    </option>
                    {levelOptions.map(lvl => (
                        <option key={lvl} value={lvl}>{lvl}</option>
                    ))}
                </select>
            </div>
        </div>
    );
}
