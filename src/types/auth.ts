import type { User } from 'firebase/auth';

export interface UserProfile {
    uid: string;
    email: string;
    status: number;
    kelompok: string;
    isActive: boolean;
    createdAt?: unknown;
}

export interface AuthContextValue {
    user: User | null;
    profile: UserProfile | null;
    loading: boolean;
    signOut: () => Promise<void>;
    resetPassword: (email: string) => Promise<void>;
}
