import React, { useMemo, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    X, Clock, Coffee, Droplet, Phone, Mail, MapPin, 
    Send, MessageCircle, Star, CheckCircle2, Globe, 
    ChevronDown, Quote 
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '../api';
import { CONTACT } from '../siteConfig';

const AlertModal = ({ isOpen, type, onClose }) => {
    const { t, i18n } = useTranslation();
    const [loading, setLoading] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [feedbackRating, setFeedbackRating] = useState(0);
    const [feedbackHover, setFeedbackHover] = useState(0);
    const [feedbackMessage, setFeedbackMessage] = useState('');
    const [reviews, setReviews] = useState([]);
    const [avgRating, setAvgRating] = useState(0);
    const [langOpen, setLangOpen] = useState(false);

    const languages = [
        { code: 'en', native: 'EN' },
        { code: 'om', native: 'OM' },
        { code: 'am', native: 'AM' },
    ];

    const currentLanguage = languages.find(l => l.code === i18n.language) || languages[0];

    // Lock body scroll and reset state
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
            setIsSubmitted(false);
            if (type === 'review') fetchReviews();
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => { document.body.style.overflow = 'unset'; };
    }, [isOpen, type]);

    const fetchReviews = async () => {
        setLoading(true);
        try {
            const res = await api.get('core/reviews/');
            setReviews(res.data);
            if (res.data.length > 0) {
                const total = res.data.reduce((acc, curr) => acc + curr.rating, 0);
                setAvgRating((total / res.data.length).toFixed(1));
            }
        } catch (err) {
            console.error("Failed to fetch reviews", err);
        } finally {
            setLoading(false);
        }
    };

    const ratesArray = useMemo(() => {
        const rates = t('playground.rates', { returnObjects: true });
        return rates ? Object.values(rates) : [];
    }, [t, i18n.language]);

    const submitFeedback = async () => {
        if (!feedbackRating) return;
        setLoading(true);
        try {
            await api.post('core/feedback/', {
                rating: feedbackRating,
                message: feedbackMessage
            });
            setIsSubmitted(true);
            setTimeout(() => onClose(), 2000);
        } catch {
            alert("Failed to submit feedback. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    const renderContent = () => {
        if (isSubmitted) {
            return (
                <div className="py-10 flex flex-col items-center text-center space-y-4">
                    <div className="w-16 h-16 bg-green-50 text-green-500 rounded-full flex items-center justify-center">
                        <CheckCircle2 size={40} />
                    </div>
                    <p className="text-sm font-bold text-gray-800">Thank you for your feedback!</p>
                </div>
            );
        }

        switch (type) {
            case 'playground':
                return (
                    <div className="space-y-5">
                        <div className="text-center space-y-1">
                            <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight">{t('playground.title')}</h3>
                            <p className="text-[9px] font-bold text-[#E89315] uppercase tracking-widest">Pricing Protocol</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                            {ratesArray.map((item, idx) => (
                                <div key={idx} className="py-4 px-2 rounded-xl bg-gray-50 border border-gray-100 flex flex-col items-center justify-center shadow-sm">
                                    <span className="text-[10px] font-bold text-[#E89315] tracking-wide mb-0.5">{item.time} {t('playground.minutes_label')}</span>
                                    <div className="flex items-baseline gap-0.5">
                                        <span className="text-base font-black text-[#E89315]">{item.price}</span>
                                        <span className="text-[7px] font-black text-[#E89315]">{t('playground.currency')}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="bg-[#E89315]/5 border border-[#E89315]/20 rounded-3xl p-5 flex flex-col items-center text-center relative overflow-hidden">
                            <Coffee className="absolute -right-2 -bottom-2 text-[#E89315]/10" size={60} />
                            <span className="text-[15px] font-black text-[#E89315] uppercase tracking-[0.2em] mb-1">{t('playground.special_package_title')}</span>
                            <p className="text-[12px] font-bold text-gray-700 leading-tight mb-3">{t('playground.special_package_desc')}</p>
                            <div className="flex items-center gap-2 mb-3"><Coffee size={14} className="text-[#E89315]" /><div className="w-1 h-1 rounded-full bg-[#E89315]/30" /><Droplet size={14} className="text-[#E89315]" /></div>
                            <div className="flex items-baseline gap-0.5"><span className="text-xl font-black text-gray-900">{t('playground.special_package_price')}</span><span className="text-[8px] font-black text-gray-700">{t('playground.currency')}</span></div>
                        </div>
                        <div className="pt-4 border-t border-gray-50 flex items-start gap-3">
                            <Clock size={14} className="text-[#E89315] mt-0.5 shrink-0" />
                            <div className="space-y-0.5"><p className="text-[13px] mb-2 font-bold text-gray-800 leading-tight">{t('playground.hours_desc')}</p><p className="text-[10px] text-gray-500 font-medium leading-tight">{t('playground.rule_desc')}</p></div>
                        </div>
                    </div>
                );

            case 'contact': {
                const contacts = [
                    ...CONTACT.phones.map((phone) => ({ icon: Phone, label: phone.label, value: phone.display })),
                    { icon: Mail, label: 'Email', value: CONTACT.email, href: `mailto:${CONTACT.email}` },
                    { icon: MapPin, label: 'Location', value: t('footer.address'), href: CONTACT.mapUrl, external: true },
                ];
                return (
                    <div className="space-y-3">
                        {contacts.map((c, i) => (
                            <div key={i} className="bg-gray-50 p-4 rounded-2xl border border-gray-100 flex items-center gap-4">
                                <div className="w-10 h-10 bg-white rounded-2xl flex items-center justify-center text-[#E89315] shadow-sm"><c.icon size={18} /></div>
                                <div>
                                    <p className="text-[6px] font-black text-gray-400 uppercase tracking-widest">{c.label}</p>
                                    {c.href ? (
                                        <a
                                            href={c.href}
                                            {...(c.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                                            className="text-sm font-bold text-gray-900 hover:text-[#E89315] hover:underline"
                                        >
                                            {c.value}
                                        </a>
                                    ) : (
                                        <p className="text-sm font-bold text-gray-900">{c.value}</p>
                                    )}
                                </div>
                            </div>
                        ))}
                        <div className="bg-[#E89315] rounded-3xl p-5 text-white text-center mt-4 shadow-lg shadow-orange-500/20">
                            <p className="text-[10px] font-black uppercase tracking-widest opacity-90 ">Available {t('footer.time_range')}</p>
                        </div>
                    </div>
                );

            }
            case 'feedback':
                return (
                    <div className="space-y-5">
                        <div className="text-center"><h3 className="text-lg font-black text-[#E89315] uppercase">Rate Experience</h3><p className="text-[12px] text-gray-400 font-bold mt-1">We value your visit!</p></div>
                        <div className="flex justify-center gap-2">{[1, 2, 3, 4, 5].map((star) => (
                            <button key={star} onClick={() => setFeedbackRating(star)} onMouseEnter={() => setFeedbackHover(star)} onMouseLeave={() => setFeedbackHover(0)} className="transition-transform active:scale-90">
                                <Star size={32} className={`${(feedbackHover || feedbackRating) >= star ? 'fill-[#E89315] text-[#E89315]' : 'text-gray-200'}`} />
                            </button>
                        ))}</div>
                        <textarea className="w-full h-28 bg-gray-50 border border-gray-100 rounded-xl p-4 text-sm font-medium focus:border-[#E89315] outline-none transition-all resize-none shadow-inner" placeholder="Message..." value={feedbackMessage} onChange={(e) => setFeedbackMessage(e.target.value)} />
                        <button onClick={submitFeedback} disabled={!feedbackRating || loading} className="w-full bg-[#E89315] text-white py-4 rounded-xl font-black uppercase shadow-xl disabled:opacity-50">{loading ? "..." : "Send Feedback"}</button>
                    </div>
                );

            case 'review':
                return (
                    <div className="space-y-6">
                        <div className="text-center mb-6">
                            <span className="text-3xl font-black text-gray-900">{avgRating || '0.0'}</span>
                            <div className="flex justify-center gap-1 my-2">
                                {[1, 2, 3, 4, 5].map(s => <Star key={s} size={14} className={`${s <= Math.round(avgRating) ? 'fill-[#E89315] text-[#E89315]' : 'text-gray-200'}`} />)}
                            </div>
                            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">{reviews.length} Verified Reviews</p>
                        </div>
                        {loading ? <div className="py-10 text-center animate-pulse text-gray-400 text-xs font-bold uppercase tracking-widest">Loading...</div> : reviews.length === 0 ? <div className="text-center py-10 text-gray-300 text-xs font-bold uppercase">No reviews yet</div> : (
                            <div className="space-y-4">{reviews.map((r, idx) => (
                                <div key={idx} className="bg-gray-50 rounded-2xl p-4 border border-gray-100 relative">
                                    <Quote className="absolute top-4 right-4 text-gray-100" size={32} />
                                    <div className="flex items-center gap-2 mb-2">
                                        <div className="w-6 h-6 rounded-full bg-[#E89315]/20 flex items-center justify-center text-[10px] text-[#E89315] font-black">{r.name ? r.name[0] : 'U'}</div>
                                        <span className="text-xs font-bold text-gray-900">{r.name || 'Anonymous'}</span>
                                    </div>
                                    <p className="text-xs text-gray-600 italic leading-relaxed">"{r.text}"</p>
                                </div>
                            ))}</div>
                        )}
                    </div>
                );

            default: return null;
        }
    };

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/30 backdrop-blur-md" />
                <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="relative w-full max-w-[340px] bg-white rounded-[0.5rem] shadow-2xl overflow-hidden border border-gray-100 flex flex-col max-h-[90vh]">
                    
                    {/* MODAL HEADER WITH LANGUAGE SWITCHER */}
                    <div className="px-6 py-4 flex items-center justify-between border-b border-gray-50 bg-white">
                        <div className="relative">
                            <button onClick={() => setLangOpen(!langOpen)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-50 border border-gray-100 text-gray-600 transition-all">
                                <Globe size={14} />
                                <span className="text-[10px] font-black">{currentLanguage.native}</span>
                                <ChevronDown size={12} className={`transition-transform ${langOpen ? 'rotate-180' : ''}`} />
                            </button>
                            {langOpen && (
                                <div className="absolute left-0 mt-2 w-28 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-[1100]">
                                    {languages.map((lang) => (
                                        <button key={lang.code} onClick={() => { i18n.changeLanguage(lang.code); setLangOpen(false); }} className={`w-full p-3 text-left text-[10px] font-bold hover:bg-gray-50 ${i18n.language === lang.code ? 'text-[#E89315] bg-orange-50' : 'text-gray-600'}`}>
                                            {lang.code.toUpperCase()} Language
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                        <button onClick={onClose} className="p-2 bg-[#E89315] hover:bg-orange-600 rounded-full text-white transition-colors">
                            <X size={16} />
                        </button>
                    </div>

                    <div className="p-7 overflow-y-auto flex-1 custom-scrollbar">
                        {renderContent()}
                    </div>

                    <div className="bg-gray-50/50 py-3 text-center border-t border-gray-50">
                        <p className="text-[7px] text-gray-900 font-black uppercase tracking-[0.4em]">Hope Lounge • premium</p>
                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    );
};

export default AlertModal;
