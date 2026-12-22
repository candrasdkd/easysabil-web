export const EMPTY_AUDIT_VALUE = '(kosong)';

export type AuditChangeRow =
    | { key: string; kind: 'diff'; oldValue: string; newValue: string }
    | { key: string; kind: 'value'; value: string };

const isBlank = (value: unknown) => value === null || value === undefined || value === '';

function isDiff(value: unknown): value is { old?: unknown; new?: unknown } {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        && ('old' in value || 'new' in value);
}

/** Tampilkan nilai apa adanya; `0` dan `false` bukan "kosong". */
export function formatAuditValue(value: unknown): string {
    if (isBlank(value)) return EMPTY_AUDIT_VALUE;
    if (typeof value === 'boolean') return value ? 'Ya' : 'Tidak';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
}

/**
 * Uraikan kolom `changes` audit log. Mendukung dua bentuk yang tersimpan:
 * `{ field: { old, new } }` (perubahan) dan `{ field: nilai }` (nilai yang dicatat).
 * Mengembalikan null bila bukan objek JSON, supaya teks aslinya ditampilkan.
 */
export function parseAuditChanges(changesStr: string): AuditChangeRow[] | null {
    let parsed: unknown;
    try {
        parsed = JSON.parse(changesStr);
    } catch {
        return null;
    }
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;

    const rows: AuditChangeRow[] = [];
    for (const [key, value] of Object.entries(parsed)) {
        if (isDiff(value)) {
            if (isBlank(value.old) && isBlank(value.new)) continue;
            rows.push({ key, kind: 'diff', oldValue: formatAuditValue(value.old), newValue: formatAuditValue(value.new) });
        } else if (!isBlank(value)) {
            rows.push({ key, kind: 'value', value: formatAuditValue(value) });
        }
    }
    return rows;
}
