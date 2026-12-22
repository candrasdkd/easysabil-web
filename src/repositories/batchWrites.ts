import { writeBatch, type WriteBatch } from 'firebase/firestore';
import { db } from '../firebase/client';

/** Batas aman jumlah operasi per writeBatch (maksimal Firestore 500). */
export const BATCH_LIMIT = 450;

/**
 * Menulis `items` dalam beberapa writeBatch berurutan. Setiap batch
 * di-commit sendiri, jadi kegagalan di tengah jalan bisa menyisakan
 * sebagian data yang sudah tertulis.
 */
export async function commitInBatches<T>(
    items: readonly T[],
    apply: (batch: WriteBatch, item: T) => void,
): Promise<void> {
    for (let start = 0; start < items.length; start += BATCH_LIMIT) {
        const batch = writeBatch(db);
        items.slice(start, start + BATCH_LIMIT).forEach((item) => apply(batch, item));
        await batch.commit();
    }
}
