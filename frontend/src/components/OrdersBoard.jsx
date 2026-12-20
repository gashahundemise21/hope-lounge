import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDistanceToNowStrict } from 'date-fns';
import { ChefHat, CheckCheck, Clock, RefreshCw, Utensils, X } from 'lucide-react';
import api from '../api';
import { useNotification } from '../context/NotificationContext';

const POLL_MS = 10000;

const COLUMNS = [
    { status: 'pending', title: 'New', icon: Clock, accent: 'bg-amber-500', next: { status: 'confirmed', label: 'Accept' } },
    { status: 'confirmed', title: 'Preparing', icon: ChefHat, accent: 'bg-sky-500', next: { status: 'ready', label: 'Mark ready' } },
    { status: 'ready', title: 'Ready to serve', icon: Utensils, accent: 'bg-emerald-500', next: { status: 'completed', label: 'Served' } },
];

const isToday = (iso) => new Date(iso).toDateString() === new Date().toDateString();

const OrderCard = ({ order, next, onMove, busy }) => (
    <article className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
        <header className="flex items-start justify-between gap-2">
            <div>
                <p className="text-sm font-black text-gray-900">Table {order.table_number || '—'}</p>
                <p className="text-[11px] text-gray-400">
                    #{String(order.id).padStart(4, '0')} · {formatDistanceToNowStrict(new Date(order.created_at), { addSuffix: true })}
                </p>
            </div>
            <span className="text-sm font-black text-[#E89315] whitespace-nowrap">{Number(order.total_price).toFixed(0)} ETB</span>
        </header>
        <ul className="mt-3 space-y-1 text-sm text-gray-700">
            {order.items.map((line) => (
                <li key={line.id}><span className="font-bold">{line.quantity}×</span> {line.item_name}</li>
            ))}
        </ul>
        <p className="mt-2 text-[11px] font-semibold text-gray-400">
            {order.payment_method === 'pay_at_counter' ? 'Pay at counter' : order.payment_method.replace(/_/g, ' ')}
            {order.payment_status === 'success' ? ' · paid' : ''}
        </p>
        <div className="mt-3 flex gap-2">
            <button
                type="button"
                disabled={busy}
                onClick={() => onMove(order, next.status)}
                className="flex-1 rounded-lg bg-gray-900 py-2 text-xs font-bold text-white hover:bg-black disabled:opacity-50"
            >
                {next.label}
            </button>
            {order.status === 'pending' && (
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => onMove(order, 'cancelled')}
                    className="rounded-lg border border-gray-200 px-3 text-gray-400 hover:border-red-200 hover:text-red-500 disabled:opacity-50"
                    aria-label="Cancel order"
                    title="Cancel order"
                >
                    <X size={16} />
                </button>
            )}
        </div>
    </article>
);

const OrdersBoard = () => {
    const { showNotification } = useNotification();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState(null);

    const load = useCallback(async () => {
        try {
            const res = await api.get('orders/standard-orders/');
            setOrders(res.data);
        } catch (error) {
            console.error('Failed to load orders', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
        const interval = setInterval(load, POLL_MS);
        return () => clearInterval(interval);
    }, [load]);

    const move = async (order, status) => {
        setBusyId(order.uuid);
        try {
            const res = await api.post(`orders/standard-orders/${order.uuid}/set-status/`, { status });
            setOrders((current) => current.map((o) => (o.uuid === order.uuid ? res.data : o)));
        } catch (error) {
            showNotification(error.response?.data?.detail || error.response?.data?.error || 'Could not update the order.', 'error');
        } finally {
            setBusyId(null);
        }
    };

    const servedToday = useMemo(
        () => orders.filter((o) => o.status === 'completed' && isToday(o.created_at)),
        [orders],
    );
    const revenueToday = servedToday.reduce((sum, o) => sum + Number(o.total_price), 0);

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex gap-3">
                    <div className="rounded-xl bg-white border border-gray-100 px-4 py-3 shadow-sm">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Served today</p>
                        <p className="text-xl font-black text-gray-900">{servedToday.length}</p>
                    </div>
                    <div className="rounded-xl bg-white border border-gray-100 px-4 py-3 shadow-sm">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Revenue today</p>
                        <p className="text-xl font-black text-gray-900">{revenueToday.toFixed(0)} ETB</p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={load}
                    className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-600 hover:text-gray-900"
                >
                    <RefreshCw size={14} /> Refresh
                </button>
            </div>

            {loading ? (
                <p className="py-12 text-center text-sm text-gray-400">Loading orders…</p>
            ) : (
                <div className="grid gap-4 lg:grid-cols-3">
                    {COLUMNS.map(({ status, title, icon: Icon, accent, next }) => {
                        const column = orders.filter((o) => o.status === status);
                        return (
                            <section key={status} className="rounded-2xl bg-gray-50 border border-gray-100 p-3">
                                <h3 className="mb-3 flex items-center gap-2 px-1 text-sm font-black text-gray-900">
                                    <span className={`h-2 w-2 rounded-full ${accent}`} />
                                    <Icon size={16} className="text-gray-400" /> {title}
                                    <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-xs text-gray-500">{column.length}</span>
                                </h3>
                                <div className="space-y-3">
                                    {column.length === 0 ? (
                                        <p className="flex items-center justify-center gap-2 py-8 text-xs text-gray-400">
                                            <CheckCheck size={14} /> Nothing here
                                        </p>
                                    ) : column.map((order) => (
                                        <OrderCard key={order.uuid} order={order} next={next} onMove={move} busy={busyId === order.uuid} />
                                    ))}
                                </div>
                            </section>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default OrdersBoard;
