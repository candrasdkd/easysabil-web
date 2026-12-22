import { create } from 'zustand';
import { CACHE_TTL, isCacheFresh } from '../lib/cache';
import { getErrorMessage } from '../lib/errors';
import { onSessionReset } from '../lib/sessionReset';
import {
    getActiveMembers,
    getMembersByRole,
} from '../repositories/membersRepository';
import type { RoleProfile } from '../lib/roles';
import type { Member } from '../types/member';

interface FetchState {
    loading: boolean;
    isInitialized: boolean;
    lastFetchedAt: number | null;
    error: string | null;
}

interface AllMembersState extends FetchState {
    members: Member[];
    fetchMembers: () => Promise<void>;
    invalidate: () => void;
    /** Kosongkan semua data (dipakai saat logout / ganti akun). */
    reset: () => void;
}

let activeMembersRequest = 0;

const INITIAL_FETCH_STATE: FetchState = {
    loading: false,
    isInitialized: false,
    lastFetchedAt: null,
    error: null,
};

export const useMembersStore = create<AllMembersState>((set, get) => ({
    members: [],
    ...INITIAL_FETCH_STATE,

    fetchMembers: async () => {
        const { loading, lastFetchedAt } = get();
        if (loading || isCacheFresh(lastFetchedAt, CACHE_TTL.short)) return;

        const requestId = ++activeMembersRequest;
        set({ loading: true, error: null });
        try {
            const members = await getActiveMembers();
            if (requestId !== activeMembersRequest) return;
            set({
                members,
                lastFetchedAt: Date.now(),
                loading: false,
                isInitialized: true,
            });
        } catch (error) {
            if (requestId !== activeMembersRequest) return;
            set({ loading: false, error: getErrorMessage(error, 'Gagal mengambil data anggota') });
        }
    },

    invalidate: () => {
        activeMembersRequest += 1;
        set({ lastFetchedAt: null, isInitialized: false, loading: false, error: null });
    },

    reset: () => {
        activeMembersRequest += 1;
        set({ members: [], ...INITIAL_FETCH_STATE });
    },
}));

interface RoleMembersState extends FetchState {
    members: Member[];
    lastProfileKey: string | null;
    fetchByRole: (profile: RoleProfile) => Promise<void>;
    invalidate: () => void;
    reset: () => void;
}

let activeRoleMembersRequest = 0;

export const useRoleMembersStore = create<RoleMembersState>((set, get) => ({
    members: [],
    ...INITIAL_FETCH_STATE,
    lastProfileKey: null,

    fetchByRole: async (profile) => {
        const profileKey = `${profile.status}:${profile.kelompok ?? ''}`;
        const { loading, lastFetchedAt, lastProfileKey } = get();
        const cacheIsFresh = isCacheFresh(lastFetchedAt, CACHE_TTL.short)
            && lastProfileKey === profileKey;

        if (cacheIsFresh || (loading && lastProfileKey === profileKey)) return;

        const requestId = ++activeRoleMembersRequest;
        if (lastProfileKey === profileKey) {
            set({ loading: true, error: null });
        } else {
            // Peran/kelompok lain: data lama bukan miliknya, jangan ditampilkan
            // sambil menunggu, dan jangan dianggap segar kalau fetch gagal.
            set({ ...INITIAL_FETCH_STATE, members: [], loading: true, lastProfileKey: profileKey });
        }
        try {
            const members = await getMembersByRole(profile);
            if (requestId !== activeRoleMembersRequest) return;
            set({
                members,
                lastFetchedAt: Date.now(),
                loading: false,
                isInitialized: true,
            });
        } catch (error) {
            if (requestId !== activeRoleMembersRequest) return;
            set({ loading: false, error: getErrorMessage(error, 'Gagal mengambil data anggota') });
        }
    },

    invalidate: () => {
        activeRoleMembersRequest += 1;
        set({ lastFetchedAt: null, isInitialized: false, loading: false, error: null });
    },

    reset: () => {
        activeRoleMembersRequest += 1;
        set({ members: [], ...INITIAL_FETCH_STATE, lastProfileKey: null });
    },
}));

onSessionReset(() => {
    useMembersStore.getState().reset();
    useRoleMembersStore.getState().reset();
});
