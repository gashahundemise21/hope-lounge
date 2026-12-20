import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, X, Trash2 } from 'lucide-react';

const ConfirmModal = ({ isOpen, title, message, onConfirm, onCancel, confirmText = "Confirm", cancelText = "Cancel", type = "danger" }) => {
    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[250] flex items-center justify-center p-6">
                {/* Backdrop */}
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={onCancel}
                    className="absolute inset-0 bg-black/60 backdrop-blur-md"
                />

                {/* Modal */}
                <motion.div
                    initial={{ scale: 0.9, opacity: 0, y: 20 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.9, opacity: 0, y: 20 }}
                    className="relative w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl border border-gray-100 overflow-hidden flex flex-col p-8"
                >
                    <div className="flex flex-col items-center text-center space-y-4">
                        {/* Icon */}
                        <div className={`w-16 h-16 rounded-2xl flex items-center justify-center ${type === 'danger' ? 'bg-red-50 text-red-500' : 'bg-brand-light/10 text-brand'
                            }`}>
                            {type === 'danger' ? <Trash2 size={32} /> : <AlertCircle size={32} />}
                        </div>

                        <div className="space-y-2">
                            <h3 className="text-xl font-black text-gray-900 uppercase tracking-tight">
                                {title}
                            </h3>
                            <p className="text-xs text-gray-500 font-bold leading-relaxed px-4">
                                {message}
                            </p>
                        </div>

                        <div className="flex w-full gap-4 pt-4">
                            <button
                                onClick={onCancel}
                                className="flex-1 py-4 text-gray-400 font-black text-xs uppercase hover:text-gray-600 transition-colors"
                            >
                                {cancelText}
                            </button>
                            <button
                                onClick={onConfirm}
                                className={`flex-1 py-4 rounded-2xl font-black text-xs uppercase shadow-lg transition-all active:scale-95 ${type === 'danger'
                                    ? 'bg-red-500 text-white shadow-red-200 hover:bg-red-600'
                                    : 'bg-gray-900 text-white shadow-gray-200 hover:bg-black'
                                    }`}
                            >
                                {confirmText}
                            </button>
                        </div>
                    </div>

                    {/* Close link */}
                    <button
                        onClick={onCancel}
                        className="absolute top-6 right-6 p-2 text-gray-300 hover:text-gray-900 transition-colors"
                    >
                        <X size={20} />
                    </button>
                </motion.div>
            </div>
        </AnimatePresence>
    );
};

export default ConfirmModal;
