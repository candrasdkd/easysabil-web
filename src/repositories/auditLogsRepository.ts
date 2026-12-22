import {
    addDoc,
    collection,
    getDocs,
    limit,
    orderBy,
    query,
    serverTimestamp,
    startAfter,
    where,
    type DocumentData,
    type QueryConstraint,
    type QueryDocumentSnapshot,
    type Timestamp,
} from 'firebase/firestore';
import { auth, db } from '../firebase/client';
import type { UserProfile } from '../types/auth';

const AUDIT_LOGS_COLLECTION = 'audit_logs';

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'IMPORT' | 'EXPORT';
export type AuditEntity = 'MEMBER' | 'FAMILY' | 'ORDER' | 'SYSTEM' | 'ATTENDANCE';

export interface AuditLogEntry {
    action: AuditAction;
    entity: AuditEntity;
    entity_id: string;
    entity_name: string;
    actor_uid: string;
    actor_email: string;
    actor_status: number;
    timestamp: Timestamp;
    changes?: string; // Serialized JSON of changes or description
    details?: string;
}

export const logAudit = async (
    action: AuditAction,
    entity: AuditEntity,
    entityId: string,
    entityName: string,
    profile: UserProfile | null,
    changes?: unknown,
    details?: string
) => {
    if (!profile) return; // Don't log if no user profile is available

    try {
        const logData = {
            action,
            entity,
            entity_id: entityId,
            entity_name: entityName,
            actor_uid: profile.uid,
            // Rules mencocokkan dengan email di token login; email di profil
            // bisa beda huruf besar/kecil dengan yang diketik saat daftar.
            actor_email: auth.currentUser?.email ?? profile.email,
            actor_status: profile.status,
            timestamp: serverTimestamp(),
        } as Omit<AuditLogEntry, 'timestamp'> & { timestamp: ReturnType<typeof serverTimestamp> };

        if (changes) {
            logData.changes = typeof changes === 'string' ? changes : JSON.stringify(changes);
        }
        
        if (details) {
            logData.details = details;
        }

        await addDoc(collection(db, AUDIT_LOGS_COLLECTION), logData);
    } catch (error) {
        console.error('Failed to write audit log:', error);
        // We don't throw here to avoid breaking the main application flow 
        // if auditing fails
    }
};

export type AuditLogRecord = AuditLogEntry & { id: string };
/** Posisi halaman berikutnya; berasal dari hasil getAuditLogs sebelumnya. */
export type AuditLogCursor = QueryDocumentSnapshot<DocumentData>;

/** Log terbaru lebih dulu, `pageSize` per halaman, bisa difilter per aksi. */
export async function getAuditLogs({
    action,
    pageSize,
    after,
}: {
    action?: string;
    pageSize: number;
    after?: AuditLogCursor | null;
}): Promise<{ logs: AuditLogRecord[]; nextCursor: AuditLogCursor | null }> {
    const constraints: QueryConstraint[] = [];
    if (action) constraints.push(where('action', '==', action));
    constraints.push(orderBy('timestamp', 'desc'), limit(pageSize));
    if (after) constraints.push(startAfter(after));

    const snapshot = await getDocs(query(collection(db, AUDIT_LOGS_COLLECTION), ...constraints));
    return {
        logs: snapshot.docs.map((logDoc) => ({ id: logDoc.id, ...logDoc.data() }) as AuditLogRecord),
        nextCursor: snapshot.docs.at(-1) ?? null,
    };
}
