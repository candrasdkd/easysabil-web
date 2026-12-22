import { create } from 'zustand';
import { CACHE_TTL, isCacheFresh } from '../lib/cache';
import { getErrorMessage } from '../lib/errors';
import { onSessionReset } from '../lib/sessionReset';
import { getFamiliesByRole } from '../repositories/familiesRepository';
import type { RoleProfile } from '../lib/roles';
import type { Family } from '../types/member';

interface FamiliesState {
    families: Family[];
    loading: boolean;
    isInitialized: boolean;
    lastFetchedAt: number | null;
    lastProfileKey: string | null;
    error: string | null;
    fetchFamilies: (profile: RoleProfile) => Promise<void>;
    invalidate: () => void;
    /** Kosongkan semua data (dipakai saat logout / ganti akun). */
    reset: () => void;
}

let activeFamiliesRequest = 0;

const INITIAL_STATE = {
    families: [] as Family[],
    loading: false,
    isInitialized: false,
    lastFetchedAt: null,
    lastProfileKey: null,
    error: null,
};

export const useFamiliesStore = create<FamiliesState>((set, get) => ({
    ...INITIAL_STATE,

    fetchFamilies: async (profile) => {
        const profileKey = `${profile.status}:${profile.kelompok ?? ''}`;
        const { loading, lastFetchedAt, lastProfileKey } = get();
        const cacheIsFresh = isCacheFresh(lastFetchedAt, CACHE_TTL.standard)
            && lastProfileKey === profileKey;

        if (cacheIsFresh || (loading && lastProfileKey === profileKey)) return;

        const requestId = ++activeFamiliesRequest;
        if (lastProfileKey === profileKey) {
            set({ loading: true, error: null });
        } else {
            // Peran/kelompok lain: data lama bukan miliknya, jangan ditampilkan
            // sambil menunggu, dan jangan dianggap segar kalau fetch gagal.
            set({ ...INITIAL_STATE, loading: true, lastProfileKey: profileKey });
        }
        try {
            const families = await getFamiliesByRole(profile);
            if (requestId !== activeFamiliesRequest) return;
            set({
                families,
                lastFetchedAt: Date.now(),
                loading: false,
                isInitialized: true,
            });
        } catch (error) {
            if (requestId !== activeFamiliesRequest) return;
            set({ loading: false, error: getErrorMessage(error, 'Gagal mengambil data keluarga') });
        }
    },

    invalidate: () => {
        activeFamiliesRequest += 1;
        set({ lastFetchedAt: null, isInitialized: false, loading: false, error: null });
    },

    reset: () => {
        activeFamiliesRequest += 1;
        set(INITIAL_STATE);
    },
}));

onSessionReset(() => useFamiliesStore.getState().reset());
