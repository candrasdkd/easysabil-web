import { DEFAULT_MEMBER_ORDER, isMudaMudiLevel } from '../../constants/member';
import { isKelompokScoped, isMudaMudiPengurus } from '../../lib/roles';
import type { AttendanceStatus } from '../../repositories/attendanceRepository';
import type { UserProfile } from '../../types/auth';
import type { Member } from '../../types/member';

export type AttendanceMode = 'input' | 'rekap';

export type SortMode = 'order' | 'time_desc' | 'time_asc' | 'name';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

/** Pilihan filter jenjang di halaman absensi (Batita dan Paud tidak ditampilkan). */
export const ATTENDANCE_LEVEL_OPTIONS = ['Cabe Rawit', 'Pra Remaja', 'Remaja', 'Pra Nikah', 'Dewasa', 'Lansia'] as const;

export function nextCycledStatus(current: AttendanceStatus | undefined): AttendanceStatus | undefined {
    if (!current) return 'H';
    if (current === 'H') return 'I';
    if (current === 'I') return 'S';
    if (current === 'S') return 'A';
    return undefined;
}

export function withoutKey<T>(map: Record<string, T>, key: string): Record<string, T> {
    if (!(key in map)) return map;
    const next = { ...map };
    delete next[key];
    return next;
}

export interface InputMemberFilters {
    searchQuery: string;
    profile: UserProfile | null;
    selectedKelompok: string;
    selectedGender: string;
    selectedLevel: string;
    sortBy: SortMode;
    timesMap: Record<string, string>;
}

/** Anggota yang tampil di tab input, sudah difilter dan diurutkan. */
export function filterInputMembers(
    members: Member[],
    { searchQuery, profile, selectedKelompok, selectedGender, selectedLevel, sortBy, timesMap }: InputMemberFilters,
): Member[] {
    return members.filter(m => {
        if (m.is_active === false) return false;

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            const matchName = m.name.toLowerCase().includes(q);
            const matchAlias = m.alias ? m.alias.toLowerCase().includes(q) : false;
            if (!matchName && !matchAlias) return false;
        }

        if (profile && isKelompokScoped(profile) && profile.kelompok) {
            if (m.kelompok !== profile.kelompok) return false;
        } else if (selectedKelompok && m.kelompok !== selectedKelompok) {
            return false;
        }

        const l = (m.level || '').toLowerCase().trim();

        if (isMudaMudiPengurus(profile) && !isMudaMudiLevel(m.level)) return false;

        if (selectedGender !== 'SEMUA') {
            if (m.gender !== selectedGender) return false;
        }

        if (selectedLevel !== 'SEMUA') {
            if (l !== selectedLevel.toLowerCase().trim()) return false;
        }

        return true;
    }).sort((a, b) => {
        if (sortBy === 'time_desc') {
            const timeA = timesMap[a.uuid] || '';
            const timeB = timesMap[b.uuid] || '';
            if (timeA && !timeB) return -1;
            if (!timeA && timeB) return 1;
            if (timeA && timeB) {
                const cmp = timeB.localeCompare(timeA);
                if (cmp !== 0) return cmp;
            }
            return (a.order || DEFAULT_MEMBER_ORDER) - (b.order || DEFAULT_MEMBER_ORDER);
        } else if (sortBy === 'time_asc') {
            const timeA = timesMap[a.uuid] || '';
            const timeB = timesMap[b.uuid] || '';
            if (timeA && !timeB) return -1;
            if (!timeA && timeB) return 1;
            if (timeA && timeB) {
                const cmp = timeA.localeCompare(timeB);
                if (cmp !== 0) return cmp;
            }
            return (a.order || DEFAULT_MEMBER_ORDER) - (b.order || DEFAULT_MEMBER_ORDER);
        } else if (sortBy === 'name') {
            return a.name.localeCompare(b.name);
        }
        return (a.order || DEFAULT_MEMBER_ORDER) - (b.order || DEFAULT_MEMBER_ORDER);
    });
}
