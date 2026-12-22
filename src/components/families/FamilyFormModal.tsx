import type { FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import { KELOMPOK_OPTIONS } from '../../constants/kelompok';
import type { FamilyInput } from '../../repositories/familiesRepository';
import { FAMILY_INPUT_CLASS } from './familyFormStyles';

interface FamilyFormModalProps {
    isEditing: boolean;
    form: FamilyInput;
    onChange: (form: FamilyInput) => void;
    onSubmit: (e: FormEvent) => void;
    onClose: () => void;
    saving: boolean;
    /** Pengurus Kelompok: kelompok dikunci ke kelompoknya sendiri. */
    isKelompokEditor: boolean;
}

export default function FamilyFormModal({ isEditing, form, onChange, onSubmit, onClose, saving, isKelompokEditor }: FamilyFormModalProps) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => !saving && onClose()} />
            <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 animate-fade-up">
                <div className="flex items-center justify-between mb-5">
                    <h3 className="text-lg font-bold text-slate-900">
                        {isEditing ? 'Edit Keluarga' : 'Tambah Keluarga'}
                    </h3>
                    <button onClick={() => !saving && onClose()}
                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors">
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={onSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-1.5">Nama Keluarga</label>
                        <input
                            type="text"
                            required
                            placeholder="cth. Keluarga Ahmad"
                            value={form.name}
                            onChange={e => onChange({ ...form, name: e.target.value })}
                            className={FAMILY_INPUT_CLASS}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-1.5">Kelompok</label>
                        {isKelompokEditor ? (
                            // Status 3: kelompok dikunci ke kelompok sendiri
                            <div className={FAMILY_INPUT_CLASS + ' bg-slate-50 text-slate-500 cursor-not-allowed'}>
                                {form.kelompok || '-'}
                            </div>
                        ) : (
                            <select
                                required
                                value={form.kelompok}
                                onChange={e => onChange({ ...form, kelompok: e.target.value })}
                                className={FAMILY_INPUT_CLASS + ' appearance-none'}
                            >
                                <option value="" disabled>Pilih Kelompok</option>
                                {KELOMPOK_OPTIONS.map(k => (
                                    <option key={k} value={k}>{k}</option>
                                ))}
                            </select>
                        )}
                    </div>
                    <div className="flex gap-3 pt-1">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="flex-1 py-2.5 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-sm font-medium transition-all disabled:opacity-50"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition-all disabled:opacity-60 shadow-md shadow-blue-200"
                        >
                            {saving
                                ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                : <Check size={16} />
                            }
                            Simpan
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
