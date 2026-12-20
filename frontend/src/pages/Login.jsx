import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { Coffee, User, Lock, ArrowRight, ArrowLeft, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

const Login = () => {
    const { t, i18n } = useTranslation();
    const { login, demoLogin, demoLoginEnabled, isAuthenticated, isLoading, error } = useAuth();
    const navigate = useNavigate();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');

    useEffect(() => {
        if (isAuthenticated) {
            navigate('/admin');
        }
    }, [isAuthenticated, navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        await login(username, password);
    };

    return (
        <div className="min-h-screen bg-[#FDFDFD] flex items-center justify-center p-4 relative font-sans text-gray-800">

            <Link to="/" className="absolute top-8 left-8 inline-flex items-center gap-2 text-xs font-bold text-gray-400 hover:text-[#E89315]">
                <ArrowLeft size={14} /> Back to menu
            </Link>

            {/* Language Switcher - Top Right */}
            <div className="absolute top-8 right-8 flex gap-2">
                {['en', 'am', 'om'].map((lng) => (
                    <button
                        key={lng}
                        onClick={() => i18n.changeLanguage(lng)}
                        className={`px-3 py-1 rounded-md text-xs font-bold uppercase transition-colors ${i18n.language === lng
                            ? 'bg-[#E89315] text-white'
                            : 'bg-white border border-gray-200 text-gray-400 hover:text-[#E89315]'
                            }`}
                    >
                        {lng}
                    </button>
                ))}
            </div>

            {/* Main Card */}
            <div className="bg-white w-full max-w-[480px] rounded-[2.5rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.05)] p-12 flex flex-col items-center text-center">

                {/* Logo Section */}
                <div className="mb-8 flex flex-col items-center gap-3">
                    <div className="text-[#E89315]">
                        <Coffee size={40} strokeWidth={2.5} />
                    </div>
                </div>

                {/* Header Section */}
                <div className="space-y-3 mb-10">
                    <h1 className="text-3xl font-black text-[#E89315] tracking-tight">
                        {t('nav.subtitle')}
                    </h1>
                    <p className="text-[11px] font-bold text-gray-400 max-w-xs mx-auto leading-relaxed">
                        {t('nav.login_desc')}
                    </p>
                </div>

                {demoLoginEnabled && (
                    <div className="w-full mb-8 rounded-2xl border border-[#E89315]/20 bg-[#FFF8EC] p-5 text-left">
                        <p className="flex items-center gap-2 text-sm font-black text-gray-900">
                            <Sparkles size={16} className="text-[#E89315]" /> Just looking around?
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                            Open the manager dashboard with sample data. No account needed.
                        </p>
                        <button
                            type="button"
                            onClick={demoLogin}
                            disabled={isLoading}
                            className="mt-4 w-full rounded-xl bg-gray-900 py-3 text-sm font-bold text-white hover:bg-black disabled:opacity-60"
                        >
                            Try the demo dashboard
                        </button>
                    </div>
                )}

                <h2 className="text-xl font-black text-[#E89315] mb-8">{demoLoginEnabled ? 'Staff login' : t('nav.login')}</h2>

                {/* Login Content */}
                <form onSubmit={handleSubmit} className="w-full space-y-6">
                    {error && (
                        <div className="bg-red-50 text-red-500 px-4 py-3 rounded-xl text-xs font-bold text-center">
                            {error}
                        </div>
                    )}

                    <div className="space-y-4">
                        <div className="relative group">
                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#E89315] transition-colors">
                                <User size={18} />
                            </div>
                            <input
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder={t('auth.username', 'Username')}
                                required
                                className="w-full bg-[#ECF2F7] border-2 border-transparent focus:border-[#E89315]/20 focus:bg-white rounded-2xl py-4 pl-12 pr-4 text-sm font-bold transition-all outline-none"
                            />
                        </div>

                        <div className="relative group">
                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#E89315] transition-colors">
                                <Lock size={18} />
                            </div>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder={t('auth.password', 'Password')}
                                required
                                className="w-full bg-[#ECF2F7] border-2 border-transparent focus:border-[#E89315]/20 focus:bg-white rounded-2xl py-4 pl-12 pr-4 text-sm font-bold transition-all outline-none"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            className={`w-full bg-[#E89315] hover:bg-[#d68510] text-white rounded-2xl py-4 font-black text-sm uppercase tracking-wide shadow-lg shadow-[#E89315]/20 transition-all active:scale-[0.98] flex items-center justify-center gap-2 ${isLoading ? 'opacity-80 cursor-wait' : ''}`}
                        >
                            {isLoading ? t('auth.logging_in', 'Logging in...') : (
                                <>
                                    {t('nav.login')}
                                    <ArrowRight size={18} />
                                </>
                            )}
                        </button>
                    </div>

                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
                        {t('auth.secure_access', 'Enterprise Secure Access')}
                    </p>
                </form>
            </div>
        </div>
    );
};

export default Login;
