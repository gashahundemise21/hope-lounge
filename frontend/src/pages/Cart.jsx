import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Banknote, Loader2, Minus, Plus, ShoppingBag, Trash2, Wallet } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useNotification } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import { getCategoryVisual } from '../menuVisuals';

const MAX_ITEMS = 20;
const PAYMENT_METHODS = [
    { id: 'pay_at_counter', label: 'Pay at counter', hint: 'Cash or card when you leave', icon: Banknote },
    { id: 'telebirr', label: 'Telebirr', hint: 'Pay now on your phone', icon: Wallet },
    { id: 'cbe_birr', label: 'CBE Birr', hint: 'Pay now on your phone', icon: Wallet },
];

const formatEtb = (value) => `${Number(value).toFixed(0)} ETB`;

const Cart = () => {
    const { t, i18n } = useTranslation();
    const { demoMode } = useAuth();
    const navigate = useNavigate();
    const { cart, removeFromCart, updateQuantity, clearCart, cartTotal, cartItemCount } = useCart();
    const { showNotification } = useNotification();
    const [tableNumber, setTableNumber] = useState(sessionStorage.getItem('scanned_table') || '');
    const [paymentMethod, setPaymentMethod] = useState('pay_at_counter');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const localized = (obj, field) => {
        if (i18n.language === 'am') return obj[`${field}_am`] || obj[field];
        if (i18n.language === 'om') return obj[`${field}_om`] || obj[field];
        return obj[field];
    };

    const handleSubmitOrder = async (event) => {
        event.preventDefault();
        if (!tableNumber.trim()) {
            showNotification(t('cart.table_required', { defaultValue: 'Please enter your table number.' }), 'error');
            return;
        }
        if (cartItemCount > MAX_ITEMS) {
            showNotification(`Maximum of ${MAX_ITEMS} items per order.`, 'error');
            return;
        }

        setIsSubmitting(true);
        try {
            const response = await api.post('orders/standard-orders/', {
                items: cart.map((item) => ({ id: item.id, quantity: item.quantity })),
                table_number: tableNumber.trim(),
                payment_method: paymentMethod,
            });
            clearCart();
            if (response.data.checkout_url) {
                // Online payment: hand over to Chapa's hosted checkout.
                window.location.assign(response.data.checkout_url);
                return;
            }
            navigate(`/order-status/${response.data.uuid}`);
        } catch (error) {
            console.error('Error creating order:', error);
            showNotification(
                error.response?.data?.error || t('cart.order_error', { defaultValue: 'We could not place your order. Please try again.' }),
                'error',
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    if (cart.length === 0) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center gap-6 px-6 pt-16 text-center">
                <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-white shadow-sm border border-gray-100">
                    <ShoppingBag size={40} className="text-gray-300" />
                </div>
                <div>
                    <h1 className="text-3xl">{t('cart.empty_title', { defaultValue: 'Your cart is empty' })}</h1>
                    <p className="mt-2 text-gray-500">{t('cart.empty_desc', { defaultValue: "You haven't added anything yet." })}</p>
                </div>
                <Link to="/" className="rounded-full bg-[#E89315] px-6 py-3 text-sm font-black text-white hover:bg-[#d68000]">
                    {t('cart.browse_menu', { defaultValue: 'Browse the menu' })}
                </Link>
            </div>
        );
    }

    return (
        <div className="min-h-screen pt-24 pb-24 px-4">
            <div className="mx-auto max-w-5xl">
                <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-gray-500 hover:text-[#E89315]">
                    <ArrowLeft size={16} /> {t('cart.back_to_menu', { defaultValue: 'Back to menu' })}
                </Link>
                <h1 className="mt-3 text-3xl sm:text-4xl">{t('cart.your_order', { defaultValue: 'Your order' })}</h1>

                <form onSubmit={handleSubmitOrder} className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-start">
                    {/* Items */}
                    <section className="rounded-2xl bg-white border border-gray-100 shadow-sm divide-y divide-gray-100">
                        {cart.map((item) => {
                            const { Icon, tint } = getCategoryVisual(item.category_name || item.name);
                            return (
                                <div key={item.id} className="flex items-center gap-4 p-4">
                                    <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl">
                                        {item.image ? (
                                            <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                                        ) : (
                                            <div className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${tint}`}>
                                                <Icon size={22} />
                                            </div>
                                        )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="font-black text-gray-900 truncate">{localized(item, 'name')}</p>
                                        <p className="text-sm text-gray-500">{formatEtb(item.price)} each</p>
                                    </div>
                                    <div className="flex items-center rounded-full border border-gray-200">
                                        <button type="button" onClick={() => updateQuantity(item.id, item.quantity - 1)} className="p-2 text-gray-500 hover:text-[#E89315]" aria-label={`One less ${item.name}`}>
                                            <Minus size={14} />
                                        </button>
                                        <span className="w-6 text-center text-sm font-black" aria-live="polite">{item.quantity}</span>
                                        <button type="button" onClick={() => updateQuantity(item.id, item.quantity + 1)} className="p-2 text-gray-500 hover:text-[#E89315]" aria-label={`One more ${item.name}`}>
                                            <Plus size={14} />
                                        </button>
                                    </div>
                                    <p className="hidden sm:block w-20 text-right font-black">{formatEtb(item.price * item.quantity)}</p>
                                    <button type="button" onClick={() => removeFromCart(item.id)} className="p-2 text-gray-300 hover:text-red-500" aria-label={`Remove ${item.name}`}>
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            );
                        })}
                    </section>

                    {/* Checkout */}
                    <section className="rounded-2xl bg-white border border-gray-100 shadow-sm p-5 space-y-5 lg:sticky lg:top-24">
                        <label className="block">
                            <span className="text-xs font-bold uppercase tracking-widest text-gray-400">
                                {t('cart.table_label', { defaultValue: 'Table number' })}
                            </span>
                            <input
                                value={tableNumber}
                                onChange={(e) => setTableNumber(e.target.value)}
                                inputMode="numeric"
                                maxLength={10}
                                placeholder="e.g. 7"
                                className="mt-2 w-full rounded-xl border-2 border-gray-100 bg-gray-50 px-4 py-3 text-lg font-black outline-none focus:border-[#E89315] focus:bg-white"
                            />
                        </label>

                        <fieldset>
                            <legend className="text-xs font-bold uppercase tracking-widest text-gray-400">
                                {t('cart.payment_label', { defaultValue: 'Payment' })}
                            </legend>
                            <div className="mt-2 space-y-2">
                                {PAYMENT_METHODS.map(({ id, label, hint, icon: Icon }) => (
                                    <label key={id} className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 transition-colors ${paymentMethod === id ? 'border-[#E89315] bg-[#FFF8EC]' : 'border-gray-100 hover:border-gray-200'}`}>
                                        <input type="radio" name="payment" value={id} checked={paymentMethod === id} onChange={() => setPaymentMethod(id)} className="sr-only" />
                                        <Icon size={18} className={paymentMethod === id ? 'text-[#E89315]' : 'text-gray-400'} />
                                        <span className="flex-1">
                                            <span className="block text-sm font-black text-gray-900">{label}</span>
                                            <span className="block text-xs text-gray-500">{hint}</span>
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </fieldset>

                        <div className="flex items-baseline justify-between border-t border-gray-100 pt-4">
                            <span className="text-sm font-bold text-gray-500">Total · {cartItemCount} item{cartItemCount === 1 ? '' : 's'}</span>
                            <span className="text-2xl font-black text-gray-900">{formatEtb(cartTotal)}</span>
                        </div>

                        {demoMode && (
                            <p className="rounded-xl bg-amber-50 border border-amber-100 px-4 py-3 text-xs font-semibold text-amber-800">
                                Demo: your order appears on the demo manager dashboard (Live orders), not in a real café.
                                Online payment is switched off, so phone payments fall back to paying at the counter.
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#E89315] py-4 text-sm font-black text-white shadow-[0_12px_30px_rgba(232,147,21,0.35)] hover:bg-[#d68000] disabled:opacity-60"
                        >
                            {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : null}
                            {isSubmitting ? 'Placing order…' : `Place order · ${formatEtb(cartTotal)}`}
                        </button>
                    </section>
                </form>
            </div>
        </div>
    );
};

export default Cart;
