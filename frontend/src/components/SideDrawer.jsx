import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    Coffee, X, MessageCircle, Phone, MapPin, 
    UtensilsCrossed, Globe, Facebook, Twitter, 
    Linkedin, Youtube, PartyPopper, Music, FileText, ExternalLink, Download
} from 'lucide-react'; 
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import AlertModal from './AlertModal';
import { LICENSE_DOCS } from '../siteConfig';

const SideDrawer = ({ isOpen, onClose }) => {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const [alertConfig, setAlertConfig] = useState({ isOpen: false, type: null });
    const [showLicenseModal, setShowLicenseModal] = useState(false);

    const licenseDocs = LICENSE_DOCS;

    const menuItems = [
        { id: 'menu', label: t('nav.menu'), icon: UtensilsCrossed, path: '/', isAlert: false },
        { id: 'playground', label: t('nav.playground'), icon: PartyPopper, path: '/playground', isAlert: false },
        { id: 'feedback', label: t('nav.feedback'), icon: MessageCircle, path: '/feedback', isAlert: true },
        { id: 'contact', label: t('nav.contact'), icon: Phone, path: '/contact', isAlert: true },
        ...(licenseDocs.length > 0 ? [{ id: 'license', label: t('nav.license'), icon: FileText, isLicense: true }] : []),
    ];

    const socialLinks = [
        { icon: Facebook, href: "#" },
        { icon: Music, href: "#" }, 
        { icon: Globe, href: "#" },
        { icon: Twitter, href: "#" },
        { icon: Linkedin, href: "#" },
        { icon: Youtube, href: "#" },
        { icon: MessageCircle, href: "#" },
    ];

    const languages = [
        { code: 'en', native: 'English' },
        { code: 'om', native: 'Afaan Oromoo' },
        { code: 'am', native: 'አማርኛ' },
    ];

    const handleNavigate = (item) => {
        if (item.isLicense) {
            onClose();
            setShowLicenseModal(true);
            return;
        }
        if (item.isAlert) {
            setAlertConfig({ isOpen: true, type: item.id });
        } else {
            const currentParams = new URLSearchParams(location.search);
            const cafeParam = currentParams.get('cafe');
            const target = cafeParam
                ? `${item.path}?cafe=${encodeURIComponent(cafeParam)}`
                : item.path;
            onClose();
            navigate(target);
        }
    };

    return (
        <>
            <AnimatePresence>
                {isOpen && (
                    <>
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={onClose}
                            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[110]"
                        />

                        <motion.div
                            initial={{ x: '-100%' }}
                            animate={{ x: 0 }}
                            exit={{ x: '-100%' }}
                            transition={{ type: 'tween', duration: 0.3 }}
                            className="fixed left-0 top-0 h-full w-80 bg-white z-[120] shadow-2xl flex flex-col overflow-hidden"
                        >
                            {/* FIXED HEADER: Brand & Description (Doesn't Move) */}
                            <div className="shrink-0 p-6 border-b border-gray-100 flex justify-between items-start bg-white z-10">
                                <div className="flex items-center gap-3">
                                    {/* <div className="w-10 h-10 bg-[#E89315] rounded-xl flex items-center justify-center text-white shadow-lg">
                                        <Coffee size={20} />
                                    </div> */}
                                    <div className="pr-4">
                                        <h2 className="text-lg font-black text-gray-900 uppercase tracking-tight leading-none">
                                            {t('nav.brand_part1')}<span className="text-[#E89315]">{t('nav.brand_part2')}</span>
                                        </h2>
                                        <p className="text-[9px] text-gray-400 font-bold uppercase tracking-widest mt-2 leading-relaxed">
                                            {t('footer.desc')}
                                        </p>
                                    </div>
                                </div>
                                <button onClick={onClose} className="p-2 hover: bg- bg-[#E89315] cursor-pointer rounded-full transition-colors shrink-0">
                                    <X size={20} className="text-white" />
                                </button>
                            </div>

                            {/* SCROLLABLE AREA: Menu, Hours, Languages */}
                            <div className="flex-1 overflow-y-auto overflow-x-hidden">
                                <div className="p-4 space-y-1">
                                    {menuItems.map((item) => (
                                        <button
                                            key={item.id}
                                            onClick={() => handleNavigate(item)}
                                            className="w-full flex items-center justify-between p-4 rounded-xl hover:bg-gray-50 transition-all group"
                                        >
                                            <div className="flex items-center gap-4">
                                                <item.icon size={20} className="text-gray-500 group-hover:text-[#E89315]" />
                                                <span className="text-sm font-bold text-gray-800">{item.label}</span>
                                            </div>
                                            {item.isAlert && <div className="w-1.5 h-1.5 rounded-full bg-[#E89315]/30" />}
                                        </button>
                                    ))}
                                </div>

                                <div className="px-6 py-4 border-t border-gray-100">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">{t('footer.opening_hours')}</p>
                                    <div className="bg-[#E89315]/5 rounded-xl p-4 border border-[#E89315]/10">
                                        <p className="text-sm font-bold text-gray-900">
                                            {t('footer.days')}: {t('footer.time_range')}
                                        </p>
                                        <div className="inline-block bg-[#E89315] text-white px-3 py-1 rounded-full text-[10px] font-black uppercase mt-2">
                                            {t('footer.open_everyday')}
                                        </div>
                                    </div>
                                </div>

                                <div className="px-6 py-4 border-t border-gray-100 space-y-3">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{t('nav.language')}</p>
                                    <div className="grid grid-cols-1 gap-2">
                                        {languages.map((lang) => (
                                            <button
                                                key={lang.code}
                                                onClick={() => i18n.changeLanguage(lang.code)}
                                                className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                                                    i18n.language === lang.code
                                                        ? 'bg-[#E89315]/10 border-[#E89315] text-[#E89315]'
                                                        : 'bg-white border-gray-100 text-gray-600'
                                                }`}
                                            >
                                                <span className="text-xs font-bold">{lang.native}</span>
                                                {i18n.language === lang.code && <div className="w-1.5 h-1.5 rounded-full bg-[#E89315]" />}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* FIXED FOOTER: Socials & Credits (Doesn't Move) */}
                            <div className="shrink-0 mt-auto bg-white border-t border-gray-100">
                                <div className="px-6 py-4">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">{t('footer.follow_us')}</p>
                                    <div className="flex flex-wrap gap-2">
                                        {socialLinks.map((social, idx) => (
                                            <a key={idx} href={social.href} className="w-9 h-9 rounded-lg bg-gray-50 flex items-center justify-center text-gray-500 hover:bg-[#E89315] hover:text-white transition-all">
                                                <social.icon size={16} />
                                            </a>
                                        ))}
                                    </div>
                                </div>
                                <div className="px-6 py-6 border-t border-gray-100 bg-gray-50/50">
                                    <p className="text-[10px] text-gray-400 font-medium">© 2026 {t('nav.brand_full')}.</p>
                                    <p className="text-[10px] text-gray-500 font-medium mt-1">
                                        {t('footer.powered_by')} <span className="font-black text-gray-900">Gashahun & Gosa</span>
                                    </p>
                                </div>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            <AlertModal
                isOpen={alertConfig.isOpen}
                type={alertConfig.type}
                onClose={() => setAlertConfig({ isOpen: false, type: null })}
            />

            <AnimatePresence>
                {showLicenseModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[210] bg-black/65 backdrop-blur-sm p-3 sm:p-6"
                    >
                        <motion.div
                            initial={{ y: 24, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: 20, opacity: 0 }}
                            transition={{ type: 'spring', stiffness: 220, damping: 24 }}
                            className="mx-auto h-full w-full max-w-6xl bg-white rounded-[1.25rem] sm:rounded-[2rem] shadow-2xl border border-white/40 flex flex-col overflow-hidden"
                        >
                            <div className="px-4 sm:px-8 py-4 sm:py-6 border-b border-gray-100 bg-gradient-to-r from-[#E89315]/10 via-white to-[#E89315]/5 flex items-start justify-between gap-4">
                                <div>
                                    <p className="text-[11px] font-black uppercase tracking-[0.24em] text-[#E89315]">Legal</p>
                                    <h3 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight mt-1">{t('nav.license')}</h3>
                                    <p className="text-xs text-gray-500 font-semibold mt-1">Official documents for compliance and legal verification.</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowLicenseModal(false)}
                                    className="p-2 rounded-full bg-gray-900 text-white hover:bg-black transition-colors"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <div className="flex-1 overflow-y-auto p-4 sm:p-8 grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-7">
                                {licenseDocs.map((doc) => (
                                    <section key={doc.id} className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden flex flex-col">
                                        <div className="px-4 sm:px-5 pt-4 sm:pt-5 pb-3">
                                            <h4 className="text-base sm:text-lg font-black text-gray-900 tracking-tight">{doc.title}</h4>
                                            <p className="text-xs text-gray-500 font-semibold mt-1">{doc.description}</p>
                                        </div>
                                        <div className="mx-4 sm:mx-5 rounded-xl overflow-hidden border border-gray-200 bg-gray-50 h-72 sm:h-80 md:h-96">
                                            <object data={doc.src} type="application/pdf" className="w-full h-full">
                                                <div className="w-full h-full flex items-center justify-center text-center p-6">
                                                    <p className="text-sm text-gray-600 font-semibold">
                                                        PDF preview unavailable.
                                                        <a href={doc.src} target="_blank" rel="noopener noreferrer" className="ml-1 text-[#E89315] underline">
                                                            Open file
                                                        </a>
                                                    </p>
                                                </div>
                                            </object>
                                        </div>
                                        <div className="px-4 sm:px-5 py-4 flex gap-3">
                                            <a
                                                href={doc.src}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-2 rounded-full bg-[#E89315] px-4 py-2 text-xs font-black uppercase tracking-wider text-white hover:bg-[#d68000] transition-colors"
                                            >
                                                <ExternalLink size={14} />
                                                Open
                                            </a>
                                            <a
                                                href={doc.src}
                                                download
                                                className="inline-flex items-center gap-2 rounded-full border border-[#E89315]/40 px-4 py-2 text-xs font-black uppercase tracking-wider text-[#E89315] hover:bg-[#fff7eb] transition-colors"
                                            >
                                                <Download size={14} />
                                                Download
                                            </a>
                                        </div>
                                    </section>
                                ))}
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
};

export default SideDrawer;
