import dayjs from 'dayjs';

/**
 * Formats a number or string as Indonesian Rupiah currency
 */
export const formatRupiah = (n: string | number): string => {
    const num = typeof n === "string" ? parseInt(n.replace(/[^0-9-]/g, ""), 10) || 0 : Number(n) || 0;
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(num);
};

/**
 * Formats a date of birth into human-readable years and months
 */
export const formatAge = (dob: string | null | undefined): string => {
    if (!dob) return '-';
    const birthDate = dayjs(dob);
    const today = dayjs();
    if (birthDate.isAfter(today)) return '-';

    const years = today.diff(birthDate, 'year');
    const months = today.diff(birthDate.add(years, 'year'), 'month');

    if (years === 0 && months === 0) return '< 1 Bulan';
    if (years === 0) return `${months} Bulan`;
    if (months === 0) return `${years} Tahun`;
    return `${years} Tahun ${months} Bulan`;
};

/**
 * Isi sel dari file import untuk disimpan ke database: apa adanya, tanpa tanda
 * kutip anti-formula (itu hanya untuk file export, lihat sanitizeExcelInput).
 * Tanda "-" sebagai pengisi sel kosong dianggap kosong.
 */
export const readImportCell = (val: unknown): string => {
    const s = String(val ?? '').trim();
    return /^[-–—]+$/.test(s) ? '' : s;
};

/**
 * Sanitizes string to prevent Excel/CSV formula injection (untuk export saja).
 */
export const sanitizeExcelInput = (val: unknown): string => {
    const s = String(val ?? '').trim();
    if (/^[=+\-@]/.test(s)) {
        return `'${s}`;
    }
    return s;
};

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function toStrictIsoDate(year: string, month: string, day: string): string | null {
    const iso = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    // dayjs "membulatkan" tanggal mustahil (31 Feb -> 3 Mar), jadi cek bolak-balik.
    const parsed = dayjs(iso);
    return ISO_DATE_PATTERN.test(iso) && parsed.isValid() && parsed.format('YYYY-MM-DD') === iso ? iso : null;
}

/**
 * Membaca tanggal dari sel Excel menjadi `YYYY-MM-DD`.
 * Mendukung serial date Excel, `YYYY-MM-DD`, dan `DD/MM/YYYY` / `DD-MM-YYYY`
 * (tahun 2 digit juga). Mengembalikan `''` untuk sel kosong dan `null` untuk
 * nilai yang tidak bisa dipahami, supaya pemanggil bisa menolaknya.
 */
export const parseExcelDate = (value: unknown): string | null => {
    if (value === null || value === undefined) return '';

    if (typeof value === 'number') {
        // Serial Excel = jumlah hari sejak 30 Des 1899 (dihitung di UTC).
        const date = new Date(Math.round((value - 25569) * 86400 * 1000));
        return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
    }

    const text = String(value).trim();
    if (!text) return '';

    const isoMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (isoMatch) return toStrictIsoDate(isoMatch[1], isoMatch[2], isoMatch[3]);

    const dmyMatch = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/);
    if (dmyMatch) {
        let year = dmyMatch[3];
        if (year.length === 2) year = Number(year) > 50 ? `19${year}` : `20${year}`;
        return toStrictIsoDate(year, dmyMatch[2], dmyMatch[1]);
    }

    return null;
};

/** Kunci pencocokan anggota: nama + keluarga + tanggal lahir (tanpa beda huruf besar/kecil). */
export const buildMemberMatchKey = (name: string, familyName: string, dateOfBirth: string): string =>
    [name, familyName, dateOfBirth].map((part) => part.trim().toLowerCase()).join('|');
