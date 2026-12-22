import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signOut as firebaseSignOut, sendPasswordResetEmail, type User } from 'firebase/auth';
import { auth } from "../firebase/client";
import { subscribeUserProfile } from "../repositories/usersRepository";
import { clearSavedMemberFilters } from "../components/members/memberFilterStorage";
import { resetSessionData } from "../lib/sessionReset";
import { AuthContext } from './auth';
import type { UserProfile } from '../types/auth';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);
    // Track the active Firestore snapshot listener so we can cancel it properly
    const snapshotUnsubRef = useRef<(() => void) | null>(null);
    // uid akun terakhir, untuk mendeteksi ganti akun tanpa logout lebih dulu.
    const lastUidRef = useRef<string | null>(null);

    useEffect(() => {
        const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
            // ✅ Always cancel the previous snapshot listener before setting up a new one
            if (snapshotUnsubRef.current) {
                snapshotUnsubRef.current();
                snapshotUnsubRef.current = null;
            }

            const previousUid = lastUidRef.current;
            lastUidRef.current = currentUser?.uid ?? null;

            // Logout (manual, sesi habis, atau dari tab lain) atau login ke akun
            // lain: cache data dan filter daftar anggota milik akun sebelumnya
            // tidak boleh terbawa ke akun berikutnya.
            if (!currentUser || (previousUid !== null && previousUid !== currentUser.uid)) {
                resetSessionData();
                clearSavedMemberFilters();
            }

            if (currentUser) {
                // Reset to clean state before loading new profile
                setProfile(null);
                setLoading(true);
                setUser(currentUser);

                const unsubscribeSnapshot = subscribeUserProfile(
                    currentUser.uid,
                    currentUser.email ?? '',
                    (nextProfile) => {
                        setProfile(nextProfile);
                        setLoading(false);
                    },
                    (error) => {
                        console.error("Error fetching profile:", error);
                        setProfile(null);
                        setLoading(false);
                    }
                );

                // ✅ Store the unsubscriber in the ref — this is the key fix!
                snapshotUnsubRef.current = unsubscribeSnapshot;
            } else {
                setUser(null);
                setProfile(null);
                setLoading(false);
            }
        });

        return () => {
            unsubscribeAuth();
            // ✅ Also clean up snapshot on unmount
            if (snapshotUnsubRef.current) {
                snapshotUnsubRef.current();
                snapshotUnsubRef.current = null;
            }
        };
    }, []);

    const signOut = useCallback(async () => {
        // ✅ Cancel snapshot immediately so no stale updates fire after logout
        if (snapshotUnsubRef.current) {
            snapshotUnsubRef.current();
            snapshotUnsubRef.current = null;
        }
        setUser(null);
        setProfile(null);
        await firebaseSignOut(auth);
    }, []);

    const resetPassword = useCallback(async (email: string) => {
        await sendPasswordResetEmail(auth, email);
    }, []);

    const contextValue = useMemo(
        () => ({ user, profile, loading, signOut, resetPassword }),
        [user, profile, loading, signOut, resetPassword],
    );

    return (
        <AuthContext.Provider value={contextValue}>
            {children}
        </AuthContext.Provider>
    );
};
