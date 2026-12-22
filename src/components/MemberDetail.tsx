import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router';
import { getDoc, doc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase/client';
import { useAuth } from '../contexts/auth';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import toast from 'react-hot-toast';
import {
    ArrowLeft,
    Edit,
    Trash2,
    Loader2,
    User,
    Calendar,
    Users,
    GraduationCap,
    Heart,
    Activity,
    HandHeart,
    BookOpen,
    Hash,
    Tag,
    AlertTriangle,
    Briefcase,
    type LucideIcon,
} from 'lucide-react';
import { type Member } from '../types/Member';
import { useMembersStore, useRoleMembersStore } from '../store/membersStore';
import {
    isMudaMudiRole,
    isMudaMudiLevel,
    type MudaMudiInfo
} from '../constants/mudaMudiOptions';
import { getErrorMessage } from '../lib/errors';
import { formatAge } from '../utils/formatters';
import { logAudit } from '../utils/auditLogger';

dayjs.locale('id');



// --- Helper Component: Detail Item ---
const DetailItem = ({ icon: Icon, label, value, subValue }: { icon: LucideIcon, label: string, value: React.ReactNode, subValue?: string }) => (
    <div className="flex items-start gap-4 p-4 bg-slate-50/50 border border-slate-100 rounded-2xl hover:border-blue-100 transition-colors">
        <div className="p-2.5 bg-white border border-slate-200 rounded-xl text-slate-500 shadow-sm">
            <Icon size={20} />
        </div>
        <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-0.5">{label}</p>
            <div className="font-semibold text-slate-800 text-lg leading-tight">{value || '-'}</div>
            {subValue && <p className="text-sm text-slate-500 mt-1">{subValue}</p>}
        </div>
    </div>
);

// --- Helper Component: Badge ---
interface StatusBadgeProps {
    active: boolean;
    activeText: string;
    inactiveText: string;
    color: 'green' | 'blue';
}

const StatusBadge = ({ active, activeText, inactiveText, color }: StatusBadgeProps) => {
    const bg = active
        ? (color === 'green' ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-blue-100 text-blue-700 border-blue-200')
        : 'bg-slate-100 text-slate-500 border-slate-200';

    return (
        <div className={`px-3 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 ${bg}`}>
            <div className={`w-1.5 h-1.5 rounded-full ${active ? (color === 'green' ? 'bg-emerald-500' : 'bg-blue-500') : 'bg-slate-400'}`}></div>
            {active ? activeText : inactiveText}
        </div>
    );
};

export default function MemberShow() {
    const { id } = useParams();
    const navigate = useNavigate();
    // const notifications = useNotifications(); // Hapus ini

    const { profile } = useAuth();

    // --- State ---
    const [member, setMember] = useState<Member | null>(null);
    const [mudaMudiInfo, setMudaMudiInfo] = useState<MudaMudiInfo | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const [openDeleteConfirm, setOpenDeleteConfirm] = useState(false);

    // --- Fetch Data ---
    const fetchMember = useCallback(async () => {
        setIsLoading(true);
        try {
            const docRef = doc(db, 'sensus', id as string);
            const docSnap = await getDoc(docRef);

            if (!docSnap.exists()) {
                throw new Error("Data tidak ditemukan");
            }
            // ID dokumen harus menang atas field `uuid` lama di data, supaya edit/hapus
            // selalu mengenai dokumen yang benar.
            const memberData = { ...docSnap.data(), uuid: docSnap.id } as Member;
            setMember(memberData);

            if (profile && isMudaMudiRole(profile.status) && isMudaMudiLevel(memberData.level)) {
                try {
                    const mmSnap = await getDoc(doc(db, 'sensus', docSnap.id, 'muda_mudi_info', 'detail'));
                    if (mmSnap.exists()) {
                        setMudaMudiInfo(mmSnap.data() as MudaMudiInfo);
                    } else if (memberData.occupation_status || memberData.sambung_ngaji_status) {
                        // Data lama yang masih tersimpan di dokumen utama.
                        setMudaMudiInfo({
                            occupation_status: memberData.occupation_status,
                            sambung_ngaji_status: memberData.sambung_ngaji_status,
                        });
                    } else {
                        setMudaMudiInfo(null);
                    }
                } catch (err) {
                    console.error("Error fetching subcollection muda_mudi_info:", err);
                }
            }
        } catch (err: unknown) {
            // 2. Ganti error fetch
            toast.error(`Gagal memuat data: ${getErrorMessage(err)}`);
        } finally {
            setIsLoading(false);
        }
    }, [id, profile]);

    useEffect(() => {
        fetchMember();
    }, [fetchMember]);

    // --- Handlers ---

    const executeAction = (action: 'edit' | 'delete') => {
        if (action === 'edit') {
            navigate(`/members/${id}/edit`);
        } else if (action === 'delete') {
            setOpenDeleteConfirm(true);
        }
    };

    const confirmDelete = async () => {
        if (!member) return;

        // 5. Tambahkan loading UX saat hapus
        const toastId = toast.loading('Menghapus data...');
        setIsLoading(true);
        try {
            await deleteDoc(doc(db, 'sensus', member.uuid));
            await logAudit('DELETE', 'MEMBER', member.uuid, member.name, profile, null, `Menghapus anggota: ${member.name}`);

            useMembersStore.getState().invalidate();
            useRoleMembersStore.getState().invalidate();

            // 6. Sukses hapus (update toast loading jadi sukses)
            toast.success('Data berhasil dihapus', { id: toastId });
            navigate('/members');
        } catch (err: unknown) {
            // 7. Error hapus
            toast.error(getErrorMessage(err, 'Gagal menghapus data'), { id: toastId });
            setIsLoading(false);
        }
    };



    // --- Render Loading ---
    if (isLoading) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3">
                <Loader2 className="animate-spin text-blue-600" size={32} />
                <p className="text-slate-500 font-medium">Memuat data anggota...</p>
            </div>
        );
    }

    if (!member) return null;

    const pageTitle = member.family_name?.startsWith('Rantau')
        ? 'Anggota Perantauan'
        : `Keluarga ${member.family_name}`;

    return (
        <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8 font-sans text-slate-900">

            {/* Header Navigation */}
            <div className="max-w-5xl mx-auto flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate('/members')}
                        className="p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 text-slate-600 transition-colors shadow-sm"
                    >
                        <ArrowLeft size={20} />
                    </button>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900">{member.name}</h1>
                        <p className="text-sm text-slate-500 flex items-center gap-2">
                            {pageTitle}
                            {member.alias && <span className="bg-blue-50 text-blue-600 px-2 py-0.5 rounded text-xs font-bold border border-blue-100">Alias: {member.alias}</span>}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={() => executeAction('edit')}
                        className="flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-200 text-slate-700 font-medium rounded-xl hover:bg-slate-50 hover:border-blue-200 hover:text-blue-700 transition-all shadow-sm"
                    >
                        <Edit size={18} /> <span className="hidden sm:inline">Edit</span>
                    </button>
                    <button
                        onClick={() => executeAction('delete')}
                        className="flex items-center gap-2 px-5 py-2.5 bg-rose-50 border border-rose-100 text-rose-600 font-medium rounded-xl hover:bg-rose-100 transition-all shadow-sm"
                    >
                        <Trash2 size={18} /> <span className="hidden sm:inline">Hapus</span>
                    </button>
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Left Column: Main Identity */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                                <User size={24} />
                            </div>
                            <h2 className="text-xl font-bold text-slate-800">Informasi Personal</h2>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <DetailItem
                                icon={User}
                                label="Nama Lengkap"
                                value={member.name}
                                subValue={member.alias ? `Panggilan: ${member.alias}` : undefined}
                            />
                            <DetailItem
                                icon={Hash}
                                label="Jenis Kelamin"
                                value={member.gender}
                            />
                            <DetailItem
                                icon={Calendar}
                                label="Tanggal Lahir"
                                value={member.date_of_birth ? dayjs(member.date_of_birth).format('DD MMMM YYYY') : '-'}
                                subValue={formatAge(member.date_of_birth)}
                            />
                            <DetailItem
                                icon={Heart}
                                label="Status Pernikahan"
                                value={member.marriage_status}
                            />
                        </div>
                    </div>

                    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                                <GraduationCap size={24} />
                            </div>
                            <h2 className="text-xl font-bold text-slate-800">Sosial & Keluarga</h2>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <DetailItem
                                icon={Users}
                                label="Keluarga"
                                value={member.family_name}
                            />
                            <DetailItem
                                icon={Tag}
                                label="Urutan di Absen"
                                value={member.order ? `Urutan ke-${member.order}` : '-'}
                            />
                            <DetailItem
                                icon={BookOpen}
                                label="Jenjang Pembinaan"
                                value={member.level}
                            />
                            <DetailItem
                                icon={Users}
                                label="Kelompok"
                                value={member.kelompok || '-'}
                            />
                        </div>
                    </div>

                    {profile && isMudaMudiRole(profile.status) && isMudaMudiLevel(member.level) && (
                        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-blue-100 shadow-sm bg-gradient-to-br from-white to-blue-50/30">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="p-2 bg-blue-100 text-blue-700 rounded-lg">
                                    <Briefcase size={24} />
                                </div>
                                <h2 className="text-xl font-bold text-slate-800">Informasi Khusus Muda/i</h2>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <DetailItem
                                    icon={Briefcase}
                                    label="Status Pekerjaan / Pelajar"
                                    value={mudaMudiInfo?.occupation_status || 'Belum diisi'}
                                />
                                <DetailItem
                                    icon={BookOpen}
                                    label="Status Sambung Ngaji"
                                    value={mudaMudiInfo?.sambung_ngaji_status || 'Belum diisi'}
                                />
                            </div>
                        </div>
                    )}
                </div>

                {/* Right Column: Status Cards */}
                <div className="space-y-6">
                    <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm h-full">
                        <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Status Keanggotaan</h3>

                        <div className="space-y-4">
                            {/* Is Active */}
                            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <div className="flex items-center gap-3">
                                    <div className={`p-2 rounded-xl ${member.is_active ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-200 text-slate-500'}`}>
                                        <Activity size={20} />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-slate-700">Sambung Aktif</p>
                                        <p className="text-xs text-slate-500">Status kehadiran</p>
                                    </div>
                                </div>
                                <StatusBadge active={member.is_active} activeText="Aktif" inactiveText="Non-Aktif" color="green" />
                            </div>

                            {/* Is Binaan */}
                            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <div className="flex items-center gap-3">
                                    <div className={`p-2 rounded-xl ${member.is_educate ? 'bg-blue-100 text-blue-600' : 'bg-slate-200 text-slate-500'}`}>
                                        <BookOpen size={20} />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-slate-700">Dalam Binaan</p>
                                        <p className="text-xs text-slate-500">Status pendidikan</p>
                                    </div>
                                </div>
                                <StatusBadge active={member.is_educate} activeText="Ya" inactiveText="Tidak" color="blue" />
                            </div>

                            {/* Is Duafa */}
                            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <div className="flex items-center gap-3">
                                    <div className={`p-2 rounded-xl ${member.is_duafa ? 'bg-rose-100 text-rose-600' : 'bg-slate-200 text-slate-500'}`}>
                                        <HandHeart size={20} />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-slate-700">Kategori Duafa</p>
                                        <p className="text-xs text-slate-500">Penerima bantuan</p>
                                    </div>
                                </div>
                                <StatusBadge active={member.is_duafa} activeText="Ya" inactiveText="Tidak" color="green" />
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* --- MODALS --- */}

            {/* Delete Confirmation Modal */}
            {openDeleteConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
                    <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl p-6">
                        <div className="flex items-center gap-3 text-rose-600 mb-4">
                            <div className="p-3 bg-rose-100 rounded-full">
                                <AlertTriangle size={24} />
                            </div>
                            <h3 className="text-xl font-bold text-slate-900">Hapus Data?</h3>
                        </div>
                        <p className="text-slate-600 mb-6 leading-relaxed">
                            Apakah Anda yakin ingin menghapus data <strong>{member.name}</strong>? Tindakan ini tidak dapat dibatalkan.
                        </p>
                        <div className="flex gap-3">
                            <button onClick={() => setOpenDeleteConfirm(false)} className="flex-1 px-4 py-2.5 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 transition-colors">Batal</button>
                            <button onClick={confirmDelete} className="flex-1 px-4 py-2.5 bg-rose-600 text-white font-bold rounded-xl hover:bg-rose-700 transition-colors shadow-lg shadow-rose-200">Hapus Permanen</button>
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
}
