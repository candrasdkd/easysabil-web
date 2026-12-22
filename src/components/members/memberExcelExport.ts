import dayjs from 'dayjs';
import { saveAs } from 'file-saver';
import type { ColInfo } from 'xlsx';
import { DEFAULT_MEMBER_ORDER } from '../../constants/member';
import { formatAge, sanitizeExcelInput } from '../../lib/formatters';
import type { Member } from '../../types/member';

export type ExcelCell = string | number | boolean | null | undefined;
export type ExcelRow = ExcelCell[];

export type MemberExportType = 'simple' | 'full' | 'custom';

export const EXPORT_COLUMNS = [
    { key: 'number', label: 'No', width: 8, getValue: (_member: Member, index: number) => index + 1 },
    { key: 'alias', label: 'Nama Panggilan', width: 25, getValue: (member: Member) => sanitizeExcelInput(member.alias || member.name) },
    { key: 'name', label: 'Nama Asli', width: 30, getValue: (member: Member) => sanitizeExcelInput(member.name) },
    { key: 'family', label: 'Nama Keluarga', width: 28, getValue: (member: Member) => sanitizeExcelInput(member.family_name || 'Tanpa Keluarga') },
    { key: 'kelompok', label: 'Kelompok', width: 16, getValue: (member: Member) => sanitizeExcelInput(member.kelompok) },
    { key: 'level', label: 'Jenjang', width: 16, getValue: (member: Member) => sanitizeExcelInput(member.level) },
    { key: 'gender', label: 'Gender', width: 16, getValue: (member: Member) => sanitizeExcelInput(member.gender) },
    { key: 'age', label: 'Umur', width: 16, getValue: (member: Member) => formatAge(member.date_of_birth) },
    { key: 'date_of_birth', label: 'Tgl Lahir', width: 16, getValue: (member: Member) => member.date_of_birth ? dayjs(member.date_of_birth).format('DD MMM YYYY') : '-' },
    { key: 'marriage_status', label: 'Status Nikah', width: 18, getValue: (member: Member) => sanitizeExcelInput(member.marriage_status) },
    { key: 'active', label: 'Status Keaktifan', width: 18, getValue: (member: Member) => member.is_active ? 'Aktif' : 'Non-Aktif' },
    { key: 'educate', label: 'Status Binaan', width: 16, getValue: (member: Member) => member.is_educate ? 'Binaan' : 'Jamaah' },
    { key: 'duafa', label: 'Status Duafa', width: 16, getValue: (member: Member) => member.is_duafa ? 'Duafa' : 'Bukan Duafa' },
    { key: 'occupation_status', label: 'Status Pekerjaan', width: 22, getValue: (member: Member) => sanitizeExcelInput(member.occupation_status) },
    { key: 'sambung_ngaji_status', label: 'Status Sambung Ngaji', width: 24, getValue: (member: Member) => sanitizeExcelInput(member.sambung_ngaji_status) },
    { key: 'order', label: 'No Urut', width: 10, getValue: (member: Member) => member.order ?? '' },
    // ID tetap jamaah (tidak berubah walau nama diganti). Dipakai aplikasi absensi
    // untuk mencocokkan data saat impor ulang.
    { key: 'uuid', label: 'ID Sensus', width: 38, getValue: (member: Member) => member.uuid },
] satisfies { key: string; label: string; width: number; getValue: (member: Member, index: number) => ExcelCell }[];

export type ExportColumn = (typeof EXPORT_COLUMNS)[number];
export type ExportColumnKey = ExportColumn['key'];

export const getMemberExportLabel = (exportType: MemberExportType) =>
    exportType === 'simple' ? 'Simple' : exportType === 'full' ? 'Lengkap' : 'Custom';

/** Baris Excel (array of arrays) untuk tiap jenis ekspor. */
export function buildMemberExportRows(members: Member[], exportType: MemberExportType, customColumns: ExportColumn[]): ExcelRow[] {
    // 1. Grouping Data berdasarkan Nama Keluarga
    const groupedData: Record<string, Member[]> = {};

    // Kita copy dulu dan sort berdasarkan Nama Keluarga biar rapi urutan groupnya
    const sortedForExcel = [...members].sort((a, b) =>
        (a.family_name || 'ZZZ').localeCompare(b.family_name || 'ZZZ')
    );

    sortedForExcel.forEach((member) => {
        const familyName = member.family_name || 'Tanpa Keluarga';
        if (!groupedData[familyName]) {
            groupedData[familyName] = [];
        }
        groupedData[familyName].push(member);
    });

    // 2. Membentuk Struktur Baris Excel (Array of Arrays)
    const excelRows: ExcelRow[] = [];

    if (exportType === 'simple') {
        const tableHeaders = ['No', 'Nama Panggilan', 'Nama Asli'];
        excelRows.push(tableHeaders);

        const sortedByOrder = [...members].sort((a, b) => {
            const orderDiff = (a.order || DEFAULT_MEMBER_ORDER) - (b.order || DEFAULT_MEMBER_ORDER);
            if (orderDiff !== 0) return orderDiff;
            const nameA = (a.alias || a.name || '').trim();
            const nameB = (b.alias || b.name || '').trim();
            return nameA.localeCompare(nameB, 'id', { sensitivity: 'base' });
        });

        sortedByOrder.forEach((row, index) => {
            excelRows.push([
                index + 1,
                row.alias || row.name,
                row.name
            ]);
        });
    } else if (exportType === 'full') {
        const tableHeaders = [
            'No', 'Nama Panggilan', 'Nama Asli', 'Jenjang',
            'Gender', 'Umur', 'Tgl Lahir', 'Status Nikah', 'Status Keaktifan'
        ];

        Object.keys(groupedData).forEach((family) => {
            excelRows.push([`KELUARGA: ${family.toUpperCase()}`]);
            excelRows.push(tableHeaders);

            const familyMembers = groupedData[family].sort((a, b) => (a.order || DEFAULT_MEMBER_ORDER) - (b.order || DEFAULT_MEMBER_ORDER));

            familyMembers.forEach((row, index) => {
                excelRows.push([
                    index + 1,
                    row.alias || row.name,
                    row.name,
                    row.level,
                    row.gender,
                    formatAge(row.date_of_birth),
                    row.date_of_birth ? dayjs(row.date_of_birth).format('DD MMM YYYY') : '-',
                    row.marriage_status,
                    row.is_active ? 'Aktif' : 'Non-Aktif'
                ]);
            });

            excelRows.push(['']);
            excelRows.push(['']);
        });
    } else {
        excelRows.push(customColumns.map((column) => column.label));

        members.forEach((row, index) => {
            excelRows.push(customColumns.map((column) => column.getValue(row, index)));
        });
    }

    return excelRows;
}

export function getMemberExportColumnWidths(exportType: MemberExportType, customColumns: ExportColumn[]): ColInfo[] {
    if (exportType === 'simple') {
        return [
            { wch: 8 },  // No
            { wch: 25 }, // Nama Panggilan
            { wch: 35 }, // Nama Asli
        ];
    }
    if (exportType === 'full') {
        return [
            { wch: 5 },  // No
            { wch: 20 }, // Nama Panggilan
            { wch: 30 }, // Nama Asli
            { wch: 10 }, // Jenjang
            { wch: 15 }, // Gender
            { wch: 10 }, // Umur
            { wch: 15 }, // Tgl Lahir
            { wch: 15 }, // Status Nikah
            { wch: 15 }, // Status
        ];
    }
    return customColumns.map((column) => ({ wch: column.width }));
}

/** Membuat file Excel dari daftar anggota lalu mengunduhnya. `xlsx` dimuat saat dipakai saja. */
export async function downloadMembersExcel(members: Member[], exportType: MemberExportType, customColumns: ExportColumn[]): Promise<void> {
    const XLSX = await import('xlsx');

    const excelRows = buildMemberExportRows(members, exportType, customColumns);

    // 3. Buat Worksheet dari Array of Arrays
    const ws = XLSX.utils.aoa_to_sheet(excelRows);

    // 4. Atur lebar kolom
    ws['!cols'] = getMemberExportColumnWidths(exportType, customColumns);

    const wb = XLSX.utils.book_new();
    const sheetName = exportType === 'simple' ? 'Urutan & Nama' : exportType === 'full' ? 'Data Per Keluarga' : 'Kolom Pilihan';
    XLSX.utils.book_append_sheet(wb, ws, sheetName);

    // 5. Download File
    const exportLabel = getMemberExportLabel(exportType);
    const fileName = `Data_Jamaah_${exportLabel}_${dayjs().format('DD-MM-YYYY')}.xlsx`;
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([excelBuffer], { type: 'application/octet-stream' }), fileName);
}
