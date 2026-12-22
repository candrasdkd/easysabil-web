import { getKelompokSlug } from '../../constants/kelompok';
import { DEFAULT_MEMBER_ORDER, isMudaMudiLevel } from '../../constants/member';
import { isKelompokScoped, isMudaMudiPengurus } from '../../lib/roles';
import type { AttendanceSession } from '../../repositories/attendanceRepository';
import type { UserProfile } from '../../types/auth';
import type { Member } from '../../types/member';

export interface OverallSummary {
    totalMembers: number;
    totalSessions: number;
    totalExpected: number;
    H: number;
    I: number;
    S: number;
    IS: number;
    A: number;
    pctHadir: number;
    pctIzinSakit: number;
    pctAlfa: number;
}

export interface LevelSummary {
    level: string;
    totalMembers: number;
    totalExpected: number;
    H: number;
    I: number;
    S: number;
    IS: number;
    A: number;
    pctHadir: number;
    pctIzinSakit: number;
    pctAlfa: number;
}

export interface MemberRekapRow {
    memberId: string;
    name: string;
    alias: string;
    kelompok: string;
    level: string;
    gender: string;
    order: number;
    H: number;
    I: number;
    S: number;
    A: number;
    totalScheduled: number;
    percentage: number;
}

export const EMPTY_OVERALL_SUMMARY: OverallSummary = {
    totalMembers: 0,
    totalSessions: 0,
    totalExpected: 0,
    H: 0,
    I: 0,
    S: 0,
    IS: 0,
    A: 0,
    pctHadir: 0,
    pctIzinSakit: 0,
    pctAlfa: 0
};

export interface RekapFilters {
    profile: UserProfile | null;
    rekapKelompok: string;
    rekapGender: string;
    rekapLevel: string;
}

export interface RekapResult {
    overallSummary: OverallSummary;
    levelSummaries: LevelSummary[];
    rows: MemberRekapRow[];
}

/** Rekap 3 kategori (Hadir, Izin & Sakit, Alfa) dari sesi yang dipilih. */
export function calculateRekap(
    activeSessions: AttendanceSession[],
    members: Member[],
    { profile, rekapKelompok, rekapGender, rekapLevel }: RekapFilters,
): RekapResult {
    const totalSessionsCount = activeSessions.length;

    const targetMembers = members.filter(m => {
        if (m.is_active === false) return false;

        if (profile && isKelompokScoped(profile) && profile.kelompok) {
            if (m.kelompok !== profile.kelompok) return false;
        } else if (rekapKelompok !== 'SEMUA' && m.kelompok !== rekapKelompok) {
            return false;
        }

        const l = (m.level || '').toLowerCase().trim();
        if (isMudaMudiPengurus(profile) && !isMudaMudiLevel(m.level)) return false;

        if (rekapGender !== 'SEMUA' && m.gender !== rekapGender) return false;
        if (rekapLevel !== 'SEMUA' && l !== rekapLevel.toLowerCase().trim()) return false;

        return true;
    });

    // Anggota hanya "diharapkan hadir" di sesi kelompoknya sendiri, supaya
    // rekap "SEMUA" tidak menghitung sesi kelompok lain sebagai Alfa.
    const sessionsByKelompok = new Map<string, AttendanceSession[]>();
    activeSessions.forEach(sDoc => {
        const key = getKelompokSlug(sDoc.kelompok || '');
        sessionsByKelompok.set(key, [...(sessionsByKelompok.get(key) ?? []), sDoc]);
    });

    let overallH = 0, overallI = 0, overallS = 0, overallA = 0;
    let totalPossibleOverall = 0;
    const levelsMap: Record<string, { totalMembers: number; totalExpected: number; H: number; I: number; S: number; A: number }> = {};

    const summaryList = targetMembers.map(m => {
        let hCount = 0, iCount = 0, sCount = 0, aCount = 0;
        const memberSessions = sessionsByKelompok.get(getKelompokSlug(m.kelompok || '')) ?? [];
        const memberSessionCount = memberSessions.length;
        totalPossibleOverall += memberSessionCount;

        memberSessions.forEach(sDoc => {
            const rec = sDoc.records ? sDoc.records[m.uuid] : undefined;
            if (rec && rec.status) {
                if (rec.status === 'H') hCount++;
                else if (rec.status === 'I') iCount++;
                else if (rec.status === 'S') sCount++;
                else if (rec.status === 'A') aCount++;
            } else {
                aCount++;
            }
        });

        overallH += hCount;
        overallI += iCount;
        overallS += sCount;
        overallA += aCount;

        const mLevel = m.level || 'Lainnya';
        if (!levelsMap[mLevel]) {
            levelsMap[mLevel] = { totalMembers: 0, totalExpected: 0, H: 0, I: 0, S: 0, A: 0 };
        }
        levelsMap[mLevel].totalMembers += 1;
        levelsMap[mLevel].totalExpected += memberSessionCount;
        levelsMap[mLevel].H += hCount;
        levelsMap[mLevel].I += iCount;
        levelsMap[mLevel].S += sCount;
        levelsMap[mLevel].A += aCount;

        const pct = memberSessionCount > 0 ? Math.round((hCount / memberSessionCount) * 100) : 0;

        return {
            memberId: m.uuid,
            name: m.name,
            alias: m.alias,
            kelompok: m.kelompok,
            level: m.level,
            gender: m.gender,
            order: m.order || DEFAULT_MEMBER_ORDER,
            H: hCount,
            I: iCount,
            S: sCount,
            A: aCount,
            totalScheduled: memberSessionCount,
            percentage: pct
        };
    }).sort((a, b) => a.order - b.order);

    const pctHadirOverall = totalPossibleOverall > 0 ? Math.round((overallH / totalPossibleOverall) * 100) : 0;
    const pctIzinSakitOverall = totalPossibleOverall > 0 ? Math.round(((overallI + overallS) / totalPossibleOverall) * 100) : 0;
    const pctAlfaOverall = totalPossibleOverall > 0 ? Math.max(0, 100 - pctHadirOverall - pctIzinSakitOverall) : 0;

    const overallSummary: OverallSummary = {
        totalMembers: targetMembers.length,
        totalSessions: totalSessionsCount,
        totalExpected: totalPossibleOverall,
        H: overallH,
        I: overallI,
        S: overallS,
        IS: overallI + overallS,
        A: overallA,
        pctHadir: pctHadirOverall,
        pctIzinSakit: pctIzinSakitOverall,
        pctAlfa: pctAlfaOverall
    };

    const levelList = Object.entries(levelsMap).map(([lvlName, stat]) => {
        const totalPossibleLvl = stat.totalExpected;
        const pctH = totalPossibleLvl > 0 ? Math.round((stat.H / totalPossibleLvl) * 100) : 0;
        const pctIS = totalPossibleLvl > 0 ? Math.round(((stat.I + stat.S) / totalPossibleLvl) * 100) : 0;
        const pctA = totalPossibleLvl > 0 ? Math.max(0, 100 - pctH - pctIS) : 0;

        return {
            level: lvlName,
            totalMembers: stat.totalMembers,
            totalExpected: totalPossibleLvl,
            H: stat.H,
            I: stat.I,
            S: stat.S,
            IS: stat.I + stat.S,
            A: stat.A,
            pctHadir: pctH,
            pctIzinSakit: pctIS,
            pctAlfa: pctA
        };
    }).sort((a, b) => b.pctHadir - a.pctHadir);

    return { overallSummary, levelSummaries: levelList, rows: summaryList };
}

/** Saring baris rekap berdasarkan nama atau alias. */
export function filterRekapRows(rows: MemberRekapRow[], searchQuery: string): MemberRekapRow[] {
    if (!searchQuery.trim()) return rows;
    const q = searchQuery.toLowerCase().trim();
    return rows.filter(r =>
        r.name.toLowerCase().includes(q) || (r.alias && r.alias.toLowerCase().includes(q))
    );
}
