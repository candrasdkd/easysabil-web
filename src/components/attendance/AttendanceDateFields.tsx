import CustomDatePicker from '../common/CustomDatePicker';

interface SessionDateFieldProps {
    inputDate: string;
    onInputDateChange: (date: string) => void;
}

/** Tanggal sesi di tab input. */
export function SessionDateField({ inputDate, onInputDateChange }: SessionDateFieldProps) {
    return (
        <div className="flex-1 max-w-xs sm:max-w-sm">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Tanggal Sesi
            </label>
            <CustomDatePicker
                value={inputDate}
                onChange={(val) => onInputDateChange(val)}
                displayFormat="dddd, DD MMMM YYYY"
            />
        </div>
    );
}

interface RekapDateRangeFieldsProps {
    rekapStartDate: string;
    rekapEndDate: string;
    onRekapStartDateChange: (date: string) => void;
    onRekapEndDateChange: (date: string) => void;
}

/** Rentang tanggal di tab rekap. */
export function RekapDateRangeFields({
    rekapStartDate,
    rekapEndDate,
    onRekapStartDateChange,
    onRekapEndDateChange,
}: RekapDateRangeFieldsProps) {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
            <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Dari Tanggal
                </label>
                <CustomDatePicker
                    value={rekapStartDate}
                    onChange={(val) => onRekapStartDateChange(val)}
                />
            </div>

            <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Sampai Tanggal
                </label>
                <CustomDatePicker
                    value={rekapEndDate}
                    onChange={(val) => onRekapEndDateChange(val)}
                />
            </div>
        </div>
    );
}
