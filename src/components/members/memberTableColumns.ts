import type { Member } from '../../types/member';

export type MemberTableColumn = { label: string; key: keyof Member; width: string };

export function getMemberTableColumns(isAdminOrSuperAdmin: boolean, isMudaMudi: boolean): MemberTableColumn[] {
    const cols: MemberTableColumn[] = [
        { label: 'Nama Panggilan', key: 'name', width: 'min-w-[200px]' },
        { label: 'Jenjang', key: 'level', width: 'min-w-[120px]' },
        { label: 'Gender', key: 'gender', width: 'min-w-[120px]' },
    ];

    if (isAdminOrSuperAdmin) {
        cols.push({ label: 'Kelompok', key: 'kelompok', width: 'min-w-[130px]' });
    }

    cols.push(
        { label: 'Umur', key: 'age', width: 'w-24' },
        { label: 'Tgl Lahir', key: 'date_of_birth', width: 'min-w-[150px]' }
    );

    if (isMudaMudi) {
        cols.push(
            { label: 'Status Pekerjaan', key: 'occupation_status', width: 'min-w-[160px]' },
            { label: 'Sambung Ngaji', key: 'sambung_ngaji_status', width: 'min-w-[160px]' }
        );
    } else {
        cols.push(
            { label: 'Status Nikah', key: 'marriage_status', width: 'min-w-[140px]' }
        );
    }

    cols.push({ label: 'Keluarga', key: 'family_name', width: 'min-w-[120px]' });

    if (!isMudaMudi) {
        cols.push({ label: 'No', key: 'order', width: 'w-16' });
    }

    return cols;
}
