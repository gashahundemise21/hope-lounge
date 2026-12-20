import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, AlertCircle, Info, X } from 'lucide-react';

const NotificationContext = createContext();

export const useNotification = () => useContext(NotificationContext);

export const NotificationProvider = ({ children }) => {
    const [notifications, setNotifications] = useState([]);
    const nextId = useRef(0);
    const muteErrorsUntil = useRef(0);

    const showNotification = useCallback((message, type = 'info') => {
        // A demo-lock message was just shown; skip the screen's generic error for the same action.
        if (type === 'error' && Date.now() < muteErrorsUntil.current) return;
        nextId.current += 1;
        const id = nextId.current;
        setNotifications((prev) => [...prev, { id, message, type }]);

        // Auto-remove after 4 seconds
        setTimeout(() => {
            setNotifications((prev) => prev.filter((n) => n.id !== id));
        }, 4000);
    }, []);

    useEffect(() => {
        const onDemoLocked = (event) => {
            showNotification(event.detail || 'This action is turned off in the public demo.', 'info');
            muteErrorsUntil.current = Date.now() + 1500;
        };
        window.addEventListener('demo-locked', onDemoLocked);
        return () => window.removeEventListener('demo-locked', onDemoLocked);
    }, [showNotification]);

    const removeNotification = (id) => {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
    };

    return (
        <NotificationContext.Provider value={{ showNotification }}>
            {children}

            {/* Global Notification Container */}
            <div className="fixed top-20 right-4 lg:right-10 z-[300] flex flex-col gap-3 pointer-events-none w-full max-w-xs sm:max-w-sm">
                <AnimatePresence>
                    {notifications.map((n) => (
                        <motion.div
                            key={n.id}
                            initial={{ opacity: 0, x: 50, scale: 0.9 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            exit={{ opacity: 0, x: 20, scale: 0.95 }}
                            className={`pointer-events-auto relative overflow-hidden bg-white/80 backdrop-blur-xl border border-white/20 shadow-[0_15px_50px_rgba(0,0,0,0.1)] rounded-2xl p-4 flex items-center gap-4 transition-all duration-300`}
                        >
                            {/* Accent Bar */}
                            <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${n.type === 'success' ? 'bg-[#E89315]' :
                                    n.type === 'error' ? 'bg-red-500' :
                                        'bg-[#0072BC]'
                                }`} />

                            {/* Icon */}
                            <div className={`p-2 rounded-xl flex-shrink-0 ${n.type === 'success' ? 'bg-[#E89315]/10 text-[#E89315]' :
                                    n.type === 'error' ? 'bg-red-50/50 text-red-500' :
                                        'bg-[#0072BC]/10 text-[#0072BC]'
                                }`}>
                                {n.type === 'success' && <CheckCircle size={20} />}
                                {n.type === 'error' && <AlertCircle size={20} />}
                                {n.type === 'info' && <Info size={20} />}
                            </div>

                            {/* Message */}
                            <div className="flex-1 pr-4">
                                <p className="text-sm font-black text-gray-900 tracking-tight leading-tight">
                                    {n.message}
                                </p>
                            </div>

                            {/* Close Button */}
                            <button
                                onClick={() => removeNotification(n.id)}
                                className="text-gray-400 hover:text-gray-900 transition-colors"
                            >
                                <X size={16} />
                            </button>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>
        </NotificationContext.Provider>
    );
};
