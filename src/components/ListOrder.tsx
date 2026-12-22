import React, { useEffect, useMemo, useState, useRef } from "react";
import { useLocation } from "react-router";
import dayjs from "dayjs";
import {
    Search, Loader2, AlertCircle, TrendingUp, ShoppingBag
} from 'lucide-react';
import toast from 'react-hot-toast';

import { useOrders, useOrderDropdowns } from "../hooks/useOrders";
import { useOrderStats } from "../hooks/useOrderStats";
import type { DataOrder, OrderFormData, SelectedCategoryProps } from "../types/Order";
import { formatRupiah } from "../utils/formatters";

// Sub-components
import OrderHeader from "./OrderHeader";
import OrderCard from "./OrderCard";
import OrderSummaryModal from "./OrderSummaryModal";
import OrderFormModal from "./OrderFormModal";
import PaymentModal from "./PaymentModal";

import ConfirmDeleteModal from "./ConfirmDeleteModal";
import OrderFilterModal from "./OrderFilterModal";



const OrderListContent: React.FC = () => {
    const location = useLocation();
    const routeState = location.state as { selectedCategory?: SelectedCategoryProps } | undefined;

    // --- Hooks ---
    const [searchQuery, setSearchQuery] = useState("");
    const [showAllData] = useState(false);
    const [settingFilter, setSettingFilter] = useState({
        category: routeState?.selectedCategory || { label: "Semua Kategori", value: "", id: "", name: "", price: "" },
        isPayment: null as boolean | null,
        paymentMethod: null as string | null,
    });

    const {
        dataOrder, loading, error, uploading,
        fetchDataOrder, saveOrder, deleteOrder, updatePayment
    } = useOrders(settingFilter.category.id, showAllData);

    const { dataDropdownSensus, dataDropdownCategory } = useOrderDropdowns();

    // --- State Management ---
    const [modalPayment, setModalPayment] = useState(false);
    const [modalCreate, setModalCreate] = useState(false);
    const [modalSummary, setModalSummary] = useState(false);
    const [modalFilter, setModalFilter] = useState(false);
    const [modalDelete, setModalDelete] = useState(false);
    const [deleteId, setDeleteId] = useState<number | string | null>(null);



    const [modalUpdate, setModalUpdate] = useState(false);
    const [isMemberDropdownOpen, setIsMemberDropdownOpen] = useState(false);
    const [memberSearch, setMemberSearch] = useState("");
    const memberRef = useRef<HTMLDivElement>(null);

    const [dataUpload, setDataUpload] = useState<OrderFormData>({
        idCard: null as number | string | null,
        user: { label: "", value: "", id: "" },
        category: { label: "", value: "", id: "", name: "", price: "" },
        totalOrder: "",
        note: "",
        isPayment: false,
        moneyHolder: "",
        paymentMethod: "Cash",
        actualPrice: ""
    });

    const [actualPricePay, setActualPricePay] = useState("");
    const [isExactChange, setIsExactChange] = useState(false);
    const [quickPayMethod, setQuickPayMethod] = useState("Cash");
    const [quickPayHolder, setQuickPayHolder] = useState("Fachih");
    const [paymentDetail, setPaymentDetail] = useState({ id: "" as number | string, price: 0 });

    // --- Memoized Values ---
    const filteredOrder = useMemo(() => {
        return dataOrder.filter((item) => {
            const matchesSearch = searchQuery === "" || item.user_name.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesPayment = settingFilter.isPayment === null || item.is_payment === settingFilter.isPayment;
            const matchesMethod = settingFilter.paymentMethod === null || item.payment_method === settingFilter.paymentMethod;
            return matchesSearch && matchesPayment && matchesMethod;
        });
    }, [dataOrder, searchQuery, settingFilter.isPayment, settingFilter.paymentMethod]);

    const stats = useOrderStats(filteredOrder);

    const filteredMembers = useMemo(() =>
        dataDropdownSensus.filter(m => m.label.toLowerCase().includes(memberSearch.toLowerCase())),
        [dataDropdownSensus, memberSearch]
    );

    // Pemesan yang sudah punya pesanan di kategori yang sedang dipilih di form.
    // Dihitung dari semua pesanan (bukan hasil filter/pencarian), dan pesanan yang
    // sedang diedit tidak dihitung supaya pemesannya tetap bisa dipilih.
    const existingUserIds = useMemo(() => {
        const categoryId = String(dataUpload.category.id || settingFilter.category.id || '');
        if (!categoryId) return new Set<string>();
        return new Set(
            dataOrder
                .filter(o => String(o.id_category_order) === categoryId && o.id !== dataUpload.idCard)
                .map(o => String(o.user_id)),
        );
    }, [dataOrder, dataUpload.category.id, dataUpload.idCard, settingFilter.category.id]);

    // --- Handlers ---

    const executeAction = (type: 'create' | 'edit' | 'delete', payload?: DataOrder | number | string) => {
        if (type === 'create') {
            const preCategory = settingFilter.category.id
                ? {
                    label: settingFilter.category.label,
                    value: settingFilter.category.value,
                    id: settingFilter.category.id,
                    name: settingFilter.category.name,
                    price: settingFilter.category.price,
                }
                : { label: "", value: "", id: "", name: "", price: "" };
            setDataUpload({
                idCard: null,
                user: { label: "", value: "", id: "" },
                category: preCategory,
                totalOrder: "", note: "",
                isPayment: false, moneyHolder: "", paymentMethod: "Cash", actualPrice: ""
            });
            setMemberSearch("");
            setModalUpdate(false);
            setModalCreate(true);
        } else if (type === 'edit') {
            const order = payload as DataOrder;
            setDataUpload({
                idCard: order.id,
                user: { label: order.user_name, value: order.user_name, id: String(order.user_id) },
                category: {
                    label: order.name_category,
                    value: order.name_category,
                    id: String(order.id_category_order),
                    name: order.name_category,
                    price: String(order.unit_price)
                },
                totalOrder: String(order.total_order),
                note: order.note || "",
                isPayment: order.is_payment,
                moneyHolder: order.money_holder || "",
                paymentMethod: order.payment_method || "Cash",
                actualPrice: String(order.actual_price || "")
            });
            setMemberSearch(order.user_name);
            setModalUpdate(true);
            setModalCreate(true);
        } else if (type === 'delete') {
            if (payload !== undefined) {
                setDeleteId(payload as number | string);
                setModalDelete(true);
            }
        }
    };


    const handleSaveOrder = async () => {
        if (!dataUpload.user.id || !dataUpload.category.id || !dataUpload.totalOrder) {
            toast.error("Mohon lengkapi: Nama Pemesan, Kategori, dan Jumlah Pesanan.");
            return;
        }

        const unitPrice = parseInt(String(dataUpload.category.price), 10);
        if (!unitPrice || unitPrice <= 0) {
            toast.error("Harga kategori tidak valid. Pilih ulang kategori pesanan.");
            return;
        }

        if (dataUpload.isPayment) {
            if (!dataUpload.moneyHolder?.trim()) return toast.error("Harap pilih siapa 'Pemegang Uang'.");
            if (!dataUpload.paymentMethod?.trim()) return toast.error("Harap pilih 'Metode Pembayaran'.");
            const cleanPrice = String(dataUpload.actualPrice).replace(/[^0-9]/g, "");
            if (!cleanPrice || parseInt(cleanPrice, 10) <= 0) return toast.error("Harap masukkan 'Nominal Uang' yang diterima.");
        }

        const body = {
            user_name: dataUpload.user.value,
            user_id: String(dataUpload.user.id),
            id_category_order: String(dataUpload.category.id),
            name_category: dataUpload.category.label,
            total_order: parseInt(dataUpload.totalOrder),
            unit_price: unitPrice,
            note: dataUpload.note,
            is_payment: dataUpload.isPayment,
            money_holder: dataUpload.isPayment ? dataUpload.moneyHolder : null,
            payment_method: dataUpload.isPayment ? dataUpload.paymentMethod : null,
            actual_price: dataUpload.isPayment ? parseInt(String(dataUpload.actualPrice).replace(/[^0-9]/g, ""), 10) : 0
        };

        const result = await saveOrder(body, modalUpdate, dataUpload.idCard);
        if (result.success) {
            toast.success(modalUpdate ? "Pesanan berhasil diperbarui" : "Pesanan berhasil ditambahkan");
            setModalCreate(false);
            setModalUpdate(false);
            resetForm();
            fetchDataOrder();
        } else {
            toast.error(result.error || "Gagal menyimpan pesanan");
        }
    };

    const handleQuickPay = async () => {
        if (!isExactChange && !actualPricePay) {
            toast.error("Masukkan jumlah uang");
            return;
        }
        const numericPrice = isExactChange ? paymentDetail.price : parseInt(actualPricePay.replace(/[^0-9]/g, ""), 10);

        const result = await updatePayment(paymentDetail.id, numericPrice, quickPayHolder, quickPayMethod);
        if (result.success) {
            toast.success("Pembayaran berhasil dikonfirmasi");
            setModalPayment(false);
            setActualPricePay("");
            setQuickPayMethod("Cash");
            setQuickPayHolder("Fachih");
            fetchDataOrder();
        } else {
            toast.error(result.error || "Gagal mengkonfirmasi pembayaran");
        }
    };

    const handleDelete = async () => {
        if (!deleteId) return;
        const result = await deleteOrder(deleteId);
        if (result.success) {
            toast.success("Pesanan berhasil dihapus");
            setModalDelete(false);
            setDeleteId(null);
            fetchDataOrder();
        } else {
            toast.error(result.error || "Gagal menghapus pesanan");
        }
    };

    const resetForm = () => {
        setDataUpload({
            idCard: null,
            user: { label: "", value: "", id: "" },
            category: { label: "", value: "", id: "", name: "", price: "" },
            totalOrder: "", note: "",
            isPayment: false, moneyHolder: "", paymentMethod: "Cash", actualPrice: ""
        });
        setMemberSearch("");
    }

    const copyReport = () => {
        const currentDate = dayjs().format("DD MMM YYYY, HH:mm");
        const categoryLabel = settingFilter.category.label || "SEMUA KATEGORI";

        let text = `*📦 LAPORAN PESANAN*\n🏷️ Kategori: ${categoryLabel}\n🗓️ Update: ${currentDate}\n=========================\n`;
        const unpaid = filteredOrder.filter(item => !item.is_payment);
        const paid = filteredOrder.filter(item => item.is_payment);

        if (unpaid.length > 0) {
            text += `\n*⏳ BELUM LUNAS (${unpaid.length} Orang)*\n`;
            unpaid.forEach((item, idx) => {
                text += `${idx + 1}. *${item.user_name}*\n   └ 📦 ${item.total_order} pcs  💰 ${formatRupiah(item.unit_price * item.total_order)}\n${item.note ? `   └ 📝 _${item.note}_\n` : ''}`;
            });
        }
        if (paid.length > 0) {
            text += `\n*✅ SUDAH LUNAS (${paid.length} Orang)*\n`;
            paid.forEach((item, idx) => text += `${idx + 1}. ${item.user_name} (${item.total_order} pcs)\n`);
        }

        text += `\n=========================\n*📊 RINGKASAN KEUANGAN*\n📦 Total Barang: ${stats.totalItems} pcs\n💰 Potensi Omzet: ${formatRupiah(stats.totalValue)}\n-------------------------\n💵 Uang Masuk: ${formatRupiah(stats.totalReceived)}\n${stats.gap > 0 ? `⚠️ *Belum Tertagih: ${formatRupiah(stats.gap)}*\n` : '✨ *STATUS: LUNAS SEMUA* ✨\n'}`;

        navigator.clipboard.writeText(text).then(() => toast.success("Laporan berhasil disalin!")).catch(() => toast.error("Gagal menyalin teks."));
    };

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (memberRef.current && !memberRef.current.contains(event.target as Node)) setIsMemberDropdownOpen(false);
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Auto calculate actual price when payment is checked
    // We only auto-calculate IF actualPrice is empty (or 0) AND isPayment is enabled
    // and we use a ref to track if it was JUST enabled to avoid resetting user edits
    const wasPaymentRef = useRef(false);
    useEffect(() => {
        if (dataUpload.isPayment && !wasPaymentRef.current) {
            const total = parseInt(dataUpload.totalOrder || "0") * parseInt(dataUpload.category.price || "0");
            if (!isNaN(total) && total > 0) {
                setDataUpload(prev => ({ ...prev, actualPrice: String(total) }));
            }
        }
        wasPaymentRef.current = dataUpload.isPayment;
    }, [dataUpload.isPayment, dataUpload.totalOrder, dataUpload.category.price]);

    return (
        <div className="min-h-screen bg-slate-50 pb-20">
            <OrderHeader
                categoryLabel={settingFilter.category.label}
                dataCount={filteredOrder.length}
                onCopyReport={copyReport}
                onOpenFilter={() => setModalFilter(true)}
                onAddOrder={() => executeAction('create')}
            />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                <div className="relative mb-6">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                    <input
                        type="text"
                        placeholder="Cari nama pemesan..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-12 pr-4 py-3 bg-white border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all shadow-sm text-lg"
                    />
                </div>

                {loading && (
                    <div className="flex justify-center py-12"><Loader2 className="animate-spin text-blue-600" size={40} /></div>
                )}
                {error && <div className="p-4 bg-red-50 border border-red-100 rounded-2xl text-red-700 flex items-center gap-3"><AlertCircle /> {error}</div>}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredOrder.length > 0 ? filteredOrder.map((order) => (
                        <OrderCard
                            key={order.id}
                            order={order}
                            onEdit={(ord) => executeAction('edit', ord)}
                            onDelete={(id) => executeAction('delete', id)}
                            onPay={(ord) => {
                                setPaymentDetail({ id: ord.id, price: ord.unit_price * ord.total_order });
                                setModalPayment(true);
                            }}
                            formatRupiah={formatRupiah}
                        />
                    )) : !loading ? (
                        <div className="col-span-full py-20 text-center">
                            <div className="bg-white inline-block p-6 rounded-full mb-4 shadow-sm border border-slate-100">
                                <ShoppingBag size={48} className="text-slate-300" />
                            </div>
                            <h3 className="text-lg font-bold text-slate-800">Tidak Ada Pesanan</h3>
                            <p className="text-slate-500">Coba ubah filter atau tambah pesanan baru.</p>
                        </div>
                    ) : null}
                </div>
            </div>

            <button
                onClick={() => setModalSummary(true)}
                className="fixed bottom-6 right-6 flex items-center gap-2 px-6 py-4 bg-emerald-600 text-white rounded-full font-bold shadow-2xl shadow-emerald-200 hover:bg-emerald-700 transition-all z-40"
            >
                <TrendingUp size={20} />
                <span className="hidden sm:inline">Lihat Ringkasan</span>
            </button>

            {/* Modals */}
            {modalSummary && <OrderSummaryModal stats={stats} onClose={() => setModalSummary(false)} />}

            <OrderFormModal
                isOpen={modalCreate}
                isUpdate={modalUpdate}
                hideCategory={!modalUpdate && !!settingFilter.category.id}
                dataUpload={dataUpload}
                setDataUpload={setDataUpload}
                memberSearch={memberSearch}
                setMemberSearch={setMemberSearch}
                isMemberDropdownOpen={isMemberDropdownOpen}
                setIsMemberDropdownOpen={setIsMemberDropdownOpen}
                filteredMembers={filteredMembers}
                dataDropdownCategory={dataDropdownCategory}
                existingUserIds={existingUserIds}
                onSave={handleSaveOrder}
                onClose={() => { setModalCreate(false); resetForm(); }}
                uploading={uploading}
                memberRef={memberRef}
            />

            <PaymentModal
                isOpen={modalPayment}
                onClose={() => setModalPayment(false)}
                onConfirm={handleQuickPay}
                price={paymentDetail.price}
                actualPricePay={actualPricePay}
                setActualPricePay={setActualPricePay}
                isExactChange={isExactChange}
                setIsExactChange={setIsExactChange}
                paymentMethod={quickPayMethod}
                setPaymentMethod={setQuickPayMethod}
                moneyHolder={quickPayHolder}
                setMoneyHolder={setQuickPayHolder}
                uploading={uploading}
            />

            <OrderFilterModal
                isOpen={modalFilter}
                onClose={() => setModalFilter(false)}
                categoryLabel={settingFilter.category.label}
                onCategoryChange={(label, id) => {
                    // Bawa harga kategori yang dipilih; sebelumnya di-set "0" sehingga
                    // pesanan baru dari filter ini tersimpan dengan harga Rp 0.
                    const selected = dataDropdownCategory.find(c => String(c.id) === id);
                    setSettingFilter({
                        ...settingFilter,
                        category: id && selected
                            ? { label, value: label, id, name: selected.name ?? label, price: String(selected.price ?? '') }
                            : { label: 'Semua Kategori', value: '', id: '', name: '', price: '' },
                    });
                }}
                dataDropdownCategory={dataDropdownCategory}
                isPayment={settingFilter.isPayment}
                onPaymentStatusChange={(status) => setSettingFilter({ ...settingFilter, isPayment: status })}
                paymentMethod={settingFilter.paymentMethod}
                onPaymentMethodChange={(method) => setSettingFilter({ ...settingFilter, paymentMethod: method })}
                onReset={() => {
                    setSettingFilter({
                        category: { label: 'Semua Kategori', value: "", id: "", name: "", price: "" },
                        isPayment: null,
                        paymentMethod: null
                    });
                    setModalFilter(false);
                }}
                onApply={() => setModalFilter(false)}
            />



            <ConfirmDeleteModal
                isOpen={modalDelete}
                onClose={() => setModalDelete(false)}
                onConfirm={handleDelete}
                uploading={uploading}
            />
        </div>
    );
};

// Akses dibatasi di routes.tsx (ProtectedRoute ordersOnly / canManageOrders).
export default OrderListContent;
