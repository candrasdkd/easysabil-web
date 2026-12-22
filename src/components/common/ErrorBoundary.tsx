import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
    children: ReactNode;
    /** Error dibersihkan saat nilai ini berubah (mis. pindah halaman). */
    resetKey?: string;
    /** Tampilkan fallback memenuhi layar (dipakai di luar layout). */
    fullScreen?: boolean;
}

interface ErrorBoundaryState {
    error: Error | null;
}

/** File chunk versi lama tidak ada lagi setelah deploy baru. */
function isChunkLoadError(error: Error): boolean {
    return error.name === 'ChunkLoadError'
        || /dynamically imported module|Importing a module script failed|Failed to fetch dynamically/i
            .test(error.message);
}

/**
 * Menangkap error saat render supaya satu halaman yang gagal tidak membuat
 * seluruh aplikasi menjadi layar putih.
 */
export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    state: ErrorBoundaryState = { error: null };

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return { error };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error('Halaman gagal ditampilkan:', error, info.componentStack);
    }

    componentDidUpdate(prevProps: ErrorBoundaryProps) {
        if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
            this.setState({ error: null });
        }
    }

    render() {
        const { error } = this.state;
        if (!error) return this.props.children;

        const chunkError = isChunkLoadError(error);

        return (
            <div className={`flex items-center justify-center bg-slate-50 p-6 ${this.props.fullScreen ? 'min-h-screen' : 'min-h-[70vh]'}`}>
                <div role="alert" className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-lg">
                    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-600">
                        <AlertTriangle size={28} />
                    </div>
                    <h2 className="mb-2 text-xl font-bold text-slate-900">
                        {chunkError ? 'Aplikasi sudah diperbarui' : 'Halaman gagal ditampilkan'}
                    </h2>
                    <p className="mb-6 text-sm text-slate-500">
                        {chunkError
                            ? 'Ada versi baru EasySabil. Muat ulang halaman untuk melanjutkan.'
                            : 'Terjadi kesalahan saat menampilkan halaman ini. Coba muat ulang; kalau masih gagal, hubungi admin.'}
                    </p>
                    <div className="flex flex-col gap-3 sm:flex-row">
                        <button
                            type="button"
                            onClick={() => window.location.reload()}
                            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white transition-colors hover:bg-blue-700"
                        >
                            <RefreshCw size={18} />
                            Muat ulang
                        </button>
                        <button
                            type="button"
                            onClick={() => window.location.assign('/')}
                            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 font-semibold text-slate-600 transition-colors hover:bg-slate-50"
                        >
                            <Home size={18} />
                            Ke Beranda
                        </button>
                    </div>
                </div>
            </div>
        );
    }
}
