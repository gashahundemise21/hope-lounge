import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Check, ChefHat, ClipboardList, Loader2, Utensils, XCircle } from 'lucide-react';
import api from '../api';

const POLL_MS = 8000;
const STEPS = [
    { status: 'pending', label: 'Received', hint: 'The café has your order.', icon: ClipboardList },
    { status: 'confirmed', label: 'Preparing', hint: 'The kitchen is on it.', icon: ChefHat },
    { status: 'ready', label: 'Ready', hint: 'Your order is on its way to your table.', icon: Utensils },
    { status: 'completed', label: 'Served', hint: 'Enjoy! Thank you for visiting.', icon: Check },
];

const formatPayment = (method) =>
    ({ pay_at_counter: 'Pay at counter', telebirr: 'Telebirr', cbe_birr: 'CBE Birr', awash_bank: 'Awash Bank', boa: 'Bank of Abyssinia' }[method] || method);

const OrderStatus = () => {
    const { uuid } = useParams();
    const [searchParams] = useSearchParams();
    const reference = searchParams.get('reference'); // set when returning from Chapa checkout
    const { t } = useTranslation();
    const [order, setOrder] = useState(null);
    const [orderUuid, setOrderUuid] = useState(uuid || null);
    const [loading, setLoading] = useState(true);

    // Coming back from online payment: confirm it with the server first.
    useEffect(() => {
        if (uuid || !reference) {
            if (!uuid) setLoading(false);
            return;
        }
        api.get('orders/standard-orders/verify/', { params: { reference } })
            .then((res) => setOrderUuid(res.data.uuid || null))
            .catch(() => setLoading(false));
    }, [uuid, reference]);

    useEffect(() => {
        if (!orderUuid) return undefined;
        let cancelled = false;
        const fetchOrder = async () => {
            try {
                const res = await api.get(`orders/standard-orders/${orderUuid}/`);
                if (!cancelled) setOrder(res.data);
            } catch (error) {
                console.error('Error fetching order status:', error);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        fetchOrder();
        const interval = setInterval(fetchOrder, POLL_MS);
        return () => {
            cancelled = true;
            clearInterval(interval);
        };
    }, [orderUuid]);

    if (loading) {
        return (
            <div className="flex justify-center items-center min-h-screen">
                <Loader2 className="animate-spin text-brand" size={40} />
            </div>
        );
    }

    if (!order) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen gap-6 px-6 text-center">
                <XCircle className="text-red-500" size={56} />
                <h2 className="text-2xl">{t('order.not_found', { defaultValue: 'Order not found' })}</h2>
                <Link to="/" className="text-brand font-bold hover:underline">
                    {t('cart.back_to_menu', { defaultValue: 'Back to menu' })}
                </Link>
            </div>
        );
    }

    const cancelled = order.status === 'cancelled';
    const currentIndex = Math.max(0, STEPS.findIndex((step) => step.status === order.status));
    const current = STEPS[currentIndex];

    return (
        <div className="min-h-screen pt-24 pb-24 px-4">
            <div className="max-w-xl mx-auto">
                <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-gray-500 hover:text-brand mb-6">
                    <ArrowLeft size={16} /> {t('cart.back_to_menu', { defaultValue: 'Back to menu' })}
                </Link>

                <section className="rounded-2xl bg-white border border-black/5 shadow-sm p-6 sm:p-8">
                    <p className="text-xs font-bold uppercase tracking-widest text-gray-400">
                        Order #{String(order.id).padStart(4, '0')} · Table {order.table_number}
                    </p>
                    <h1 className="mt-2 text-3xl">
                        {cancelled ? 'Order cancelled' : current.label}
                    </h1>
                    <p className="mt-1 text-gray-500">
                        {cancelled ? 'Please speak to a member of staff.' : current.hint}
                    </p>

                    {!cancelled && (
                        <ol className="mt-8 grid grid-cols-4 gap-2" aria-label="Order progress">
                            {STEPS.map((step, index) => {
                                const done = index <= currentIndex;
                                const Icon = step.icon;
                                return (
                                    <li key={step.status} className="flex flex-col items-center gap-2 text-center">
                                        <span className={`flex h-11 w-11 items-center justify-center rounded-full border-2 transition-colors ${done ? 'bg-brand border-brand text-white' : 'border-gray-200 text-gray-300'}`}>
                                            <Icon size={20} />
                                        </span>
                                        <span className={`text-xs font-bold ${done ? 'text-gray-900' : 'text-gray-400'}`}>{step.label}</span>
                                    </li>
                                );
                            })}
                        </ol>
                    )}

                    <div className="mt-8 border-t border-gray-100 pt-6 space-y-3">
                        {order.items?.map((line) => (
                            <div key={line.id} className="flex justify-between text-sm">
                                <span className="text-gray-700">{line.quantity} × {line.item_name}</span>
                                <span className="font-semibold">{(Number(line.price) * line.quantity).toFixed(2)} ETB</span>
                            </div>
                        ))}
                        <div className="flex justify-between border-t border-gray-100 pt-3 font-black">
                            <span>Total</span>
                            <span className="text-brand">{Number(order.total_price).toFixed(2)} ETB</span>
                        </div>
                        <p className="text-xs text-gray-400">
                            Payment: {formatPayment(order.payment_method)}
                            {order.payment_status === 'success' ? ' · Paid' : ''}
                        </p>
                    </div>
                </section>
                <p className="mt-4 text-center text-xs text-gray-400">This page updates automatically.</p>
            </div>
        </div>
    );
};

export default OrderStatus;
