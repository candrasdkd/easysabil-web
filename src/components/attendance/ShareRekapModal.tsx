import { Share2, X } from 'lucide-react';

interface ShareRekapModalProps {
    onClose: () => void;
    onShare: () => void;
}

/** Konfirmasi sebelum rekap dikirim ke WhatsApp. */
export default function ShareRekapModal({ onClose, onShare }: ShareRekapModalProps) {
    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
            <div className="bg-white rounded-2xl w-full max-w-sm p-5 shadow-2xl animate-in zoom-in-95">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="font-bold text-slate-800 text-base">Share Rekap WhatsApp</h3>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
                        <X size={20} />
                    </button>
                </div>
                <p className="text-xs text-slate-500 mb-4">
                    Format ringkasan presensi akan disiapkan untuk dikirimkan ke grup WhatsApp.
                </p>
                <button
                    onClick={onShare}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-lg shadow-emerald-200 transition-all flex items-center justify-center gap-2 text-sm"
                >
                    <Share2 size={18} /> Kirim Sekarang
                </button>
            </div>
        </div>
    );
}
