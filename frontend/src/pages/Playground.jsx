import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
    Hourglass,
    PlayCircle,
    RefreshCw,
    UserRound,
    Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import {
    createCaramboleSessionOrder,
    getCaramboleQueueStatus,
    listCaramboleRates,
    listCaramboleTables,
    cancelCaramboleOrder,
} from '../caramboleApi';
import { useAuth } from '../context/AuthContext';
import ConfirmModal from '../components/ConfirmModal';

const DEFAULT_PACKAGES = [60, 90, 120, 150].map((m) => ({ duration_minutes: m, price: null }));

const ORDER_WINDOW_MINUTES = 10;
const ORDER_WINDOW_MS = ORDER_WINDOW_MINUTES * 60 * 1000;

const formatCountdown = (ms) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(s / 60);
    const h = Math.floor(m / 60);
    if (h > 0) return `${String(h).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

const formatTimeLeft = (ms) => {
    const totalSeconds = Math.floor(ms / 1000);
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const getTableRuntime = (table, now) => {
    if (!table || table.is_available) {
        return { remainingMs: 0, windowOpen: true, windowOpensInMs: 0 };
    }
    const end = table.current_session_end ? new Date(table.current_session_end).getTime() : 0;
    const remaining = Math.max(0, end - now);
    return {
        remainingMs: remaining,
        windowOpen: remaining <= ORDER_WINDOW_MS,
        windowOpensInMs: Math.max(0, remaining - ORDER_WINDOW_MS),
    };
};

const Playground = () => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const [searchParams] = useSearchParams();
    
    // Translation helper for playground.ui.* keys
    const tp = useCallback((k, o) => t(`playground.ui.${k}`, o), [t]);

    const [tables, setTables] = useState([]);
    const [selectedTableUuid, setSelectedTableUuid] = useState('');
    const [queueStatus, setQueueStatus] = useState(null);
    const [rates, setRates] = useState([]);
    const [nowMs, setNowMs] = useState(Date.now());
    const [customerName, setCustomerName] = useState('');
    const [duration, setDuration] = useState(60);
    const [error, setError] = useState('');
    const [actionMessage, setActionMessage] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [pendingCancel, setPendingCancel] = useState(null);

    const isAdmin = ['ADMIN', 'KITCHEN', 'STAFF'].includes(user?.role);
    const cafeId = user?.cafe_id || searchParams.get('cafe');

    // Load tables and rates
    const loadData = useCallback(async (isSilent = false) => {
        try {
            const [tRes, rRes] = await Promise.all([
                listCaramboleTables(cafeId), 
                listCaramboleRates(cafeId)
            ]);
            setTables(tRes);
            setRates(rRes);
            
            // Auto-select the first free table the first time tables arrive.
            setSelectedTableUuid((current) => {
                if (current || tRes.length === 0) return current;
                return (tRes.find((table) => table.is_available) || tRes[0]).uuid;
            });
        } catch (e) {
            if (!isSilent) setError(tp('error_failed_load_tables'));
            console.error('Failed to load data:', e);
        } finally {
            setLoaded(true);
        }
    }, [cafeId, tp]);

    // Refresh queue status for selected table
    const refreshQueue = useCallback(async () => {
        if (!selectedTableUuid) return;
        try {
            const data = await getCaramboleQueueStatus(selectedTableUuid);
            setQueueStatus(data);
        } catch (e) {
            console.error('Failed to refresh queue:', e);
        }
    }, [selectedTableUuid]);

    // Initial load
    useEffect(() => { 
        loadData(); 
    }, [loadData]);

    // Refresh queue when table selection changes
    useEffect(() => {
        refreshQueue();
    }, [refreshQueue]);

    // Periodic refresh
    useEffect(() => {
        const interval = setInterval(() => {
            setNowMs(Date.now());
            refreshQueue();
        }, 5000);
        return () => clearInterval(interval);
    }, [refreshQueue]);

    // Handle placing an order
    const handlePlaceOrder = async (e) => {
        e.preventDefault();
        
        // Validation
        if (!customerName.trim()) {
            setError(tp('error_name_required_step'));
            return;
        }
        
        const table = tables.find((t) => t.uuid === selectedTableUuid);
        if (!table) {
            setError(tp('error_choose_table_first'));
            return;
        }

        setError(''); 
        setActionMessage('');
        setIsSubmitting(true);

        try {
            // Use table.id (database ID) for the API call
            await createCaramboleSessionOrder({
                table: table.id,
                customer_name: customerName.trim(),
                duration_minutes: duration,
            });
            
            // Show appropriate success message
            if (table.is_available) {
                setActionMessage(tp('message_order_started', { table: table.code }));
            } else {
                // Get updated queue to show position
                const updatedQueue = await getCaramboleQueueStatus(selectedTableUuid);
                const position = updatedQueue?.queue?.length || 1;
                setActionMessage(tp('message_order_queued', { table: table.code, position }));
            }
            
            // Reset form
            setCustomerName('');
            
            // Refresh data
            await loadData(true);
            await refreshQueue();
            
        } catch (err) {
            setError(err.message || tp('error_unable_place'));
        } finally {
            setIsSubmitting(false);
        }
    };

    // Staff cancel a game or booking (after confirming in a modal)
    const confirmCancel = async () => {
        const uuid = pendingCancel;
        setPendingCancel(null);
        try {
            await cancelCaramboleOrder(uuid);
            setActionMessage(t('admin.carambole.cancel_success'));
            await loadData(true);
            await refreshQueue();
        } catch {
            setError(t('admin.carambole.errors.cancel_fail'));
        }
    };
    const handleAdminCancel = (uuid) => setPendingCancel(uuid);

    const packages = rates.length > 0 ? rates : DEFAULT_PACKAGES;
    const selectedPackage = packages.find((p) => p.duration_minutes === duration);

    // Memoized values
    const selectedTable = useMemo(
        () => tables.find((t) => t.uuid === selectedTableUuid), 
        [tables, selectedTableUuid]
    );
    
    const runtime = useMemo(
        () => getTableRuntime(selectedTable, nowMs), 
        [selectedTable, nowMs]
    );
    
    const availableTables = useMemo(
        () => tables.filter(t => t.is_available), 
        [tables]
    );
    
    const busyTables = useMemo(
        () => tables.filter(t => !t.is_available), 
        [tables]
    );

    // Get button state
    const canPlaceOrder = useMemo(() => {
        if (!selectedTable || !customerName.trim() || isSubmitting) return false;
        // If table is busy, only allow ordering during the 10-minute window
        if (!selectedTable.is_available && !runtime.windowOpen) return false;
        return true;
    }, [selectedTable, customerName, isSubmitting, runtime.windowOpen]);

    // Get button text
    const getButtonText = () => {
        if (isSubmitting) return tp('order_btn_placing');
        if (!selectedTable) return tp('order_btn_choose_table');
        
        if (!selectedTable.is_available && !runtime.windowOpen) {
            return tp('order_btn_ordering_opens', { 
                countdown: formatTimeLeft(runtime.windowOpensInMs) 
            });
        }
        
        if (selectedTable.is_available) {
            return tp('order_btn_start_package', { table: selectedTable.code });
        }
        
        return tp('order_btn_join_queue', { table: selectedTable.code });
    };

    return (
        <div className="min-h-screen bg-[#f7efe1] pb-16 relative overflow-hidden font-sans">
            {/* Background decorations */}
            <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#E89315]/15 blur-3xl" />
            <div className="absolute top-72 -left-24 w-64 h-64 rounded-full bg-[#1f4028]/10 blur-3xl" />

            <div className="max-w-md mx-auto lg:max-w-5xl px-4 pt-20 space-y-4 relative z-10">
                {/* Header */}
                <motion.section
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-2xl bg-[#1C1410] p-6 text-white shadow-lg"
                >
                    <p className="text-[11px] uppercase tracking-[0.2em] text-amber-200 font-black">
                        {tp('badge_booking')}
                    </p>
                    <h1 className="mt-1 text-2xl sm:text-3xl !text-white">
                        {t('playground.title')}
                    </h1>
                    <p className="mt-2 text-sm text-white/70">
                        Pick a table, choose how long you want to play and add your name. If a table is busy you can join the queue in its last 10 minutes.
                    </p>
                </motion.section>
                {/* Error & Success Messages */}
                {error && (
                    <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                        {error}
                    </div>
                )}
                {actionMessage && (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
                        {actionMessage}
                    </div>
                )}

                <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
                <div className="space-y-4">
                {/* Section 1: Choose Table */}
                <section className="rounded-xl bg-white border border-black/5 p-4 shadow-sm">
                    <div className="flex items-center justify-between mb-3">
                        <h2 className="text-lg font-black text-[#E89315] capitalize() tracking-tighter">
                            {tp('section_choose_table')}
                        </h2>
                        <button 
                            onClick={() => loadData()} 
                            disabled={isSubmitting}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#E89315] px-3 py-2 text-xs font-black text-white hover:bg-[#d4830d] transition-colors disabled:opacity-50"
                        >
                            <RefreshCw size={14} className={isSubmitting ? 'animate-spin' : ''} /> 
                            {tp('action_refresh')}
                        </button>
                    </div>
                    
                    {tables.length === 0 ? (
                        <p className="text-gray-500 text-center py-4">
                            {loaded ? 'No carambole tables are set up yet.' : tp('loading_tables')}
                        </p>
                    ) : (
                        <div className="space-y-4">
                            {/* Available Tables */}
                            <div>
                                <p className="text-[11px] font-black uppercase text-emerald-700 mb-2">
                                    {tp('group_available_now', { count: availableTables.length })}
                                </p>
                                {availableTables.length > 0 ? (
                                    <div className="grid grid-cols-2 gap-2">
                                        {availableTables.map((t) => (
                                            <button 
                                                key={t.uuid} 
                                                onClick={() => setSelectedTableUuid(t.uuid)} 
                                                className={`rounded-2xl border p-3 text-left transition-all ${
                                                    selectedTableUuid === t.uuid 
                                                        ? 'border-[#E89315] bg-amber-50 ring-2 ring-[#E89315]/20' 
                                                        : 'border-emerald-200 bg-emerald-50 hover:border-emerald-300'
                                                }`}
                                            >
                                                <p className="font-black text-gray-900">{t.code}</p>
                                                <p className="mt-1 text-[10px] font-black text-[#E89315] capitalize">
                                                    {tp('card_start_immediately')}
                                                </p>
                                            </button>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-[11px] text-gray-500 ">{tp('text_no_available')}</p>
                                )}
                            </div>
                            
                            {/* Busy Tables */}
                            {busyTables.length > 0 && (
                                <div>
                                    <p className="text-[11px] font-black capitalize text-amber-700 mb-2">
                                        {tp('group_active_tables', { count: busyTables.length })}
                                    </p>
                                    <div className="grid grid-cols-1 gap-2">
                                        {busyTables.map((t) => {
                                            const tableRuntime = getTableRuntime(t, nowMs);
                                            const canJoinQueue = tableRuntime.windowOpen;
                                            
                                            return (
                                                <button 
                                                    key={t.uuid} 
                                                    onClick={() => setSelectedTableUuid(t.uuid)} 
                                                    className={`rounded-2xl border p-3 text-left transition-all ${
                                                        selectedTableUuid === t.uuid 
                                                            ? 'border-[#E89315] bg-amber-50 ring-2 ring-[#E89315]/20' 
                                                            : 'border-amber-200 bg-amber-50 hover:border-amber-300'
                                                    }`}
                                                >
                                                    <div className="flex items-center justify-between">
                                                        <div>
                                                            <p className="font-black text-gray-900">{t.code}</p>
                                                            <p className="text-[10px] font-bold text-amber-600">
                                                                {canJoinQueue
                                                                    ? tp('status_queue_ordering_open', { minutes: ORDER_WINDOW_MINUTES })
                                                                    : `Queue opens in ${formatCountdown(tableRuntime.windowOpensInMs)}`
                                                                }
                                                            </p>
                                                        </div>
                                                        <p className="text-[11px] font-black text-amber-700">
                                                            {tp('label_ends_in', { countdown: formatCountdown(tableRuntime.remainingMs) })}
                                                        </p>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </section>

                {/* Section 2: Queue Status */}
                <section className="rounded-xl bg-white border border-black/5 p-4 shadow-sm space-y-3">
                    <h2 className="text-lg font-black text-[#E89315] capitalize tracking-tighter">
                        {tp('section_queue_status')}: {selectedTable ? tp('label_table_code', { table: selectedTable.code }) : '--'}
                    </h2>
                    
                    {/* Active Session */}
                    <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 flex justify-between items-center transition-all">
                        <div>
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">
                                {queueStatus?.active_order
                                    ? `${tp('section_active_session')}: ${queueStatus.active_order.customer_name}`
                                    : 'Table is free. Start playing now.'}
                            </p>
                            {/* <p className="font-black text-xl text-gray-800 leading-none">
                                {queueStatus?.active_order?.customer_name || t('admin.carambole.labels.guest')}
                            </p> */}
                            {queueStatus?.active_order && (
                                <p className="text-[#E89315] font-black text-xs flex items-center gap-1 mt-2">
                                    <Hourglass size={12} /> {tp('label_countdown', { countdown: formatCountdown(runtime.remainingMs) })}
                                </p>
                            )}
                        </div>
                        {isAdmin && queueStatus?.active_order && (
                            <button 
                                onClick={() => handleAdminCancel(queueStatus.active_order.uuid)} 
                                className="bg-red-100 text-red-600 p-3 rounded-2xl hover:bg-red-200 transition-colors"
                                title="Cancel session"
                            >
                                <Trash2 size={20} />
                            </button>
                        )}
                    </div>
                    
                    {/* Waiting Queue */}
                    <div className="space-y-2">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">
                            {tp('section_waiting_queue')} ({queueStatus?.queue?.length || 0})
                        </p>
                        {queueStatus?.queue?.length > 0 ? (
                            queueStatus.queue.map((q, idx) => (
                                <div 
                                    key={q.uuid} 
                                    className="bg-white p-4 rounded-2xl border border-gray-100 flex justify-between items-center shadow-sm"
                                >
                                    <div className="flex items-center gap-3">
                                        <span className="w-6 h-6 rounded-full bg-amber-100 text-[#E89315] flex items-center justify-center text-[10px] font-bold">
                                            {idx + 1}
                                        </span>
                                        <div>
                                            <p className="font-bold text-gray-700">{q.customer_name}</p>
                                            {q.estimated_wait_minutes > 0 && (
                                                <p className="text-[10px] text-gray-500">
                                                    ~{q.estimated_wait_minutes} min wait
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    {isAdmin && (
                                        <button 
                                            onClick={() => handleAdminCancel(q.uuid)} 
                                            className="text-red-400 p-2 hover:text-red-600 transition-colors"
                                            title="Cancel booking"
                                        >
                                            <Trash2 size={16}/>
                                        </button>
                                    )}
                                </div>
                            ))
                        ) : (
                            <p className="text-[10px] text-gray-400 italic ml-2">{tp('text_no_waiting_queue')}</p>
                        )}
                    </div>
                </section>

                </div>
                <div className="space-y-4 lg:sticky lg:top-20">
                {/* Section 3: Choose Package */}
                <section className="rounded-xl bg-white border border-black/5 p-4 shadow-sm space-y-4">
                    <h2 className="text-lg font-black text-[#E89315] capitalize() tracking-tighter">
                        {tp('section_choose_package')}
                    </h2>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {packages.map(({ duration_minutes: m, price }) => (
                            <button
                                key={m}
                                type="button"
                                onClick={() => setDuration(m)}
                                aria-pressed={duration === m}
                                className={`py-3 rounded-2xl border-2 font-black text-sm transition-all ${
                                    duration === m
                                        ? 'bg-[#E89315] border-[#E89315] text-white shadow-lg'
                                        : 'bg-gray-50 border-gray-100 text-gray-500 hover:border-gray-300'
                                }`}
                            >
                                {m} min
                                {price !== null && (
                                    <span className={`block text-[11px] font-bold ${duration === m ? 'text-white/80' : 'text-gray-400'}`}>
                                        {Number(price).toFixed(0)} ETB
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>
                    <p className="text-[10px] text-gray-500">{tp('label_custom_minutes')}</p>
                </section>

                {/* Section 4: Customer Details */}
                <section className="rounded-xl bg-white border border-black/5 p-4 shadow-sm space-y-3">
                    <h2 className="text-lg font-black text-[#E89315] capitalize() tracking-tighter">
                        {tp('section_your_details')}
                    </h2>
                    <div className="relative">
                        <UserRound className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                        <input 
                            className="w-full p-5 pl-12 bg-gray-50 border-2 border-gray-100 rounded-2xl font-bold outline-none focus:border-[#E89315] transition-all" 
                            placeholder={tp('placeholder_customer_name')} 
                            value={customerName} 
                            onChange={(e) => setCustomerName(e.target.value)}
                            disabled={isSubmitting}
                        />
                    </div>
                    <p className="text-[10px] text-gray-500">{tp('text_name_required_reason')}</p>
                    <button
                        type="button"
                        onClick={handlePlaceOrder}
                        disabled={!canPlaceOrder}
                        className="w-full bg-[#E89315] text-white py-4 rounded-2xl font-black text-sm shadow-[0_12px_30px_rgba(232,147,21,0.35)] active:scale-[0.98] transition-all disabled:opacity-40 disabled:shadow-none flex items-center justify-center gap-3"
                    >
                        <PlayCircle size={22} />
                        {getButtonText()}
                        {selectedPackage?.price != null && canPlaceOrder ? ` · ${Number(selectedPackage.price).toFixed(0)} ETB` : ''}
                    </button>
                </section>

                </div>
                </div>
            </div>

            <ConfirmModal
                isOpen={Boolean(pendingCancel)}
                title={t('admin.carambole.cancel_title', { defaultValue: 'Cancel this booking?' })}
                message="The next customer in line moves up automatically."
                confirmText="Cancel booking"
                cancelText="Keep it"
                onConfirm={confirmCancel}
                onCancel={() => setPendingCancel(null)}
            />
        </div>
    );
};

export default Playground;