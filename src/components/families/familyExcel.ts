import { saveAs } from 'file-saver';
import { KELOMPOK_OPTIONS, isKelompokOption } from '../../constants/kelompok';
import { sanitizeExcelInput } from '../../lib/formatters';
import type { FamilyInput } from '../../repositories/familiesRepository';
import type { Family } from '../../types/member';

type ExcelCell = string | number | boolean | null | undefined;
type ExcelRow = ExcelCell[];

/** Kunci pencocokan keluarga: nama (huruf besar) + kelompok. */
export const familyKey = (name: string, kelompok: string) => `${name.trim().toUpperCase()}|${kelompok.trim()}`;

/**
 * Mengunduh template import. `fixedKelompok` diisi untuk Pengurus Kelompok
 * supaya contoh data memakai kelompoknya sendiri.
 */
export async function downloadFamilyTemplate(fixedKelompok?: string): Promise<void> {
    const headers = ['Nama Keluarga', 'Kelompok'];

    let sampleData = [
        ['KELUARGA BUDI', 'Kelompok 1'],
        ['KELUARGA RIZAL', 'Kelompok 2']
    ];

    if (fixedKelompok) {
        sampleData = [
            ['KELUARGA BUDI', fixedKelompok],
            ['KELUARGA RIZAL', fixedKelompok]
        ];
    }

    const XLSX = await import('xlsx');
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleData]);

    ws['!cols'] = [
        { wch: 30 }, // Nama Keluarga
        { wch: 20 }, // Kelompok
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template Import');

    const fileName = 'Template_Import_Keluarga.xlsx';
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([excelBuffer], { type: 'application/octet-stream' }), fileName);
}

/** Baris-baris sheet pertama, sebagai array of arrays. */
export async function readFirstSheetRows(file: File): Promise<ExcelRow[]> {
    const XLSX = await import('xlsx');
    const data = await file.arrayBuffer();
    const workbook = XLSX.read(data);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    return XLSX.utils.sheet_to_json<ExcelRow>(worksheet, { header: 1 });
}

function findHeaderRowIndex(jsonData: ExcelRow[]): number {
    for (let i = 0; i < jsonData.length; i++) {
        if (jsonData[i] && jsonData[i].includes('Nama Keluarga')) {
            return i;
        }
    }
    return -1;
}

/**
 * Mengubah baris Excel menjadi keluarga yang akan dibuat. Melempar Error
 * (pesannya ditampilkan ke pengguna) kalau format, kelompok, atau duplikat
 * tidak valid.
 */
export function parseFamilyImportRows(
    jsonData: ExcelRow[],
    { existingFamilies, fixedKelompok }: { existingFamilies: Family[]; fixedKelompok?: string },
): FamilyInput[] {
    const headerRowIndex = findHeaderRowIndex(jsonData);
    if (headerRowIndex === -1) {
        throw new Error('Format template tidak valid. Pastikan menggunakan file template yang benar.');
    }

    const headers = jsonData[headerRowIndex].map((value) => String(value ?? ''));
    const getColIndex = (name: string) => headers.findIndex(h => typeof h === 'string' && h.includes(name));

    const colName = getColIndex('Nama Keluarga');
    const colKelompok = getColIndex('Kelompok');

    if (colName === -1 || colKelompok === -1) {
        throw new Error('Kolom Nama Keluarga atau Kelompok tidak ditemukan di tabel.');
    }

    const recordsToImport: FamilyInput[] = [];
    const invalidKelompokRows: string[] = [];
    const duplicateRows: string[] = [];
    const existingKeys = new Set(existingFamilies.map(f => familyKey(f.name, f.kelompok)));

    for (let i = headerRowIndex + 1; i < jsonData.length; i++) {
        const row = jsonData[i];
        if (!row || row.length === 0 || !row[colName]) continue;

        const familyName = row[colName]?.toString().trim()?.toUpperCase() || '';
        if (!familyName) continue;

        const kelompokValue = fixedKelompok || sanitizeExcelInput(row[colKelompok]);

        if (!isKelompokOption(kelompokValue)) {
            invalidKelompokRows.push(`${i + 1} (${kelompokValue || 'kosong'})`);
            continue;
        }

        const name = sanitizeExcelInput(familyName);
        const key = familyKey(name, kelompokValue);
        if (existingKeys.has(key)) {
            duplicateRows.push(`${i + 1} (${name})`);
            continue;
        }
        existingKeys.add(key);

        recordsToImport.push({ name, kelompok: kelompokValue });
    }

    if (invalidKelompokRows.length > 0) {
        throw new Error(`Kelompok tidak valid di baris: ${invalidKelompokRows.join(', ')}. Gunakan salah satu: ${KELOMPOK_OPTIONS.join(', ')}.`);
    }

    if (duplicateRows.length > 0) {
        throw new Error(`Keluarga berikut sudah ada di kelompok yang sama, jadi tidak diimport ulang:\nBaris ${duplicateRows.join(', ')}\n\nHapus baris tersebut dari file lalu import lagi.`);
    }

    if (recordsToImport.length === 0) {
        throw new Error('Tidak ada data yang ditemukan untuk diimport.');
    }

    return recordsToImport;
}

/**
 * Kunci (nama + kelompok) keluarga di file Excel yang akan di-rollback.
 * Dicocokkan dengan nama + kelompok, bukan nama saja, supaya keluarga
 * bernama sama di kelompok lain tidak ikut terhapus.
 */
export function parseFamilyRollbackKeys(jsonData: ExcelRow[], { fixedKelompok }: { fixedKelompok?: string }): Set<string> {
    const headerRowIndex = findHeaderRowIndex(jsonData);
    if (headerRowIndex === -1) {
        throw new Error('Format template tidak valid. Pastikan menggunakan file template yang sama.');
    }

    const headers = jsonData[headerRowIndex].map((value) => String(value ?? ''));
    const colName = headers.findIndex((header) => header.includes('Nama Keluarga'));
    const colKelompok = headers.findIndex((header) => header.includes('Kelompok'));

    if (colName === -1 || colKelompok === -1) {
        throw new Error('Kolom Nama Keluarga atau Kelompok tidak ditemukan.');
    }

    const keysToDelete = new Set<string>();
    for (let i = headerRowIndex + 1; i < jsonData.length; i++) {
        const row = jsonData[i];
        if (!row || row.length === 0 || !row[colName]) continue;
        const kelompokValue = fixedKelompok || sanitizeExcelInput(row[colKelompok]);
        keysToDelete.add(familyKey(sanitizeExcelInput(row[colName].toString().trim().toUpperCase()), kelompokValue));
    }

    if (keysToDelete.size === 0) {
        throw new Error('Tidak ada nama keluarga yang ditemukan untuk dihapus.');
    }

    return keysToDelete;
}
