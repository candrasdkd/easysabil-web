import dayjs from 'dayjs';
import type { WorkBook } from 'xlsx';
import type { AttendanceStatus } from '../../repositories/attendanceRepository';
import type { Member } from '../../types/member';
import type { LevelSummary, MemberRekapRow, OverallSummary } from './attendanceRekap';

type XlsxModule = typeof import('xlsx');

export interface SessionExportParams {
    selectedKelompok: string;
    inputDate: string;
    members: Member[];
    recordsMap: Record<string, AttendanceStatus>;
    timesMap: Record<string, string>;
    notesMap: Record<string, string>;
}

export interface RekapReportParams {
    rekapKelompok: string;
    rekapStartDate: string;
    rekapEndDate: string;
    overallSummary: OverallSummary;
    levelSummaries: LevelSummary[];
    rows: MemberRekapRow[];
}

export interface RekapExportParams extends RekapReportParams {
    selectedSessionDates: string[];
}

/** Workbook absensi satu sesi (tab input). */
export function buildSessionWorkbook(
    XLSX: XlsxModule,
    { selectedKelompok, inputDate, members, recordsMap, timesMap, notesMap }: SessionExportParams,
): WorkBook {
    const rows: (string | number)[][] = [
        [`ABSENSI SESI PENGAJIAN ${selectedKelompok.toUpperCase()}`],
        [`Tanggal Sesi`, dayjs(inputDate).format('dddd, DD MMMM YYYY')],
        [`Kelompok`, selectedKelompok],
        [''],
        ['No', 'Nama Lengkap', 'Alias', 'Jenjang / Level', 'Kelompok', 'Status Presensi', 'Waktu Absen', 'Catatan / Alasan']
    ];

    members.forEach((m, idx) => {
        const rawStatus = recordsMap[m.uuid];
        const statusLabel =
            rawStatus === 'H' ? 'Hadir (H)' :
            rawStatus === 'I' ? 'Izin (I)' :
            rawStatus === 'S' ? 'Sakit (S)' :
            rawStatus === 'A' ? 'Alfa (A)' : 'Belum Diisi';

        const time = timesMap[m.uuid] || '-';
        const note = notesMap[m.uuid] || '-';
        rows.push([
            idx + 1,
            m.name,
            m.alias || '-',
            m.level || '-',
            m.kelompok || '-',
            statusLabel,
            time,
            note
        ]);
    });

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [
        { wch: 6 },   // No
        { wch: 28 },  // Nama Lengkap
        { wch: 18 },  // Alias
        { wch: 18 },  // Jenjang
        { wch: 18 },  // Kelompok
        { wch: 16 },  // Status Presensi
        { wch: 14 },  // Waktu Absen
        { wch: 32 }   // Catatan / Alasan
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Absensi Sesi');
    return wb;
}

/** Workbook rekap: sheet detail jamaah dan sheet ringkasan per jenjang. */
export function buildRekapWorkbook(
    XLSX: XlsxModule,
    { rekapKelompok, rekapStartDate, rekapEndDate, selectedSessionDates, overallSummary, levelSummaries, rows }: RekapExportParams,
): WorkBook {
    // Sheet 1: Detail Jamaah
    const detailRows: (string | number)[][] = [
        [`REKAP KEHADIRAN JAMAAH - ${rekapKelompok === 'SEMUA' ? 'SEMUA KELOMPOK' : rekapKelompok.toUpperCase()}`],
        [`Periode`, `${dayjs(rekapStartDate).format('DD MMMM YYYY')} s/d ${dayjs(rekapEndDate).format('DD MMMM YYYY')}`],
        [`Total Sesi Pengajian`, `${overallSummary.totalSessions} Sesi (${selectedSessionDates.join(', ')})`],
        [''],
        ['No', 'Nama Lengkap', 'Alias', 'Kelompok', 'Jenjang / Level', 'Hadir (H)', 'Izin (I)', 'Sakit (S)', 'Alfa (A)', 'Total Sesi', '% Kehadiran']
    ];

    rows.forEach((row, idx) => {
        detailRows.push([
            idx + 1,
            row.name,
            row.alias || '-',
            row.kelompok,
            row.level,
            row.H,
            row.I,
            row.S,
            row.A,
            row.totalScheduled,
            `${row.percentage}%`
        ]);
    });

    const wsDetail = XLSX.utils.aoa_to_sheet(detailRows);
    wsDetail['!cols'] = [
        { wch: 6 },   // No
        { wch: 28 },  // Nama
        { wch: 18 },  // Alias
        { wch: 18 },  // Kelompok
        { wch: 18 },  // Jenjang
        { wch: 12 },  // Hadir
        { wch: 12 },  // Izin
        { wch: 12 },  // Sakit
        { wch: 12 },  // Alfa
        { wch: 12 },  // Total Sesi
        { wch: 14 }   // % Kehadiran
    ];

    // Sheet 2: Ringkasan Per Jenjang
    const summaryRows: (string | number)[][] = [
        [`RINGKASAN KEHADIRAN PER JENJANG / LEVEL`],
        [`Periode`, `${dayjs(rekapStartDate).format('DD MMMM YYYY')} s/d ${dayjs(rekapEndDate).format('DD MMMM YYYY')}`],
        [''],
        ['Level / Jenjang', 'Total Anggota', '% Hadir', '% Izin & Sakit', '% Alfa', 'Presensi Hadir (H)', 'Presensi Izin & Sakit (I+S)', 'Presensi Alfa (A)'],
        [
            'Gabungan Semua Level',
            overallSummary.totalMembers,
            `${overallSummary.pctHadir}%`,
            `${overallSummary.pctIzinSakit}%`,
            `${overallSummary.pctAlfa}%`,
            overallSummary.H,
            overallSummary.IS,
            overallSummary.A
        ],
        ...levelSummaries.map(l => [
            l.level,
            l.totalMembers,
            `${l.pctHadir}%`,
            `${l.pctIzinSakit}%`,
            `${l.pctAlfa}%`,
            l.H,
            l.IS,
            l.A
        ])
    ];

    const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
    wsSummary['!cols'] = [
        { wch: 22 },  // Level
        { wch: 16 },  // Total Anggota
        { wch: 14 },  // % Hadir
        { wch: 16 },  // % Izin & Sakit
        { wch: 14 },  // % Alfa
        { wch: 18 },  // Hadir
        { wch: 22 },  // Izin & Sakit
        { wch: 16 }   // Alfa
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, wsDetail, 'Rekap Jamaah');
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan Jenjang');
    return wb;
}

/** Teks rekap untuk dibagikan ke WhatsApp. */
export function buildRekapShareMessage(
    { rekapKelompok, rekapStartDate, rekapEndDate, overallSummary, levelSummaries, rows }: RekapReportParams,
): string {
    let msg = `*REKAP KEHADIRAN PENGAJIAN*\n`;
    msg += `🗓 Periode: ${dayjs(rekapStartDate).format('DD MMM')} - ${dayjs(rekapEndDate).format('DD MMM YYYY')}\n`;
    msg += `📌 Kelompok: ${rekapKelompok === 'SEMUA' ? 'Semua Kelompok' : rekapKelompok}\n`;
    msg += `⏱ Total Sesi Pengajian: ${overallSummary.totalSessions} Sesi\n\n`;

    msg += `📊 *RINGKASAN GABUNGAN SEMUA JENJANG:*\n`;
    msg += `• Hadir: *${overallSummary.pctHadir}%* (${overallSummary.H} presensi)\n`;
    msg += `• Izin & Sakit: *${overallSummary.pctIzinSakit}%* (${overallSummary.IS} presensi - I:${overallSummary.I}, S:${overallSummary.S})\n`;
    msg += `• Alfa: *${overallSummary.pctAlfa}%* (${overallSummary.A} presensi)\n\n`;

    msg += `📌 *PERSENTASE KEHADIRAN PER JENJANG:*\n`;
    levelSummaries.forEach(lvl => {
        msg += `• *${lvl.level}*: Hadir ${lvl.pctHadir}% | Izin&Sakit ${lvl.pctIzinSakit}% | Alfa ${lvl.pctAlfa}%\n`;
    });

    msg += `\n👥 *PERSENTASE KEHADIRAN TIAP ANGGOTA:*\n`;
    rows.forEach((item, idx) => {
        msg += `${idx + 1}. *${item.alias || item.name}* (${item.level}) : H:${item.H} | I:${item.I} | S:${item.S} | A:${item.A} (${item.percentage}%)\n`;
    });

    return msg;
}
