import { saveAs } from 'file-saver';
import { getKelompokSlug } from '../../constants/kelompok';
import {
    DEFAULT_MEMBER_ORDER,
    GENDER,
    GENDER_OPTIONS,
    LEVEL_OPTIONS,
    MARRIAGE_STATUS,
    MARRIAGE_STATUS_OPTIONS,
} from '../../constants/member';
import {
    buildMemberMatchKey,
    formatAge,
    parseExcelDate,
    readImportCell,
    sanitizeExcelInput,
} from '../../lib/formatters';
import type { Family, Member } from '../../types/member';
import type { ExcelRow } from './memberExcelExport';

export type MemberImportRecord = {
    name: string;
    alias: string;
    kelompok: string;
    date_of_birth: string;
    gender: string;
    level: string;
    marriage_status: string;
    family_id: string | null;
    family_name: string;
    is_active: boolean;
    is_educate: boolean;
    order: number;
    age: string;
    created_at: string;
};

export type MemberImportParseResult = {
    records: MemberImportRecord[];
    unknownFamilies: Set<string>;
    invalidDateRows: string[];
    /** Isian Jenis Kelamin/Jenjang/Status Nikah yang tidak dikenali. */
    invalidValueRows: string[];
    /** Nama keluarga yang cocok dengan lebih dari satu keluarga. */
    ambiguousFamilyRows: string[];
    missingKelompokRows: string[];
    duplicateRows: string[];
};

type MemberImportContext = {
    existingMembers: Member[];
    families: Family[];
    /** Kelompok pengurus kelompok; kosong untuk peran lain. */
    scopedKelompok: string;
};

function findHeaderRowIndex(rows: ExcelRow[], headerLabel: string): number {
    for (let i = 0; i < rows.length; i++) {
        if (rows[i] && rows[i].includes(headerLabel)) {
            return i;
        }
    }
    return -1;
}

/** Huruf kecil tanpa spasi, tanda hubung, titik, dan keterangan dalam kurung. */
const normalizeChoice = (value: string): string =>
    value.replace(/\(.*?\)/g, '').toLowerCase().replace(/[\s\-_.]/g, '');

const GENDER_ALIASES: Record<string, string> = {
    l: GENDER.MALE,
    lk: GENDER.MALE,
    pria: GENDER.MALE,
    p: GENDER.FEMALE,
    pr: GENDER.FEMALE,
    wanita: GENDER.FEMALE,
};

const MARRIAGE_STATUS_ALIASES: Record<string, string> = {
    belumnikah: MARRIAGE_STATUS.SINGLE,
    belumkawin: MARRIAGE_STATUS.SINGLE,
    nikah: MARRIAGE_STATUS.MARRIED,
    sudahmenikah: MARRIAGE_STATUS.MARRIED,
    sudahnikah: MARRIAGE_STATUS.MARRIED,
    kawin: MARRIAGE_STATUS.MARRIED,
};

const LEVEL_VALUES = LEVEL_OPTIONS.map((option) => option.value);

/**
 * Mencocokkan isian sel dengan pilihan yang dipakai form, supaya data import
 * tetap terhitung di filter dan statistik. `''` untuk sel kosong, `null` untuk
 * isian yang tidak dikenali.
 */
function matchChoice(value: string, options: readonly string[], aliases: Record<string, string> = {}): string | null {
    if (!value) return '';
    const key = normalizeChoice(value);
    return options.find((option) => normalizeChoice(option) === key) ?? aliases[key] ?? null;
}

function createColumnIndexLookup(headerRow: ExcelRow) {
    const headers = headerRow.map((value) => String(value ?? ''));
    return (name: string) => headers.findIndex(h => typeof h === 'string' && h.includes(name));
}

export async function downloadMemberImportTemplate(): Promise<void> {
    const XLSX = await import('xlsx');
    // Kolom Kelompok dipakai untuk membedakan keluarga bernama sama di
    // kelompok yang berbeda.
    const headers = [
        'Nama Keluarga', 'Kelompok', 'Nama Asli', 'Nama Panggilan', 'Jenis Kelamin',
        'Tgl Lahir (YYYY-MM-DD)', 'Jenjang', 'Status Nikah', 'Status Aktif', 'No Urut'
    ];

    const sampleData = [
        ['KELUARGA BUDI', 'Kelompok 1', 'Budi Santoso', 'Budi', 'Laki - Laki', '1980-05-15', 'Dewasa', 'Menikah', 'Aktif', 1],
        ['KELUARGA BUDI', 'Kelompok 1', 'Siti Aminah', 'Siti', 'Perempuan', '1985-08-20', 'Dewasa', 'Menikah', 'Aktif', 2],
        ['KELUARGA BUDI', 'Kelompok 1', 'Joko Anwar', 'Joko', 'Laki - Laki', '2010-02-10', 'Remaja', 'Belum Menikah', 'Aktif', 3]
    ];

    const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleData]);

    ws['!cols'] = [
        { wch: 25 }, // Nama Keluarga
        { wch: 14 }, // Kelompok
        { wch: 30 }, // Nama Asli
        { wch: 20 }, // Nama Panggilan
        { wch: 15 }, // Jenis Kelamin
        { wch: 25 }, // Tgl Lahir
        { wch: 15 }, // Jenjang
        { wch: 15 }, // Status Nikah
        { wch: 15 }, // Status Aktif
        { wch: 10 }, // No Urut
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template Import');

    const fileName = 'Template_Import_Jamaah.xlsx';
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([excelBuffer], { type: 'application/octet-stream' }), fileName);
}

/** Membaca sheet pertama file Excel sebagai array of arrays. `xlsx` dimuat saat dipakai saja. */
export async function readExcelRows(file: File): Promise<ExcelRow[]> {
    const XLSX = await import('xlsx');
    const data = await file.arrayBuffer();
    const workbook = XLSX.read(data);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    // Definisikan tipe untuk row JSON
    return XLSX.utils.sheet_to_json<ExcelRow>(worksheet, { header: 1 });
}

/**
 * Mengubah baris file import menjadi data anggota baru. Format file yang salah
 * dilempar sebagai Error; masalah per baris dikumpulkan di daftar hasil.
 */
export function parseMemberImportRows(
    jsonData: ExcelRow[],
    { existingMembers, families, scopedKelompok }: MemberImportContext,
): MemberImportParseResult {
    // Cari header text row index
    const headerRowIndex = findHeaderRowIndex(jsonData, 'Nama Keluarga');

    if (headerRowIndex === -1) {
        throw new Error('Format template tidak valid. Pastikan menggunakan file template yang benar.');
    }

    // Mapping column indices
    const getColIndex = createColumnIndexLookup(jsonData[headerRowIndex]);

    const colFamily = getColIndex('Nama Keluarga');
    const colName = getColIndex('Nama Asli');
    const colKelompok = getColIndex('Kelompok');
    const colAlias = getColIndex('Nama Panggilan');
    const colGender = getColIndex('Jenis Kelamin');
    const colDob = getColIndex('Tgl Lahir');
    const colLevel = getColIndex('Jenjang');
    const colMarriage = getColIndex('Status Nikah');
    const colActive = getColIndex('Status Aktif');
    const colOrder = getColIndex('No Urut');

    if (colFamily === -1 || colName === -1) {
        throw new Error('Kolom Nama Keluarga atau Nama Asli tidak ditemukan di tabel.');
    }

    const recordsToImport: MemberImportRecord[] = [];
    const unknownFamilies = new Set<string>();
    const invalidDateRows: string[] = [];
    const invalidValueRows: string[] = [];
    const ambiguousFamilyRows: string[] = [];
    const missingKelompokRows: string[] = [];
    const duplicateRows: string[] = [];
    const existingMemberKeys = new Set(
        existingMembers.map(m => buildMemberMatchKey(m.name, m.family_name, m.date_of_birth)),
    );

    for (let i = headerRowIndex + 1; i < jsonData.length; i++) {
        const row = jsonData[i];
        if (!row || row.length === 0 || !row[colName]) continue;
        const excelRowNumber = String(i + 1);

        const memberName = readImportCell(row[colName]);
        if (!memberName) continue;

        const familyName = readImportCell(row[colFamily]);
        const rowKelompok = colKelompok !== -1 ? readImportCell(row[colKelompok]) : '';
        // Nama keluarga bisa sama di kelompok berbeda: kalau kolom Kelompok
        // diisi, keluarga dicari di kelompok itu saja; kalau masih lebih dari
        // satu yang cocok, baris ditolak daripada masuk ke keluarga yang salah.
        const familyCandidates = familyName
            ? families.filter(f =>
                f.name.trim().toLowerCase() === familyName.toLowerCase()
                && (!rowKelompok || getKelompokSlug(f.kelompok || '') === getKelompokSlug(rowKelompok)))
            : [];

        if (familyCandidates.length > 1) {
            ambiguousFamilyRows.push(`${excelRowNumber} (${familyName})`);
            continue;
        }

        const familyObj = familyCandidates[0];
        if (!familyObj) {
            unknownFamilies.add(familyName
                ? (rowKelompok ? `${familyName} (${rowKelompok})` : familyName)
                : '(Kosong)');
        }

        const genderValue = readImportCell(row[colGender]);
        const levelValue = readImportCell(row[colLevel]);
        const marriageValue = readImportCell(row[colMarriage]);
        const gender = matchChoice(genderValue, GENDER_OPTIONS, GENDER_ALIASES);
        const level = matchChoice(levelValue, LEVEL_VALUES);
        const marriageStatus = matchChoice(marriageValue, MARRIAGE_STATUS_OPTIONS, MARRIAGE_STATUS_ALIASES);
        const invalidFields = [
            gender === null ? `Jenis Kelamin "${genderValue}"` : '',
            level === null ? `Jenjang "${levelValue}"` : '',
            marriageStatus === null ? `Status Nikah "${marriageValue}"` : '',
        ].filter(Boolean);
        if (invalidFields.length > 0) {
            invalidValueRows.push(`Baris ${excelRowNumber}: ${invalidFields.join(', ')}`);
            continue;
        }

        // Sel kosong disimpan kosong (bukan tanggal hari ini); format
        // yang tidak dikenali ditolak supaya umur tidak jadi "NaN".
        const dobStr = colDob !== -1 ? parseExcelDate(row[colDob]) : '';
        if (dobStr === null) {
            invalidDateRows.push(excelRowNumber);
            continue;
        }

        // Kelompok anggota mengikuti keluarganya (template tidak punya
        // kolom Kelompok); pengurus kelompok selalu ke kelompoknya sendiri.
        const finalKelompok = scopedKelompok || familyObj?.kelompok || rowKelompok;
        if (familyObj && !finalKelompok) {
            missingKelompokRows.push(excelRowNumber);
        }

        const resolvedFamilyName = familyObj ? familyObj.name : familyName;
        const matchKey = buildMemberMatchKey(memberName, resolvedFamilyName, dobStr);
        if (existingMemberKeys.has(matchKey)) {
            duplicateRows.push(`${excelRowNumber} (${memberName})`);
            continue;
        }
        existingMemberKeys.add(matchKey);

        const isActiveStr = row[colActive]?.toString().toLowerCase() || '';
        const isActive = isActiveStr === 'aktif' || isActiveStr === 'true' || isActiveStr === '1';

        recordsToImport.push({
            name: memberName,
            alias: readImportCell(row[colAlias]) || memberName,
            kelompok: finalKelompok,
            date_of_birth: dobStr,
            gender: gender ?? '',
            level: level ?? '',
            marriage_status: marriageStatus ?? '',
            family_id: familyObj ? familyObj.id : null,
            family_name: resolvedFamilyName,
            is_active: isActive,
            is_educate: false,
            order: parseInt(row[colOrder]?.toString() || '', 10) || DEFAULT_MEMBER_ORDER,
            age: formatAge(dobStr),
            created_at: new Date().toISOString()
        });
    }

    return {
        records: recordsToImport,
        unknownFamilies,
        invalidDateRows,
        invalidValueRows,
        ambiguousFamilyRows,
        missingKelompokRows,
        duplicateRows,
    };
}

/** Pesan error pertama yang membuat import dibatalkan, atau `null` bila data siap diimport. */
export function getMemberImportError(
    {
        records,
        unknownFamilies,
        invalidDateRows,
        invalidValueRows,
        ambiguousFamilyRows,
        missingKelompokRows,
        duplicateRows,
    }: MemberImportParseResult,
    familyCount: number,
): string | null {
    if (invalidDateRows.length > 0) {
        return `Format Tgl Lahir tidak dikenali di baris: ${invalidDateRows.join(', ')}. Gunakan YYYY-MM-DD atau DD/MM/YYYY.`;
    }

    if (invalidValueRows.length > 0) {
        return `Isian berikut tidak dikenali:\n${invalidValueRows.join('\n')}\n\nGunakan pilihan yang sama dengan form:\n- Jenis Kelamin: ${GENDER_OPTIONS.join(' / ')}\n- Jenjang: ${LEVEL_VALUES.join(', ')}\n- Status Nikah: ${MARRIAGE_STATUS_OPTIONS.join(', ')}`;
    }

    if (ambiguousFamilyRows.length > 0) {
        return `Nama keluarga di baris berikut ada di lebih dari satu kelompok:\n${ambiguousFamilyRows.join(', ')}\n\nIsi kolom Kelompok (mis. "Kelompok 1") di baris tersebut supaya keluarganya jelas. Template terbaru sudah punya kolom ini.`;
    }

    if (missingKelompokRows.length > 0) {
        return `Keluarga di baris ${missingKelompokRows.join(', ')} belum punya Kelompok. Lengkapi kelompok keluarga tersebut di menu Keluarga.`;
    }

    if (duplicateRows.length > 0) {
        return `Data berikut sudah ada di sensus (nama, keluarga, dan tgl lahir sama), jadi tidak diimport ulang:\nBaris ${duplicateRows.join(', ')}\n\nHapus baris tersebut dari file lalu import lagi.`;
    }

    if (records.length === 0) {
        return 'Tidak ada data yang ditemukan untuk diimport.';
    }

    if (familyCount === 0) {
        return 'Gagal Import: Data Keluarga masih kosong. Silakan tambahkan minimal satu Kepala Keluarga terlebih dahulu di menu Daftar Keluarga.';
    }

    if (unknownFamilies.size > 0) {
        const unknownArr = Array.from(unknownFamilies);
        return `Keluarga tidak terdaftar dalam sistem:\n${unknownArr.join(', ')}\n\nSilakan tambahkan nama keluarga ini di sistem terlebih dahulu atau perbaiki penulisannya agar cocok.`;
    }

    return null;
}

/**
 * Kunci pencocokan (nama + keluarga + tgl lahir) dari file yang dulu diimport,
 * untuk rollback. Format file yang salah dilempar sebagai Error.
 */
export function parseRollbackMatchKeys(jsonData: ExcelRow[]): Set<string> {
    const headerRowIndex = findHeaderRowIndex(jsonData, 'Nama Asli');

    if (headerRowIndex === -1) {
        throw new Error('Format template tidak valid. Pastikan menggunakan file template yang sama.');
    }

    const getColIndex = createColumnIndexLookup(jsonData[headerRowIndex]);
    const colName = getColIndex('Nama Asli');
    const colFamily = getColIndex('Nama Keluarga');
    const colDob = getColIndex('Tgl Lahir');

    if (colName === -1 || colFamily === -1 || colDob === -1) {
        throw new Error('Kolom Nama Keluarga, Nama Asli, atau Tgl Lahir tidak ditemukan. Gunakan file yang sama dengan saat import.');
    }

    // Cocokkan nama + keluarga + tgl lahir, supaya anggota lama yang
    // kebetulan bernama sama tidak ikut terhapus.
    const keysToDelete = new Set<string>();
    for (let i = headerRowIndex + 1; i < jsonData.length; i++) {
        const row = jsonData[i];
        if (!row || row.length === 0 || !row[colName]) continue;
        const dob = parseExcelDate(row[colDob]);
        if (dob === null) continue;
        const familyName = row[colFamily]?.toString() ?? '';
        keysToDelete.add(buildMemberMatchKey(readImportCell(row[colName]), familyName, dob));
        // Import versi lama menyimpan nama yang diawali = + - @ dengan tanda
        // kutip di depan; tetap dicocokkan supaya bisa di-rollback.
        keysToDelete.add(buildMemberMatchKey(sanitizeExcelInput(row[colName]), familyName, dob));
    }

    return keysToDelete;
}

export function findRollbackCandidates(members: Member[], keysToDelete: Set<string>): Member[] {
    return members.filter(m =>
        keysToDelete.has(buildMemberMatchKey(m.name, m.family_name, m.date_of_birth)));
}
