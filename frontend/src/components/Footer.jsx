import React from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { Facebook, Twitter, Linkedin, Youtube, MessageCircle, Globe, MapPin, Phone } from 'lucide-react';
import { CONTACT } from '../siteConfig';

const Footer = () => {
    const { t } = useTranslation();
    const location = useLocation();
    const isAdmin = location.pathname.startsWith('/admin');

    // Admin view: Minimal or hidden
    if (isAdmin) return null;

    return (
        <footer className="bg-[#E89315] text-white pt-16 pb-8 px-6 font-sans relative overflow-hidden">
            <div className="max-w-md mx-auto flex flex-col items-center text-center space-y-12 relative z-10">

                {/* SECTION: FOLLOW US */}
                <div className="space-y-6 w-full flex flex-col items-center">
                    <h3 className="text-xl font-black uppercase tracking-widest border-b-2 border-white/20 pb-2 inline-block">
                        {t('footer.follow_us')}
                    </h3>
                    <div className="flex flex-wrap justify-center gap-4">
                        {[
                            { Icon: Facebook, link: '#' },
                            { Icon: Globe, link: '#' },
                            { Icon: Twitter, link: '#' },
                            { Icon: Linkedin, link: '#' },
                            { Icon: Youtube, link: '#' },
                            { Icon: MessageCircle, link: '#' },
                        ].map((item, index) => (
                            <a
                                key={index}
                                href={item.link}
                                className="w-12 h-12 rounded-full border border-white/40 flex items-center justify-center hover:bg-white hover:text-[#E89315] transition-all duration-300"
                            >
                                <item.Icon size={20} />
                            </a>
                        ))}
                    </div>
                </div>

                {/* SECTION: CONTACT US */}
                <div className="space-y-6 w-full flex flex-col items-center">
                    <h3 className="text-xl font-black uppercase tracking-widest border-b-2 border-white/20 pb-2 inline-block">
                        {t('footer.contact_us')}
                    </h3>
                    <div className="space-y-4 text-base font-medium font-body">
                        <div className="flex items-center justify-center gap-3">
                            <MapPin size={22} className="shrink-0" />
                            <a href={CONTACT.mapUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                                {t('footer.address')}
                            </a>
                        </div>
                        {CONTACT.phones.map((phone) => (
                            <div key={phone.display} className="flex items-center justify-center gap-3">
                                <Phone size={22} className="shrink-0" />
                                <span>{phone.display}</span>
                            </div>
                        ))}
                        {CONTACT.isExample && (
                            <p className="text-xs text-white/80">Example contact details for this portfolio demo.</p>
                        )}
                    </div>
                </div>

                {/* SECTION: OPENING HOURS */}
                <div className="space-y-6 w-full flex flex-col items-center">
                    <h3 className="text-xl font-black uppercase tracking-widest border-b-2 border-white/20 pb-2 inline-block">
                        {t('footer.opening_hours')}
                    </h3>
                    <div className="w-full bg-white/20 backdrop-blur-sm rounded-3xl p-8 space-y-4 shadow-lg border border-white/10">
                        <p className="text-sm font-bold opacity-90 tracking-wide">
                            {t('footer.days')}: 08:00 AM - 9:00 PM
                        </p>
                        <div className="inline-block bg-white text-[#E89315] px-6 py-2 rounded-full text-xs font-black uppercase tracking-widest shadow-sm">
                            {t('footer.open_everyday')}
                        </div>
                    </div>
                </div>

                {/* FOOTER BOTTOM */}
                <div className="w-full pt-12 border-t border-white/20 space-y-3">
                    <p className="text-[11px] font-medium opacity-90">
                        &copy; 2026 Hope Lounge. {t('footer.rights')}
                    </p>
                    <p className="text-[11px] font-medium opacity-90">
                        {t('footer.powered_by')} <a href="https://my-portifoilo.onrender.com" target="_blank" rel="noopener noreferrer" className="font-black hover:text-white/80 hover:underline transition-colors">Gashahun & Gosa</a>
                    </p>
                </div>
            </div>

            {/* Subtle background texture/glow just to give it depth, kept minimal */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-32 bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />
        </footer>
    );
};

export default Footer;
