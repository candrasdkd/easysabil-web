import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../../contexts/auth';
import { canManageMudaMudiInfo, isKelompokScoped } from '../../lib/roles';
import toast from 'react-hot-toast';
import { useParams } from 'react-router';
import {
    Loader2,
    Save,
    XCircle,
    ChevronLeft,
    User,
    Users,
    GraduationCap,
    Heart,
    Search,
    ChevronDown,
    X,
    Activity,
    ListOrdered,
    Tag,
    HandHeart,
    Briefcase,
    BookOpen
} from 'lucide-react';
import { type Family } from '../../types/member';
import { formatAge } from '../../lib/formatters';
import { getErrorMessage } from '../../lib/errors';
import CustomDatePicker from '../common/CustomDatePicker';
import { logAudit } from '../../repositories/auditLogsRepository';
import {
    getMemberDocument,
    getMudaMudiInfo,
    updateMemberWithMudaMudiInfo,
    updateMember,
} from '../../repositories/membersRepository';
import { useMembersStore, useRoleMembersStore } from '../../store/membersStore';
import { useFamiliesStore } from '../../store/familiesStore';
import {
    GENDER_OPTIONS,
    LEVEL_OPTIONS,
    MARRIAGE_STATUS,
    MARRIAGE_STATUS_OPTIONS,
    MARRIED_LEVEL,
    OCCUPATION_STATUS_OPTIONS,
    SAMBUNG_NGAJI_STATUS_OPTIONS,
    isMudaMudiLevel,
} from '../../constants/member';


const Label = ({ children, required }: { children: React.ReactNode, required?: boolean }) => (
    <label className="block text-sm font-medium text-slate-700 mb-1.5">
        {children} {required && <span className="text-red-500">*</span>}
    </label>
);

export default function MemberEdit() {
    const { id } = useParams();

    // --- FORM STATE ---
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLoadingDetail, setIsLoadingDetail] = useState(true);
    const { profile } = useAuth();

    // --- STATE UNTUK SEARCHABLE KELUARGA (dari Zustand store ter-cache) ---
    const { families: keluargaOptions, loading: loadingKeluarga, fetchFamilies } = useFamiliesStore();
    const [isFamilyDropdownOpen, setIsFamilyDropdownOpen] = useState(false);
    const [familySearch, setFamilySearch] = useState('');
    const familyDropdownRef = useRef<HTMLDivElement>(null);

    const [errorList, setErrorList] = useState<string[]>([]);
    const [openErrorModal, setOpenErrorModal] = useState(false);

    const INITIAL_FORM_VALUES = {
        family_id: '',
        family_name: '',
        name: '',
        alias: '',
        date_of_birth: '',
        gender: '',
        level: '',
        marriage_status: '',
        kelompok: '',
        is_educate: false,
        age: '0 Bulan',
        is_active: true,
        is_duafa: false,
        order: null as number | null,
        occupation_status: '',
        sambung_ngaji_status: ''
    };

    const [formValues, setFormValues] = useState(INITIAL_FORM_VALUES);
    const [originalData, setOriginalData] = useState<Record<string, unknown> | null>(null);
    // Info Muda/i gagal dimuat: field-nya dikunci dan tidak ikut disimpan,
    // supaya nilai yang tersimpan tidak tertimpa kosong.
    const [mudaMudiLoadFailed, setMudaMudiLoadFailed] = useState(false);

    const filteredKeluarga = keluargaOptions.filter(k =>
        k.name.toLowerCase().includes(familySearch.toLowerCase())
    );


    const fetchMemberDetail = useCallback(async (uuid: string) => {
        setIsLoadingDetail(true);
        try {
            const data = await getMemberDocument(uuid);
            if (!data) {
                toast.error('Gagal memuat data member');
                setIsLoadingDetail(false);
                return;
            }

            let occupationStatus = '';
            let sambungNgajiStatus = '';
            let mudaMudiFailed = false;

            // Dimuat walau jenjang tersimpan bukan Muda/i: kalau jenjang diubah
            // ke Muda/i di form ini, nilai lama tetap tampil dan tidak tertimpa.
            if (canManageMudaMudiInfo(profile)) {
                // Data lama mungkin masih tersimpan di dokumen utama.
                occupationStatus = data.occupation_status || '';
                sambungNgajiStatus = data.sambung_ngaji_status || '';
                try {
                    const mmData = await getMudaMudiInfo(uuid);
                    if (mmData) {
                        occupationStatus = mmData.occupation_status || '';
                        sambungNgajiStatus = mmData.sambung_ngaji_status || '';
                    }
                } catch (err) {
                    console.error("Error fetching muda mudi info detail:", err);
                    mudaMudiFailed = true;
                }
            }
            setMudaMudiLoadFailed(mudaMudiFailed);

            setFormValues({
                family_id: data.family_id ? String(data.family_id) : '',
                family_name: data.family_name || '',
                name: data.name || '',
                alias: data.alias || '',
                date_of_birth: data.date_of_birth || '',
                gender: data.gender || '',
                level: data.level || '',
                marriage_status: data.marriage_status || '',
                kelompok: data.kelompok || '',
                is_educate: data.is_educate || false,
                age: data.date_of_birth ? formatAge(data.date_of_birth) : '-',
                is_active: data.is_active ?? true,
                is_duafa: data.is_duafa ?? false,
                order: data.order,
                occupation_status: occupationStatus,
                sambung_ngaji_status: sambungNgajiStatus
            });
            // Nilai Muda/i yang tampil di form (dari subcollection atau salinan lama)
            // ikut disimpan, supaya audit log hanya mencatat yang benar-benar berubah.
            setOriginalData({ ...data, occupation_status: occupationStatus, sambung_ngaji_status: sambungNgajiStatus });

            if (data.family_name) {
                setFamilySearch(data.family_name);
            }

            setIsLoadingDetail(false);
        } catch (error) {
            console.error("Error fetching member detail:", error);
            toast.error('Gagal memuat data detail');
            setIsLoadingDetail(false);
        }
    }, [profile]);

    // --- EFFECTS ---
    useEffect(() => {
        if (id) {
            if (profile) {
                fetchFamilies(profile);
            }
            fetchMemberDetail(id);
        }
    }, [id, profile, fetchFamilies, fetchMemberDetail]);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (familyDropdownRef.current && !familyDropdownRef.current.contains(event.target as Node)) {
                setIsFamilyDropdownOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // --- HANDLERS ---


    const updateFormValue = (name: string, value: string | number | boolean | null) => {
        setFormValues(prev => {
            const newState = { ...prev, [name]: value };
            if (name === 'date_of_birth') {
                newState.age = typeof value === 'string' && value ? formatAge(value) : '-';
            }
            if (name === 'marriage_status' && value === MARRIAGE_STATUS.MARRIED) {
                newState.level = MARRIED_LEVEL;
            }
            return newState;
        });
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        let finalValue: string | number | boolean | null = value;

        if (type === 'checkbox') {
            finalValue = (e.target as HTMLInputElement).checked;
        }

        if (name === 'order') {
            finalValue = value === '' ? null : parseInt(value);
        }

        updateFormValue(name, finalValue);
    };

    const handleSelectFamily = (family: Family) => {
        setFormValues(prev => ({ ...prev, family_id: String(family.id), family_name: family.name }));
        setFamilySearch(family.name);
        setIsFamilyDropdownOpen(false);
    };

    const handleClearFamily = () => {
        setFormValues(prev => ({ ...prev, family_id: '', family_name: '' }));
        setFamilySearch('');
    };

    const validateForm = () => {
        const errors: string[] = [];
        if (!formValues.name?.trim()) errors.push("Nama lengkap wajib diisi");
        if (!formValues.gender) errors.push("Jenis kelamin wajib dipilih");
        if (!formValues.kelompok) errors.push("Kelompok wajib dipilih");
        if (!formValues.level) errors.push("Jenjang wajib dipilih");
        if (!formValues.marriage_status) errors.push("Status pernikahan wajib dipilih");

        if (!formValues.is_educate) {
            if (!formValues.family_id) errors.push("Keluarga belum dipilih");
            if (!formValues.date_of_birth) errors.push("Tanggal lahir wajib diisi");
        }
        return errors;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const errors = validateForm();
        if (errors.length > 0) {
            setErrorList(errors);
            setOpenErrorModal(true);
            return;
        }

        setIsSubmitting(true);
        // 5. Loading Toast State
        const toastId = toast.loading('Menyimpan perubahan...');


        try {
            const selectedFamily = keluargaOptions.find(k => String(k.id) === formValues.family_id);
            const body = {
                name: formValues.name,
                alias: formValues.alias,
                date_of_birth: formValues.date_of_birth,
                gender: formValues.gender,
                level: formValues.level,
                age: formValues.age,
                marriage_status: formValues.marriage_status,
                kelompok: formValues.kelompok,
                family_id: selectedFamily ? selectedFamily.id : formValues.family_id,
                family_name: selectedFamily ? selectedFamily.name : familySearch,
                is_educate: formValues.is_educate,
                is_active: formValues.is_active,
                is_duafa: formValues.is_duafa,
                // Dokumen lama bisa belum punya `order`; Firestore menolak `undefined`.
                ...(formValues.order !== undefined ? { order: formValues.order } : {}),
            };

            // Info Muda/i hanya disimpan di subcollection (dibatasi rules untuk pengurus
            // Muda/i). Pengurus lain tidak pernah menyentuh field ini, jadi tidak lagi
            // mengosongkannya. Dokumen utama dan info Muda/i disimpan dalam satu
            // batch, dan salinan lama di dokumen utama ikut dihapus.
            const canEditMudaMudi = canManageMudaMudiInfo(profile)
                && isMudaMudiLevel(formValues.level)
                && !mudaMudiLoadFailed;
            if (canEditMudaMudi) {
                await updateMemberWithMudaMudiInfo(id as string, body, {
                    occupation_status: formValues.occupation_status || '',
                    sambung_ngaji_status: formValues.sambung_ngaji_status || '',
                }, profile?.uid || '');
            } else {
                await updateMember(id as string, body);
            }

            // Hitung perubahan (diff)
            const changes: Record<string, { old: unknown, new: unknown }> = {};
            if (originalData) {
                Object.entries(body).forEach(([key, newVal]) => {
                    const oldVal = originalData[key];

                    // Simple comparison
                    if (JSON.stringify(newVal) !== JSON.stringify(oldVal)) {
                        // Special case for date_of_birth where one might be empty string and other undefined/null
                        if (!newVal && !oldVal) return;
                        changes[key] = { old: oldVal, new: newVal };
                    }
                });
            }

            if (canEditMudaMudi) {
                (['occupation_status', 'sambung_ngaji_status'] as const).forEach((key) => {
                    const oldVal = (originalData?.[key] as string | undefined) || '';
                    const newVal = formValues[key] || '';
                    if (oldVal !== newVal) changes[key] = { old: oldVal, new: newVal };
                });
            }

            await logAudit('UPDATE', 'MEMBER', id as string, formValues.name, profile, changes, `Mengubah data anggota: ${formValues.name}`);

            useMembersStore.getState().invalidate();
            useRoleMembersStore.getState().invalidate();

            // 6. Sukses Toast Update
            toast.success('Data berhasil diperbarui', { id: toastId });
            window.history.back();

        } catch (error: unknown) {
            // 7. Error Toast Update
            toast.error(`Gagal update: ${getErrorMessage(error)}`, { id: toastId });
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isLoadingDetail) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="animate-spin text-blue-600" size={32} />
                    <p className="text-slate-500 font-medium">Sedang mengambil data member...</p>
                </div>
            </div>
        );
    }

    // --- RENDER FORM ---
    return (
        <div className="min-h-screen bg-slate-50 pb-20 pt-8 px-4 sm:px-6">

            <div className="max-w-4xl mx-auto">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                    <div className="flex items-center gap-4">
                        <button onClick={() => window.history.back()} className="p-2 rounded-full bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"><ChevronLeft size={20} /></button>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-900">Edit Data Member</h1>
                            <p className="text-slate-500 text-sm">Perbarui informasi sensus penduduk.</p>
                        </div>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="p-6 sm:p-8 border-b border-slate-200 bg-slate-50/30">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {!formValues.is_duafa && (
                                <label className="flex items-center gap-3 p-4 border border-slate-200 rounded-xl bg-white cursor-pointer hover:border-blue-300 transition-colors">
                                    <input type="checkbox" name="is_educate" checked={formValues.is_educate} onChange={handleChange} className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500 border-gray-300" />
                                    <div>
                                        <span className="font-semibold text-slate-800 block text-sm">Status Binaan</span>
                                        <span className="text-xs text-slate-500">Masih sekolah/binaan</span>
                                    </div>
                                </label>
                            )}

                            <label className="flex items-center gap-3 p-4 border border-slate-200 rounded-xl bg-white cursor-pointer hover:border-emerald-300 transition-colors">
                                <input type="checkbox" name="is_active" checked={formValues.is_active} onChange={handleChange} className="w-5 h-5 text-emerald-600 rounded focus:ring-emerald-500 border-gray-300" />
                                <div>
                                    <div className="flex items-center gap-1.5 font-semibold text-slate-800 text-sm">
                                        <Activity size={14} className="text-emerald-500" /> Keaktifan
                                    </div>
                                    <span className="text-xs text-slate-500">Anggota aktif di sistem</span>
                                </div>
                            </label>

                            {!formValues.is_educate && (
                                <label className="flex items-center gap-3 p-4 border border-slate-200 rounded-xl bg-white cursor-pointer hover:border-rose-300 transition-colors">
                                    <input type="checkbox" name="is_duafa" checked={formValues.is_duafa} onChange={handleChange} className="w-5 h-5 text-rose-600 rounded focus:ring-rose-500 border-gray-300" />
                                    <div>
                                        <div className="flex items-center gap-1.5 font-semibold text-slate-800 text-sm">
                                            <HandHeart size={14} className="text-rose-500" /> Status Duafa
                                        </div>
                                        <span className="text-xs text-slate-500">Penerima bantuan</span>
                                    </div>
                                </label>
                            )}
                        </div>
                    </div>

                    <div className="p-6 sm:p-8 border-b border-slate-100">
                        <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2 mb-6">
                            <div className="p-1.5 bg-blue-100 text-blue-600 rounded-lg"><User size={18} /></div>
                            Identitas Personal
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                            <div className="md:col-span-1">
                                <Label required>Nama Lengkap</Label>
                                <input
                                    type="text"
                                    name="name"
                                    required
                                    value={formValues.name}
                                    onChange={handleChange}
                                    placeholder="Sesuai KTP / KK"
                                    className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none"
                                />
                            </div>

                            {!formValues.is_educate && (
                                <div className="md:col-span-1">
                                    <Label>Nama Panggilan (Alias)</Label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            name="alias"
                                            value={formValues.alias}
                                            onChange={handleChange}
                                            placeholder="Nama panggilan..."
                                            className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none"
                                        />
                                        <Tag className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                                    </div>
                                </div>
                            )}

                            {!formValues.is_educate && (
                                <div className="md:col-span-2" ref={familyDropdownRef}>
                                    <Label required>Kepala Keluarga (KK)</Label>
                                    <div className="relative">
                                        <div
                                            className="relative flex items-center"
                                            onClick={() => { if (!loadingKeluarga) setIsFamilyDropdownOpen(true) }}
                                        >
                                            <div className="absolute left-4 text-slate-400">
                                                {loadingKeluarga ? <Loader2 className="animate-spin" size={18} /> : <Search size={18} />}
                                            </div>
                                            <input
                                                type="text"
                                                placeholder={loadingKeluarga ? "Memuat..." : "Cari keluarga..."}
                                                value={familySearch}
                                                onChange={(e) => {
                                                    setFamilySearch(e.target.value);
                                                    setIsFamilyDropdownOpen(true);
                                                    if (formValues.family_id) setFormValues(prev => ({ ...prev, family_id: '' }));
                                                }}
                                                onFocus={() => setIsFamilyDropdownOpen(true)}
                                                className="w-full pl-11 pr-10 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none"
                                            />
                                            <div className="absolute right-3 flex items-center gap-1">
                                                {formValues.family_id && (
                                                    <button type="button" onClick={(e) => { e.stopPropagation(); handleClearFamily(); }} className="p-1 text-slate-400 hover:text-red-500">
                                                        <X size={16} />
                                                    </button>
                                                )}
                                                <ChevronDown size={16} className={`text-slate-400 transition-transform ${isFamilyDropdownOpen ? 'rotate-180' : ''}`} />
                                            </div>
                                        </div>
                                        {isFamilyDropdownOpen && (
                                            <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-60 overflow-y-auto">
                                                {filteredKeluarga.length > 0 ? (
                                                    filteredKeluarga.map(family => (
                                                        <div
                                                            key={family.id}
                                                            onClick={() => handleSelectFamily(family)}
                                                            className={`px-4 py-3 cursor-pointer hover:bg-blue-50 transition-colors border-b border-slate-50 last:border-0 flex items-center justify-between
                                                                ${String(family.id) === formValues.family_id ? 'bg-blue-50 text-blue-700 font-medium' : 'text-slate-700'}
                                                            `}
                                                        >
                                                            {family.name}
                                                            {String(family.id) === formValues.family_id && <Users size={16} className="text-blue-600" />}
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="px-4 py-6 text-center text-slate-500 text-sm">Keluarga tidak ditemukan.</div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {!formValues.is_educate && (
                                <div>
                                    <Label required>Tanggal Lahir</Label>
                                    <CustomDatePicker
                                        value={formValues.date_of_birth}
                                        onChange={(value) => updateFormValue('date_of_birth', value)}
                                    />
                                </div>
                            )}
                            {!formValues.is_educate && (
                                <div>
                                    <Label>Umur</Label>
                                    <input type="text" value={formValues.age} readOnly className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 outline-none" />
                                </div>
                            )}
                            <div>
                                <Label required>Jenis Kelamin</Label>
                                <div className="relative">
                                    <select name="gender" required value={formValues.gender} onChange={handleChange} className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-white appearance-none pr-10">
                                        <option value="">-- Pilih --</option>
                                        {GENDER_OPTIONS.map(gender => (
                                            <option key={gender} value={gender}>{gender}</option>
                                        ))}
                                    </select>
                                    <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="p-6 sm:p-8 bg-slate-50/50">
                        <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2 mb-6">
                            <div className="p-1.5 bg-emerald-100 text-emerald-600 rounded-lg"><GraduationCap size={18} /></div>
                            Status Sosial & Admin
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Kelompok */}
                            {!isKelompokScoped(profile) && (
                                <div className="md:col-span-2">
                                    <Label required>Kelompok</Label>
                                    <div className="relative">
                                        <select name="kelompok" required value={formValues.kelompok} onChange={handleChange} className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-white appearance-none pr-10">
                                            <option value="">-- Pilih Kelompok --</option>
                                            {Array.from(new Set(keluargaOptions.map(f => f.kelompok))).filter(Boolean).sort().map(kelompok => (
                                                <option key={kelompok} value={kelompok}>{kelompok}</option>
                                            ))}
                                        </select>
                                        <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                    </div>
                                </div>
                            )}

                            {/* Jenjang & Status Pernikahan */}

                            <div>
                                <Label required>Jenjang Pembinaan</Label>
                                <div className="relative">
                                    <select name="level" required value={formValues.level} onChange={handleChange} className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-white appearance-none pr-10">
                                        <option value="">-- Pilih Jenjang --</option>
                                        {LEVEL_OPTIONS.map(({ value, label }) => (
                                            <option key={value} value={value}>{label}</option>
                                        ))}
                                    </select>
                                    <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                </div>
                            </div>

                            <div>
                                <Label required>Status Pernikahan</Label>
                                <div className="relative">
                                    <Heart className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                                    <select name="marriage_status" required value={formValues.marriage_status} onChange={handleChange} className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-white appearance-none">
                                        <option value="">-- Pilih Status --</option>
                                        {MARRIAGE_STATUS_OPTIONS.map(status => (
                                            <option key={status} value={status}>{status}</option>
                                        ))}
                                    </select>
                                    <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                </div>
                            </div>

                            {/* --- INPUT URUTAN --- */}
                            {!formValues.is_educate && (
                                <div className="md:col-span-2">
                                    <Label>Urutan dalam Absen</Label>
                                    <div className="relative">
                                        <input
                                            type="number"
                                            name="order"
                                            value={formValues.order ?? ''}
                                            onChange={handleChange}
                                            placeholder="Contoh: 1 (Kepala Keluarga), 2 (Istri), dst"
                                            className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none"
                                        />
                                        <ListOrdered className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Informasi Khusus Muda/i (Pekerjaan/Pendidikan & Sambung Ngaji) */}
                    {canManageMudaMudiInfo(profile) && isMudaMudiLevel(formValues.level) && (
                        <div className="p-6 sm:p-8 bg-blue-50/40 border-t border-slate-100">
                            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2 mb-6">
                                <div className="p-1.5 bg-blue-100 text-blue-600 rounded-lg"><Briefcase size={18} /></div>
                                Informasi Khusus Muda/i
                            </h3>
                            {mudaMudiLoadFailed && (
                                <p className="-mt-3 mb-6 text-sm text-amber-700">
                                    Info Muda/i gagal dimuat, jadi tidak bisa diubah sekarang. Data lain tetap bisa disimpan; muat ulang halaman untuk mencoba lagi.
                                </p>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <Label>Status Pekerjaan / Pelajar</Label>
                                    <div className="relative">
                                        <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                                        <select
                                            name="occupation_status"
                                            value={formValues.occupation_status}
                                            onChange={handleChange}
                                            disabled={mudaMudiLoadFailed}
                                            className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-white appearance-none"
                                        >
                                            <option value="">-- Pilih Status --</option>
                                            {OCCUPATION_STATUS_OPTIONS.map(opt => (
                                                <option key={opt} value={opt}>{opt}</option>
                                            ))}
                                        </select>
                                        <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                    </div>
                                </div>

                                <div>
                                    <Label>Status Sambung Ngaji</Label>
                                    <div className="relative">
                                        <BookOpen className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                                        <select
                                            name="sambung_ngaji_status"
                                            value={formValues.sambung_ngaji_status}
                                            onChange={handleChange}
                                            disabled={mudaMudiLoadFailed}
                                            className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none bg-white appearance-none"
                                        >
                                            <option value="">-- Pilih Status --</option>
                                            {SAMBUNG_NGAJI_STATUS_OPTIONS.map(opt => (
                                                <option key={opt} value={opt}>{opt}</option>
                                            ))}
                                        </select>
                                        <ChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="p-6 sm:p-8 border-t border-slate-100 bg-white flex flex-col-reverse sm:flex-row justify-end gap-3">
                        <button type="button" onClick={() => window.history.back()} className="px-6 py-3 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 transition-colors">Batal</button>
                        <button type="submit" disabled={isSubmitting} className="px-8 py-3 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed">{isSubmitting ? <Loader2 className="animate-spin" /> : <Save size={18} />} Update Data</button>
                    </div>
                </form>
            </div>

            {openErrorModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6">
                        <div className="flex items-center gap-3 text-red-600 mb-4"><XCircle size={24} /><h3 className="text-lg font-bold">Data Belum Lengkap</h3></div>
                        <ul className="space-y-2 mb-6 text-sm text-slate-600">{errorList.map((err, idx) => (<li key={idx} className="flex items-start gap-2"><span className="text-red-400 mt-0.5">•</span> {err}</li>))}</ul>
                        <button onClick={() => setOpenErrorModal(false)} className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-xl transition-colors">Perbaiki Data</button>
                    </div>
                </div>
            )}
        </div>
    );
}
