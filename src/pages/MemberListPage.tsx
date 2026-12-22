import { useCallback, useEffect } from 'react';
import toast from 'react-hot-toast';
import MemberList from '../components/members/MemberList';
import { useAuth } from '../contexts/auth';
import { useRoleMembersStore } from '../store/membersStore';

export default function MemberListPage() {
    const { profile } = useAuth();

    // Ambil members dari store (role-based, ter-cache)
    const { members, loading: isLoading, isInitialized, error, fetchByRole, invalidate } = useRoleMembersStore();

    useEffect(() => {
        if (profile) fetchByRole(profile);
    }, [profile, fetchByRole]);

    // Re-fetch ketika cache di-invalidate (misal setelah edit/create/delete)
    // isInitialized akan jadi false setelah invalidate() dipanggil.
    // Jangan ulangi otomatis kalau fetch terakhir gagal (offline / index belum
    // ada), supaya tidak terjadi loop request tanpa henti. invalidate() menghapus
    // error, jadi refresh manual tetap berjalan.
    useEffect(() => {
        if (profile && !isInitialized && !isLoading && !error) {
            fetchByRole(profile);
        }
    }, [isInitialized, profile, isLoading, error, fetchByRole]);

    useEffect(() => {
        if (error) toast.error(`${error}. Tekan tombol refresh untuk mencoba lagi.`);
    }, [error]);

    // refreshMembers: invalidate cache lalu fetch ulang
    const refreshMembers = useCallback(async () => {
        if (!profile) return;
        invalidate();
        await fetchByRole(profile);
    }, [profile, invalidate, fetchByRole]);

    return (
        <MemberList
            loading={!isInitialized && isLoading}
            members={members}
            refreshMembers={refreshMembers}
        />
    );
}
