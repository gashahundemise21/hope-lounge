import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { Menu, ChevronDown, Globe, ShoppingBag, ShoppingCart } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const Navbar = ({ onMenuClick, cartItemCount = 0 }) => {
    const { t, i18n } = useTranslation();
    const [langOpen, setLangOpen] = useState(false);

    const languages = [
        { code: 'en', label: 'English', native: 'En' },
        { code: 'om', label: 'Afaan Oromoo', native: 'Om' },
        { code: 'am', label: 'አማርኛ', native: 'አማ' },
    ];

    const location = useLocation();
    const isHomePage = location.pathname === '/';
    const cafeParam = new URLSearchParams(location.search).get('cafe');
    const homeLink = cafeParam ? `/?cafe=${encodeURIComponent(cafeParam)}` : '/';
    const cartLink = cafeParam ? `/cart?cafe=${encodeURIComponent(cafeParam)}` : '/cart';

    return (
        <nav className="fixed top-0 left-0 right-0 z-[100] bg-[#E89315] shadow-sm h-16">
            <div className="w-full h-full px-4 flex justify-between items-center relative gap-2">

                {/* Left: Hamburger */}
                <button
                    onClick={onMenuClick}
                    className="p-1"
                >
                    <Menu className="text-white" size={28} strokeWidth={2.5} />
                </button>

                {/* Center: Brand */}
                <div className="absolute left-1/2 -translate-x-1/2">
                    <Link to={homeLink} className="text-white font-bold text-lg tracking-wide uppercase">
                        {t('nav.brand_full')}
                    </Link>
                </div>

                {/* Right: Cart + Language */}
                <div className="flex items-center gap-2">
                    <Link
                        to={cartLink}
                        className="group relative inline-flex items-center justify-center w-12 h-12 rounded-full bg-white/95 backdrop-blur-md text-[#E89315] shadow-[0_8px_20px_rgba(0,0,0,0.08)] border border-[#E89315]/10 hover:shadow-[0_12px_25px_rgba(232,147,21,0.15)] hover:scale-110 active:scale-95 transition-all duration-300 ease-out"
                        aria-label="Open cart"
                    >
                        {/* Animated Icon */}
                        <ShoppingCart 
                            size={20} 
                            strokeWidth={2.5} 
                            className="group-hover:-translate-y-0.5 group-hover:rotate-[-5deg] transition-transform duration-300" 
                        />

                        {/* Elegant Floating Badge */}
                        {cartItemCount > 0 && (
                            <span className="absolute -top-1 -right-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-[#E89315] px-1.5 text-[10px] font-black text-white ring-2 ring-white shadow-md animate-in zoom-in duration-300">
                                {cartItemCount > 99 ? '99+' : cartItemCount}
                            </span>
                        )}
                        
                        {/* Subtle Glow Effect on Hover */}
                        <span className="absolute inset-0 rounded-full bg-[#E89315]/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    </Link>

                    {!isHomePage && (
                        <div className="relative">
                            {/* <button
                                onClick={() => setLangOpen(!langOpen)}
                                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white text-gray-900 border border-transparent hover:bg-white/90 transition-all shadow-sm"
                            >
                                <Globe size={16} className="text-[#E89315]" />
                                <span className="text-[10px] font-black">{currentLanguage.native}</span>
                                <ChevronDown size={14} className={`text-gray-400 transition-transform ${langOpen ? 'rotate-180' : ''}`} />
                            </button> */}

                            <AnimatePresence>
                                {langOpen && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                        className="absolute right-0 mt-2 w-32 bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden z-[110]"
                                    >
                                        {languages.map((lang) => (
                                            <button
                                                key={lang.code}
                                                onClick={() => {
                                                    i18n.changeLanguage(lang.code);
                                                    setLangOpen(false);
                                                }}
                                                className={`w-full flex items-center justify-between p-3 text-left transition-colors hover:bg-gray-50 ${i18n.language === lang.code ? 'bg-[#E89315]/5 text-[#E89315]' : 'text-gray-600'}`}
                                            >
                                                <span className="text-[10px] font-black">{lang.label}</span>
                                                {i18n.language === lang.code && <div className="w-1 h-1 rounded-full bg-[#E89315]" />}
                                            </button>
                                        ))}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    )}
                </div>

            </div>
        </nav>
    );
};

export default Navbar;
