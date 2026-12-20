import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Clock, Coffee, Languages, QrCode, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../api';
import { useCart } from '../context/CartContext';
import { useNotification } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';
import { getCategoryVisual } from '../menuVisuals';

const Home = () => {
    const { t, i18n } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();
    const [categories, setCategories] = useState([]);
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedCategory, setSelectedCategory] = useState(null);
    const [selectedItem, setSelectedItem] = useState(null);
    const { addToCart } = useCart();
    const { showNotification } = useNotification();
    const { demoMode } = useAuth();

    const cafeParam = searchParams.get('cafe');

    // Initial Load
    useEffect(() => {
        const fetchData = async () => {
            try {
                const requestConfig = cafeParam ? { params: { cafe: cafeParam } } : undefined;
                const [catsRes, itemsRes] = await Promise.all([
                    api.get('menu/categories/', requestConfig),
                    api.get('menu/items/', requestConfig)
                ]);
                setCategories(catsRes.data);
                setItems(itemsRes.data);

                // Set initial category from URL or default to first
                const catId = searchParams.get('category');
                if (catId) {
                    setSelectedCategory(parseInt(catId));
                } else if (catsRes.data.length > 0) {
                    setSelectedCategory(catsRes.data[0].id);
                }
            } catch (error) {
                console.error('Failed to fetch menu data:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [cafeParam]);

    // Handle Category Selection
    const handleCategorySelect = (catId) => {
        setSelectedCategory(catId);
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set('category', catId);
        setSearchParams(nextParams);
    };

    const activeCategory = categories.find(c => c.id === selectedCategory);
    const filteredItems = items.filter(item => item.category === selectedCategory && item.is_available);

    const getLocalizedValue = (obj, field) => {
        if (!obj) return '';
        const lang = i18n.language;
        if (lang === 'am') return obj[`${field}_am`] || obj[field];
        if (lang === 'om') return obj[`${field}_om`] || obj[field];
        return obj[field];
    };

    const handleAddToCart = (item) => {
        // Remember the category so the cart can show matching artwork.
        const category = categories.find((c) => c.id === item.category);
        addToCart({ ...item, category_name: category?.name });
        showNotification(`${getLocalizedValue(item, 'name')} added to cart`, 'success');
    };

    const scrollToMenu = () => document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });

    if (loading) return <div className="min-h-screen flex items-center justify-center text-[#E89315] font-bold">{t('home.loading', { defaultValue: 'Loading menu…' })}</div>;

    return (
        <div className="min-h-screen bg-[#FAFAFA] pt-16 pb-10">

            {/* Hero */}
            <section className="relative overflow-hidden bg-[#1C1410] text-white">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(232,147,21,0.35),transparent_55%)]" />
                <div className="relative mx-auto max-w-6xl px-5 py-10 sm:py-14 lg:py-16 grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-center">
                    <div>
                        {demoMode && (
                            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-amber-200">
                                Portfolio demo · orders go to the demo dashboard, not the café
                            </p>
                        )}
                        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight !text-white">
                            {t('home.hero_title', { defaultValue: 'Coffee, food & carambole.' })}
                        </h1>
                        <p className="mt-4 max-w-xl text-base sm:text-lg text-white/70">
                            {t('home.hero_subtitle', { defaultValue: 'Scan, choose and order from your table at Hope Lounge. No app, no waiting for the bill.' })}
                        </p>
                        <div className="mt-7 flex flex-wrap gap-3">
                            <button type="button" onClick={scrollToMenu} className="rounded-full bg-[#E89315] px-6 py-3 text-sm font-black text-white shadow-lg shadow-[#E89315]/30 hover:bg-[#d68000] transition-colors">
                                {t('home.cta_menu', { defaultValue: 'Browse the menu' })}
                            </button>
                            <Link to="/playground" className="rounded-full border border-white/25 px-6 py-3 text-sm font-black text-white hover:bg-white/10 transition-colors">
                                {t('home.cta_carambole', { defaultValue: 'Book a carambole table' })}
                            </Link>
                            {demoMode && (
                                <Link to="/login" className="rounded-full px-4 py-3 text-sm font-bold text-amber-200 hover:text-white transition-colors">
                                    Manager dashboard →
                                </Link>
                            )}
                        </div>
                    </div>
                    <ul className="grid grid-cols-3 gap-3 text-center lg:grid-cols-1 lg:text-left">
                        {[
                            { icon: Clock, title: t('home.fact_hours', { defaultValue: 'Open daily' }), text: '08:00 – 21:00' },
                            { icon: QrCode, title: t('home.fact_qr', { defaultValue: 'Order at your table' }), text: t('home.fact_qr_text', { defaultValue: 'Scan the table QR' }) },
                            { icon: Languages, title: t('home.fact_lang', { defaultValue: '3 languages' }), text: 'English · Oromoo · አማርኛ' },
                        ].map(({ icon: Icon, title, text }) => (
                            <li key={title} className="rounded-2xl bg-white/5 border border-white/10 p-3 lg:p-4 lg:flex lg:items-center lg:gap-4">
                                <Icon className="mx-auto lg:mx-0 text-[#E89315]" size={22} />
                                <div>
                                    <p className="mt-2 lg:mt-0 text-xs sm:text-sm font-black">{title}</p>
                                    <p className="text-[11px] sm:text-xs text-white/60">{text}</p>
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            {/* Sticky Header Wrapper */}
            <div id="menu" className="sticky top-16 z-40 bg-[#FAFAFA]/95 backdrop-blur shadow-sm scroll-mt-16">
                <div className="mx-auto max-w-6xl px-4 pt-3 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                    {/* Category Carousel */}
                    <div className="flex gap-3 overflow-x-auto pb-3 hide-scrollbar snap-x">
                        {categories.map((cat) => {
                            const { Icon, tint } = getCategoryVisual(cat.name);
                            const active = selectedCategory === cat.id;
                            return (
                                <button
                                    key={cat.id}
                                    onClick={() => handleCategorySelect(cat.id)}
                                    aria-pressed={active}
                                    className={`flex-shrink-0 w-28 h-32 rounded-xl flex flex-col items-center justify-start p-2 gap-2 snap-start border-2 transition-colors ${active
                                        ? 'bg-white border-[#E89315] shadow-[0_8px_25px_-5px_rgba(232,147,21,0.18)]'
                                        : 'bg-white border-transparent shadow-sm hover:border-[#E89315]/25'
                                        }`}
                                >
                                    <div className="w-full h-20 rounded-lg overflow-hidden flex-shrink-0">
                                        {cat.image ? (
                                            <img src={cat.image} alt={cat.name} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className={`flex items-center justify-center h-full w-full bg-gradient-to-br ${tint}`}>
                                                <Icon size={26} />
                                            </div>
                                        )}
                                    </div>
                                    <span className={`w-full px-1 text-[10px] font-black uppercase tracking-wider text-center leading-tight line-clamp-2 ${active ? 'text-[#E89315]' : 'text-gray-500'}`}>
                                        {getLocalizedValue(cat, 'name')}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Language Selection */}
                    <div className="mb-3 inline-flex self-start lg:self-auto rounded-full bg-white p-1 shadow-sm border border-gray-100" role="group" aria-label="Language">
                        {[
                            { code: 'en', label: 'English' },
                            { code: 'om', label: 'Afaan Oromoo' },
                            { code: 'am', label: 'አማርኛ' }
                        ].map((lang) => (
                            <button
                                key={lang.code}
                                onClick={() => i18n.changeLanguage(lang.code)}
                                aria-pressed={i18n.language === lang.code}
                                className={`rounded-full px-4 py-1.5 text-xs font-black transition-colors ${i18n.language === lang.code
                                    ? 'bg-[#E89315] text-white'
                                    : 'text-gray-500 hover:text-[#E89315]'
                                    }`}
                            >
                                {lang.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Items */}
            <div className="mx-auto max-w-6xl px-4 pb-20 mt-6">
                {activeCategory && (
                    <div className="mb-5">
                        <h2 className="text-2xl">{getLocalizedValue(activeCategory, 'name')}</h2>
                        {getLocalizedValue(activeCategory, 'description') && (
                            <p className="mt-1 text-sm text-gray-500">{getLocalizedValue(activeCategory, 'description')}</p>
                        )}
                    </div>
                )}
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredItems.map((item) => {
                    const { Icon, tint } = getCategoryVisual(activeCategory?.name);
                    return (
                    <motion.div
                        layoutId={`item-${item.id}`}
                        key={item.id}
                        className="bg-white rounded-xl p-3 sm:p-4 flex flex-row gap-3 shadow-[0_8px_30px_rgb(0,0,0,0.03)] border border-gray-100 hover:shadow-[0_12px_40px_rgb(0,0,0,0.07)] transition-shadow duration-300"
                    >
                        {/* Item Image */}
                        <button type="button" onClick={() => setSelectedItem(item)} className="w-24 h-24 sm:w-28 sm:h-28 rounded-lg overflow-hidden flex-shrink-0" aria-label={`View ${item.name}`}>
                            {item.image ? (
                                <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                            ) : (
                                <div className={`flex items-center justify-center h-full w-full bg-gradient-to-br ${tint}`}>
                                    <Icon size={28} />
                                </div>
                            )}
                        </button>

                        {/* Item Info */}
                        <div className="flex-1 flex flex-col justify-between min-w-0">
                            <div className="space-y-1">
                                <div className="flex justify-between items-start gap-2">
                                    <h3 className="!text-gray-900 font-black text-sm sm:text-base leading-tight !tracking-normal">
                                        {getLocalizedValue(item, 'name')}
                                    </h3>
                                    <span className="font-black text-[#E89315] text-sm whitespace-nowrap">
                                        {Number(item.price).toFixed(0)} ETB
                                    </span>
                                </div>
                                <p className="text-gray-500 text-xs sm:text-sm line-clamp-2">
                                    {getLocalizedValue(item, 'description') || t('home.no_desc', { defaultValue: 'No description available.' })}
                                </p>
                            </div>

                            {/* Action Buttons */}
                            <div className="flex gap-2 mt-3 w-full">
                                <button
                                    type="button"
                                    onClick={() => handleAddToCart(item)}
                                    className="flex-1 rounded-full bg-[#E89315] py-1.5 text-xs sm:text-sm font-black text-white hover:bg-[#d68000] transition-colors text-center"
                                >
                                    {t('home.add_to_cart', { defaultValue: 'Add to cart' })}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedItem(item)}
                                    className="rounded-full border border-[#E89315]/40 px-4 py-1.5 text-xs sm:text-sm font-black text-[#E89315] hover:bg-[#fff7eb] transition-colors text-center"
                                >
                                    {t('home.view', { defaultValue: 'View' })}
                                </button>
                            </div>
                        </div>
                    </motion.div>
                    );
                })}
                </div>

                {filteredItems.length === 0 && (
                    <div className="text-center py-12 text-gray-400 text-sm font-medium">
                        {t('home.no_items', { defaultValue: 'No items in this category yet.' })}
                    </div>
                )}
            </div>

            {/* Scrollable Item Detail Modal */}
            <AnimatePresence>
    {selectedItem && (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedItem(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm"
        >
            <motion.div
                layoutId={`item-${selectedItem.id}`}
                className="bg-white rounded-xl overflow-hidden w-full max-w-lg md:max-w-xl max-h-[85vh] flex flex-col shadow-2xl relative"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Close Button - Preserved Style */}
                <button
                    onClick={() => setSelectedItem(null)}
                    className="absolute top-4 right-4 z-10 p-2 bg-black/20 hover:bg-black/30 text-white rounded-full backdrop-blur-md transition-colors"
                >
                    <X size={20} />
                </button>

                {/* Image Header - Slightly elongated but reduced from previous suggestion */}
                <div className="flex-shrink-0 h-64 sm:h-80 md:h-96 bg-gray-100 relative">
                    {selectedItem.image ? (
                        <img
                            src={selectedItem.image}
                            alt={selectedItem.name}
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gray-50">
                            <Coffee className="text-gray-300" size={48} />
                        </div>
                    )}
                    <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-black/50 to-transparent" />
                </div>

                {/* Content - Minimized padding and height */}
                <div className="flex flex-col p-4 sm:p-5 -mt-6 relative bg-white rounded-t-xl">
                    
                    {/* Header Info - Preserved Style */}
                    <div className="flex-shrink-0 flex flex-row justify-between items-start mb-2 gap-3">
                        <h3 className="text-base sm:text-lg font-black text-[#111827] leading-tight capitalize">
                            {getLocalizedValue(selectedItem, 'name')}
                        </h3>
                        <span className="text-sm sm:text-base font-black text-[#E89315] whitespace-nowrap">
                            {Number(selectedItem.price).toFixed(2)} <span className="text-xs font-normal text-gray-500">ETB</span>
                        </span>
                    </div>

                    {/* Description Area - Minimized Height */}
                    <div className="overflow-y-auto max-h-32 pr-2 mb-4">
                        <p className="text-gray-600 leading-relaxed text-sm">
                            {getLocalizedValue(selectedItem, 'description') || (
                                <span className="italic text-gray-400">No description available.</span>
                            )}
                        </p>
                    </div>

                    {/* Buttons - Preserved Original Rounded-Full Style */}
                    <div className="flex-shrink-0 pt-3 border-t border-gray-50 flex gap-3">
                        <button
                            type="button"
                            onClick={() => handleAddToCart(selectedItem)}
                            className="flex-1 rounded-full border border-[#E89315]/40 py-2.5 text-sm font-black text-[#E89315] hover:bg-[#fff7eb] transition-colors text-center"
                        >
                            Add to Cart
                        </button>
                        <button
                            type="button"
                            onClick={() => setSelectedItem(null)}
                            className="flex-1 rounded-full bg-[#E89315] py-2.5 text-sm font-black text-white hover:bg-[#d68000] transition-colors text-center"
                        >
                            Back
                        </button>
                    </div>
                </div>
            </motion.div>
        </motion.div>
    )}
</AnimatePresence>
        </div >
    );
};

export default Home;