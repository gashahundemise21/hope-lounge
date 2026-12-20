import React, { useEffect, useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { Package, CheckCircle, Clock, XCircle, Coffee, LayoutGrid, Settings, LogOut, Users, UserPlus, Shield, User, QrCode, Download, Globe, Menu as MenuIcon, X, ChevronDown, ChevronUp, Layers, Edit, Trash2, Plus, PieChart, BarChart3, Star, Quote, MessageSquare, ClipboardList, Lock } from 'lucide-react';
import { useNotification } from '../context/NotificationContext';
import ConfirmModal from '../components/ConfirmModal';
import OrdersBoard from '../components/OrdersBoard';
import { QRCodeSVG } from 'qrcode.react';
import { PieChart as RechartsPieChart, Pie as RechartsPie, Cell as RechartsCell, Tooltip as RechartsTooltip, ResponsiveContainer, Legend } from 'recharts';

const formatDateTime = (value) => {
    if (!value) return '--';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '--';
    return date.toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const toTimestamp = (value) => {
    if (!value) return null;
    const parsed = new Date(value).getTime();
    return Number.isNaN(parsed) ? null : parsed;
};

const formatCountdown = (milliseconds) => {
    const safeMs = Math.max(0, milliseconds || 0);
    const totalSeconds = Math.floor(safeMs / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
        return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};

const AdminDashboard = () => {
    const { t, i18n } = useTranslation();
    const { signout, isDemoUser } = useAuth();
    const { showNotification } = useNotification();

    const [confirmConfig, setConfirmConfig] = useState({ isOpen: false, title: '', message: '', onConfirm: () => { } });

    // Localization helper
    const getLocalizedValue = (obj, field) => {
        if (!obj) return '';
        const lang = i18n.language;
        if (lang === 'am') return obj[`${field}_am`] || obj[field]; // Fallback to English
        if (lang === 'om') return obj[`${field}_om`] || obj[field];
        return obj[field];
    };

    const [items, setItems] = useState([]);
    const [categories, setCategories] = useState([]);
    const [staff, setStaff] = useState([]);
    const [cafes, setCafes] = useState([]);
    const [currentUser, setCurrentUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // Navigation State
    const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard', 'orders', 'menu', 'categories', 'staff', 'qr'
    const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all'); // For filtering menu view
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isMenuOpen, setIsMenuOpen] = useState(true); // Sidebar Menu toggle (default open)

    // Modal States
    const [showModal, setShowModal] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [formData, setFormData] = useState({ name: '', name_am: '', name_om: '', description: '', description_am: '', description_om: '', price: '', category: '', image: null, is_available: true });

    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [editingCategory, setEditingCategory] = useState(null);
    const [categoryFormData, setCategoryFormData] = useState({ name: '', name_am: '', name_om: '', description: '', description_am: '', description_om: '', image: null });

    const [showStaffModal, setShowStaffModal] = useState(false);
    const [editingStaff, setEditingStaff] = useState(null);
    const [staffFormData, setStaffFormData] = useState({ username: '', password: '', email: '', first_name: '', last_name: '', role_input: 'STAFF', cafe: '' });

    const [showProfileModal, setShowProfileModal] = useState(false);
    const [showPasswordFields, setShowPasswordFields] = useState(false);
    const [profileFormData, setProfileFormData] = useState({
        username: '',
        password: '',
        current_password: '',
        confirm_password: '',
        email: '',
        first_name: '',
        last_name: '',
        phone_number: ''
    });

    const changeLanguage = (lng) => {
        i18n.changeLanguage(lng);
    };

    const [reviewsData, setReviewsData] = useState([]);
    const [caramboleTables, setCaramboleTables] = useState([]);
    const [caramboleSessions, setCaramboleSessions] = useState([]);
    const [caramboleRates, setCaramboleRates] = useState([]);
    const [caramboleLoading, setCaramboleLoading] = useState(false);
    const [caramboleRefreshing, setCaramboleRefreshing] = useState(false);
    const [caramboleTableFilter, setCaramboleTableFilter] = useState('all');
    const [rateFormData, setRateFormData] = useState({
        id: null,
        duration_minutes: '',
        price: '',
        is_active: true,
    });
    const [caramboleNowMs, setCaramboleNowMs] = useState(Date.now());

    const fetchCaramboleData = async ({ showLoader = true, cafeId = null } = {}) => {
        const resolvedCafeId = cafeId || currentUser?.cafe_id;
        if (!resolvedCafeId) return;

        try {
            if (showLoader) {
                setCaramboleLoading(true);
            } else {
                setCaramboleRefreshing(true);
            }

            const params = { params: { cafe: resolvedCafeId } };
            const [tablesRes, sessionsRes, ratesRes] = await Promise.all([
                api.get('orders/carambole-tables/', params),
                api.get('orders/carambole-sessions/'),
                api.get('orders/carambole-rates/', params),
            ]);
            setCaramboleTables(Array.isArray(tablesRes.data) ? tablesRes.data : []);
            setCaramboleSessions(Array.isArray(sessionsRes.data) ? sessionsRes.data : []);
            setCaramboleRates(Array.isArray(ratesRes.data) ? ratesRes.data : []);
        } catch (error) {
            console.error('Failed to fetch carambole data', error);
            showNotification(t('admin.carambole.errors.load_fail'), 'error');
        } finally {
            setCaramboleLoading(false);
            setCaramboleRefreshing(false);
        }
    };

    const fetchData = async () => {
        try {
            const meRes = await api.get('core/me/');
            setCurrentUser(meRes.data);

            const catsRes = await api.get('menu/categories/');
            setCategories(catsRes.data);

            if (meRes.data.role === 'ADMIN' || meRes.data.role === 'KITCHEN') {
                const [itemsRes, staffRes, cafesRes, reviewsRes] = await Promise.all([
                    api.get('menu/items/'),
                    api.get('core/staff/'),
                    api.get('core/cafes/'),
                    api.get('core/reviews/')
                ]);
                setItems(itemsRes.data);
                setStaff(staffRes.data);
                setCafes(cafesRes.data);
                setReviewsData(reviewsRes.data);
                if (activeTab === 'carambole') {
                    await fetchCaramboleData({ showLoader: true, cafeId: meRes.data.cafe_id });
                }
            } else {
                const itemsRes = await api.get('menu/items/');
                setItems(itemsRes.data);
            }
        } catch (error) {
            console.error("Failed to fetch data", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [activeTab]);

    useEffect(() => {
        if (activeTab !== 'carambole' || !currentUser?.cafe_id) return undefined;
        const timer = setInterval(() => {
            if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
            fetchCaramboleData({ showLoader: false });
        }, 30000);
        return () => clearInterval(timer);
    }, [activeTab, currentUser?.cafe_id]);

    useEffect(() => {
        if (activeTab !== 'carambole') return undefined;
        const timer = setInterval(() => {
            setCaramboleNowMs(Date.now());
        }, 1000);
        return () => clearInterval(timer);
    }, [activeTab]);

    // --- INVENTORY ANALYTICS ---

    const inventoryAnalytics = useMemo(() => {
        const itemDistribution = categories.map(cat => {
            const count = items.filter(i => i.category === cat.id).length;
            return { name: getLocalizedValue(cat, 'name'), count };
        }).filter(c => c.count > 0);

        const liveCount = items.filter(i => i.is_available).length;
        const hiddenCount = items.length - liveCount;

        return {
            itemDistribution,
            liveCount,
            hiddenCount,
            totalItems: items.length
        };
    }, [items, categories, i18n.language]);

    const categoryColors = [
        '#D4AF37', // Gold
        '#1f2937', // Dark
        '#6366f1', // Indigo
        '#ec4899', // Pink
        '#10b981', // Emerald
        '#f59e0b', // Amber
    ];

    const filteredCaramboleSessions = useMemo(() => {
        const filtered = caramboleSessions.filter((session) => {
            if (!['active', 'queued'].includes(session.status)) return false;
            if (caramboleTableFilter === 'all') return true;
            return session.table_code === caramboleTableFilter;
        });
        return filtered.sort((a, b) => {
            const aTime = toTimestamp(a.start_time) || 0;
            const bTime = toTimestamp(b.start_time) || 0;
            return aTime - bTime;
        });
    }, [caramboleSessions, caramboleTableFilter]);

    const clearRateForm = () => {
        setRateFormData({
            id: null,
            duration_minutes: '',
            price: '',
            is_active: true,
        });
    };

    const handleSaveCaramboleRate = async (event) => {
        event.preventDefault();
        const duration = Number(rateFormData.duration_minutes);
        const price = Number(rateFormData.price);

        if (!Number.isFinite(duration) || duration <= 0) {
            showNotification(t('admin.carambole.errors.invalid_duration'), 'error');
            return;
        }
        if (!Number.isFinite(price) || price <= 0) {
            showNotification(t('admin.carambole.errors.invalid_price'), 'error');
            return;
        }

        try {
            const payload = {
                duration_minutes: duration,
                price,
                is_active: Boolean(rateFormData.is_active),
            };
            if (rateFormData.id) {
                await api.patch(`orders/carambole-rates/${rateFormData.id}/`, payload);
                showNotification(t('admin.carambole.rate_updated'), 'success');
            } else {
                await api.post('orders/carambole-rates/', payload);
                showNotification(t('admin.carambole.rate_added'), 'success');
            }
            clearRateForm();
            await fetchCaramboleData({ showLoader: false });
        } catch (error) {
            const message =
                error?.response?.data?.duration_minutes?.[0] ||
                error?.response?.data?.price?.[0] ||
                error?.response?.data?.detail ||
                t('admin.carambole.errors.rate_save_fail');
            showNotification(message, 'error');
        }
    };

    const handleEditCaramboleRate = (rate) => {
        setRateFormData({
            id: rate.id,
            duration_minutes: String(rate.duration_minutes),
            price: String(rate.price),
            is_active: rate.is_active !== false,
        });
    };

    const handleDeleteCaramboleRate = (rate) => {
        setConfirmConfig({
            isOpen: true,
            title: t('admin.carambole.rate_delete_title'),
            message: t('admin.carambole.rate_delete_message', { minutes: rate.duration_minutes }),
            onConfirm: async () => {
                try {
                    await api.delete(`orders/carambole-rates/${rate.id}/`);
                    if (rateFormData.id === rate.id) {
                        clearRateForm();
                    }
                    await fetchCaramboleData({ showLoader: false });
                    showNotification(t('admin.carambole.rate_deleted'), 'success');
                } catch {
                    showNotification(t('admin.carambole.errors.rate_delete_fail'), 'error');
                }
                setConfirmConfig((prev) => ({ ...prev, isOpen: false }));
            },
            onCancel: () => setConfirmConfig((prev) => ({ ...prev, isOpen: false })),
        });
    };

    const handleCancelCaramboleOrder = (sessionOrder) => {
        setConfirmConfig({
            isOpen: true,
            title: t('admin.carambole.cancel_title'),
            message: t('admin.carambole.cancel_message', {
                customer: sessionOrder.customer_name || t('admin.carambole.labels.guest'),
                table: sessionOrder.table_code,
            }),
            onConfirm: async () => {
                try {
                    await api.post(`orders/carambole-sessions/${sessionOrder.uuid}/cancel/`);
                    await fetchCaramboleData({ showLoader: false });
                    showNotification(t('admin.carambole.cancel_success'), 'success');
                } catch {
                    showNotification(t('admin.carambole.errors.cancel_fail'), 'error');
                }
                setConfirmConfig((prev) => ({ ...prev, isOpen: false }));
            },
            onCancel: () => setConfirmConfig((prev) => ({ ...prev, isOpen: false })),
        });
    };

    // --- HELPER FUNCTIONS ---

    // --- CRUD HANDLERS (Simplified for brevity, same logic as before) ---
   const handleSaveItem = async (e) => {
    e.preventDefault();
    const data = new FormData();

    const editableFields = ['name', 'name_am', 'name_om', 'description', 'description_am', 'description_om', 'price', 'category', 'is_available'];
    
    editableFields.forEach(key => {
        const value = formData[key];
        
        // FIX: Check specifically for empty strings if the field is required
        // For 'price' and 'category', only append if they have a real value.
        if (key === 'price' || key === 'category') {
            if (value !== null && value !== undefined && value !== '') {
                data.append(key, value);
            }
        } else if (value !== null && value !== undefined) {
            // For text fields, empty strings might be okay depending on your backend
            // But usually it's safer to just send them if the backend allows blank text
            data.append(key, value);
        }
    });

    // Only append image if it's a new file object
    if (formData.image instanceof File) {
        data.append('image', formData.image);
    }

    try {
        if (editingItem) await api.patch(`menu/items/${editingItem.id}/`, data);
        else await api.post('menu/items/', data);
        
        const itemsRes = await api.get('menu/items/');
        setItems(itemsRes.data);
        setShowModal(false);
        setEditingItem(null);
    } catch (error) {
        console.error("Failed to save item", error.response?.data || error);
        // Improve error logging to see exactly what field failed
        const errorMsg = error.response?.data?.detail || 
                         JSON.stringify(error.response?.data) || 
                         'Failed to save item';
        showNotification(errorMsg, 'error');
    }
};

    const toggleItemAvailability = async (item) => {
        try {
            const newAvailability = !item.is_available;
            await api.patch(`menu/items/${item.id}/`, { is_available: newAvailability });
            setItems(prev => prev.map(i => i.id === item.id ? { ...i, is_available: newAvailability } : i));
        } catch (error) {
            console.error("Failed to toggle availability", error);
            showNotification(t('admin.alerts.status_fail'), "error");
        }
    };

    const handleDeleteItem = async (id) => {
        setConfirmConfig({
            isOpen: true,
            title: t('admin.alerts.delete_item_confirm'),
            message: t('admin.alerts.delete_item_confirm_msg'),
            onConfirm: async () => {
                try {
                    await api.delete(`menu/items/${id}/`);
                    fetchData();
                    showNotification(t('common.delete') + " success", "success");
                } catch {
                    showNotification(t('admin.alerts.delete_item_fail'), "error");
                }
                setConfirmConfig(prev => ({ ...prev, isOpen: false }));
            },
            onCancel: () => setConfirmConfig(prev => ({ ...prev, isOpen: false }))
        });
    };

    const handleSaveCategory = async (e) => {
        e.preventDefault();
        const data = new FormData();
        data.append('name', categoryFormData.name);
        if (categoryFormData.name_am) data.append('name_am', categoryFormData.name_am);
        if (categoryFormData.name_om) data.append('name_om', categoryFormData.name_om);
        if (categoryFormData.description) data.append('description', categoryFormData.description);
        if (categoryFormData.description_am) data.append('description_am', categoryFormData.description_am);
        if (categoryFormData.description_om) data.append('description_om', categoryFormData.description_om);
        if (categoryFormData.image instanceof File) data.append('image', categoryFormData.image);

        try {
            if (editingCategory) await api.patch(`menu/categories/${editingCategory.id}/`, data);
            else await api.post('menu/categories/', data);
            const catRes = await api.get('menu/categories/');
            setCategories(catRes.data);
            setShowCategoryModal(false);
        } catch (error) {
            console.error(error);
            showNotification("Failed to save category", "error");
        }
    };

    const handleDeleteCategory = async (id) => {
        setConfirmConfig({
            isOpen: true,
            title: t('admin.alerts.delete_cat_confirm'),
            message: t('admin.alerts.delete_item_confirm_msg'),
            onConfirm: async () => {
                try {
                    await api.delete(`menu/categories/${id}/`);
                    fetchData();
                    showNotification(t('common.delete') + " success", "success");
                } catch {
                    showNotification(t('admin.alerts.delete_item_fail'), "error");
                }
                setConfirmConfig(prev => ({ ...prev, isOpen: false }));
            },
            onCancel: () => setConfirmConfig(prev => ({ ...prev, isOpen: false }))
        });
    };

    const handleSaveStaff = async (e) => {
        e.preventDefault();
        try {
            const endpoint = editingStaff ? `core/staff/${editingStaff.id}/` : 'core/staff/';
            const method = editingStaff ? api.patch : api.post;
            const data = { ...staffFormData };
            if (editingStaff && !data.password) delete data.password;
            await method(endpoint, data);
            fetchData();
            setShowStaffModal(false);
            showNotification("Staff member saved", "success");
        } catch {
            showNotification("Failed to save staff", "error");
        }
    };

    const handleDeleteStaff = async (id) => {
        setConfirmConfig({
            isOpen: true,
            title: t('admin.alerts.delete_staff_confirm'),
            message: t('admin.alerts.delete_item_confirm_msg'),
            onConfirm: async () => {
                try {
                    await api.delete(`core/staff/${id}/`);
                    fetchData();
                    showNotification(t('common.delete') + " success", "success");
                } catch {
                    showNotification(t('admin.alerts.delete_staff_fail'), "error");
                }
                setConfirmConfig(prev => ({ ...prev, isOpen: false }));
            },
            onCancel: () => setConfirmConfig(prev => ({ ...prev, isOpen: false }))
        });
    };

    const handleUpdateProfile = async (e) => {
        e.preventDefault();
        try {
            const data = { ...profileFormData };
            // Clean up password fields if not changing password
            if (!showPasswordFields) {
                delete data.password;
                delete data.current_password;
                delete data.confirm_password;
            } else {
                if (data.password !== data.confirm_password) {
                    showNotification("New passwords do not match!", "error");
                    return;
                }
                if (!data.current_password) {
                    showNotification("Current password is required to change password!", "error");
                    return;
                }
            }

            const res = await api.patch('core/me/', data);
            setCurrentUser(res.data);
            setShowProfileModal(false);
            setShowPasswordFields(false);
            showNotification("Profile updated successfully", "success");
        } catch (err) {
            console.error(err);
            const errorMsg = err.response?.data?.current_password?.[0] ||
                err.response?.data?.confirm_password?.[0] ||
                err.response?.data?.password?.[0] ||
                "Failed to update profile";
            showNotification(errorMsg, "error");
        }
    };

    // --- MODAL OPENERS ---
    const openModal = (item = null) => {
        setEditingItem(item);
        if (item) {
            setFormData({
                name: item.name,
                name_am: item.name_am || '',
                name_om: item.name_om || '',
                description: item.description || '',
                description_am: item.description_am || '',
                description_om: item.description_om || '',
                price: item.price,
                category: item.category,
                is_available: item.is_available,
                image: null
            });
        } else {
            setFormData({
                name: '',
                name_am: '',
                name_om: '',
                description: '',
                description_am: '',
                description_om: '',
                price: '',
                category: categories[0]?.id || '',
                image: null,
                is_available: true
            });
        }
        setShowModal(true);
    };
    const openCategoryModal = (cat = null) => {
        setEditingCategory(cat);
        setCategoryFormData(cat ? { ...cat, image: null } : { name: '', name_am: '', name_om: '', description: '', description_am: '', description_om: '', image: null });
        setShowCategoryModal(true);
    };
    const openStaffModal = (member = null) => {
        setEditingStaff(member);
        setStaffFormData(member ? { ...member, password: '', role_input: member.role } : { username: '', password: '', role_input: 'ADMIN', cafe: cafes[0]?.id || '' });
        setShowStaffModal(true);
    };
    const openProfileModal = () => {
        setProfileFormData({
            username: currentUser.username || '',
            email: currentUser.email || '',
            first_name: currentUser.first_name || '',
            last_name: currentUser.last_name || '',
            phone_number: currentUser.phone_number || '',
            password: '',
            current_password: '',
            confirm_password: ''
        });
        setShowPasswordFields(false);
        setShowProfileModal(true);
    };


    if (loading) return <div className="flex justify-center items-center h-screen bg-gray-100"><div className="animate-spin rounded-full h-16 w-16 border-t-2 border-gold"></div></div>;

    return (
        <div className="flex min-h-screen bg-gray-100 selection:bg-gold selection:text-white font-sans">

            {/* Mobile Sidebar Overlay */}
            {isMobileMenuOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-40 lg:hidden"
                    onClick={() => setIsMobileMenuOpen(false)}
                />
            )}

            {/* Sidebar (Desktop + Mobile Drawer) */}
            <aside className={`w-72 bg-white border-r border-gray-200 fixed inset-y-0 left-0 z-50 flex flex-col transition-transform duration-300 lg:translate-x-0 ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'} lg:flex`}>
                <div className="shrink-0 p-6 border-b border-gray-100 flex justify-between items-start bg-white z-10">
                    <div className="flex items-center gap-3">
                        {/* Logo/Icon is currently hidden based on your request */}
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

                    {/* Close button for Mobile Drawer */}

                </div>

                <nav className="flex-1 p-6 space-y-2 overflow-y-auto custom-scrollbar">
                    {/* DASHBOARD */}
                    <button onClick={() => { setActiveTab('dashboard'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all ${activeTab === 'dashboard' ? 'bg-gray-900 text-white shadow-lg shadow-gray-200' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                        <BarChart3 size={18} /> <span className="flex-1 text-left">{t('nav.dashboard')}</span>
                    </button>
                    {/* LIVE ORDERS */}
                    <button onClick={() => { setActiveTab('orders'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all ${activeTab === 'orders' ? 'bg-gray-900 text-white shadow-lg shadow-gray-200' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                        <ClipboardList size={18} /> <span className="flex-1 text-left">{t('nav.orders', { defaultValue: 'Live orders' })}</span>
                    </button>


                    {/* MENU & CATEGORIES DROPDOWN */}
                    {(currentUser?.role === 'ADMIN' || currentUser?.role === 'KITCHEN') && (
                        <>
                            <div className="space-y-1 pt-2">
                                <button onClick={() => setIsMenuOpen(!isMenuOpen)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all ${['menu'].includes(activeTab) ? 'text-gray-900 bg-gray-50' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                                    <LayoutGrid size={18} /> <span className="flex-1 text-left">{t('admin.tabs.menu')}</span>
                                    {isMenuOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                </button>

                                {isMenuOpen && (
                                    <div className="pl-11 space-y-1 relative">
                                        {/* <div className="absolute left-6 top-2 bottom-2 w-px bg-gray-200"></div> */}
                                        <button onClick={() => { setActiveTab('menu'); setSelectedCategoryFilter('all'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-2 px-0 py-2 font-bold text-[10px] uppercase tracking-wider transition-all ${activeTab === 'menu' && selectedCategoryFilter === 'all' ? 'text-gold' : 'text-gray-400 hover:text-gray-900'}`}>
                                            {/* <span className={`w-1.5 h-1.5 rounded-full ${activeTab === 'menu' && selectedCategoryFilter === 'all' ? 'bg-gold' : 'bg-gray-300'}`}></span> {t('common.all_items')} */}
                                        </button>

                                        {/* DYNAMIC CATEGORY LIST */}
                                        {categories.map(cat => (
                                            <button key={cat.id} onClick={() => { setActiveTab('menu'); setSelectedCategoryFilter(cat.id); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-2 px-0 py-2 font-bold text-[10px] uppercase tracking-wider transition-all ${activeTab === 'menu' && selectedCategoryFilter === cat.id ? 'text-gold' : 'text-gray-400 hover:text-gray-900'}`}>
                                                <span className={`w-1.5 h-1.5 rounded-full ${activeTab === 'menu' && selectedCategoryFilter === cat.id ? 'bg-gold' : 'bg-gray-300'}`}></span> {getLocalizedValue(cat, 'name')}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* CATEGORIES - Moved outside dropdown */}
                            <button onClick={() => { setActiveTab('categories'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all ${activeTab === 'categories' ? 'bg-gray-900 text-white shadow-lg shadow-gray-200' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                                <Layers size={18} /> <span className="flex-1 text-left">{t('admin.tabs.categories')}</span>
                            </button>

                            <button onClick={() => { setActiveTab('carambole'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all ${activeTab === 'carambole' ? 'bg-gray-900 text-white shadow-lg shadow-gray-200' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                                <Package size={18} /> <span className="flex-1 text-left">{t('admin.tabs.carambole')}</span>
                            </button>
                        </>
                    )}

                    {/* REVIEWS */}
                    {(currentUser?.role === 'ADMIN' || currentUser?.role === 'KITCHEN') && (
                        <>
                            <div className="pt-2"></div>
                            <button onClick={() => { setActiveTab('reviews'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all ${activeTab === 'reviews' ? 'bg-gray-900 text-white shadow-lg shadow-gray-200' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                                <Star size={18} /> <span className="flex-1 text-left">{t('nav.review')}</span>
                            </button>
                        </>
                    )}

                    {/* QR CODE */}
                    {currentUser?.role === 'ADMIN' && (
                        <>
                            <div className="pt-2"></div>
                            <button onClick={() => { setActiveTab('qr'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all ${activeTab === 'qr' ? 'bg-gray-900 text-white shadow-lg shadow-gray-200' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                                <QrCode size={18} /> <span className="flex-1 text-left">{t('admin.tabs.qr')}</span>
                            </button>
                        </>
                    )}
                </nav>

                <div className="p-6 border-t border-gray-100 space-y-4">
                    {/* Language Selector in Sidebar (Visible on all, helpful for mobile) */}
                    <div className="flex items-center bg-gray-50 px-4 py-3 rounded-xl border border-gray-100 lg:hidden">
                        <Globe size={16} className="text-gray-400 mr-3" />
                        <select
                            onChange={(e) => { changeLanguage(e.target.value); setIsMobileMenuOpen(false); }}
                            value={i18n.language}
                            className="bg-transparent text-[11px] font-black uppercase text-gray-900 outline-none cursor-pointer tracking-widest flex-1"
                        >
                            <option value="en">{t('languages.en')} (EN)</option>
                            <option value="om">{t('languages.om')} (OM)</option>
                            <option value="am">{t('languages.am')} (AM)</option>
                        </select>
                    </div>

                    <button onClick={() => { openProfileModal(); setIsMobileMenuOpen(false); }} className="flex items-center gap-3 w-full p-3 rounded-xl  hover:bg-gray-50 transition-all group text-left">
                        <div className="w-9 h-9 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400 group-hover:text-gold group-hover:bg-white border border-transparent group-hover:border-gray-100 transition-all">
                            <Settings size={16} />
                        </div>
                        <div className="flex-1 overflow-hidden">
                            <p className="text-gray-900 font-bold text-xs truncate">{currentUser?.username}</p>
                            <p className="text-[9px] text-gray-400 font-black uppercase tracking-widest">{currentUser?.role}</p>
                        </div>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 flex flex-col min-w-0 w-full lg:ml-72 transition-all duration-300">
                {/* Top Navbar */}
                <header className="bg-[#E89315] py-3 px-4 lg:py-4 lg:px-8 border-b border-gray-200 flex items-center justify-between sticky top-0 z-20">
                    <div className="lg:hidden flex items-center gap-4">
                        <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="p-2 text-white rounded-md hover:bg-[#E89315]/80 transition-colors">
                            {isMobileMenuOpen ? <X size={24} /> : <MenuIcon size={24} />}
                        </button>
                        <h1 className="text-lg font-black text-white tracking-tighter uppercase">{t('admin.hub')}</h1>
                    </div>

                    <div className="hidden lg:block">
                        {isDemoUser && (
                            <span className="inline-flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold text-[#B86E00]">
                                <Lock size={12} /> Demo mode: explore freely. Menu text, staff and settings are locked.
                            </span>
                        )}
                        {/* <h2 className="text-lg font-black text-gray-900 tracking-tighter uppercase">
                            {activeTab === 'menu' && selectedCategoryFilter !== 'all'
                                ? getLocalizedValue(categories.find(c => c.id === selectedCategoryFilter), 'name')
                                : activeTab === 'categories'
                                    ? t('admin.tabs.categories')
                                    : t(`nav.${activeTab}`)}
                        </h2> */}
                    </div>

                    <div className="flex items-center space-x-3 lg:space-x-6">
                        <div className="flex items-center bg-white px-2.5 py-1.5 rounded-lg border border-gray-100">
                            <Globe size={14} className="text-[#E89315] mr-2" />
                            <select onChange={(e) => changeLanguage(e.target.value)} value={i18n.language} className="bg-transparent text-[10px] font-black uppercase text-[#E89315] outline-none cursor-pointer tracking-widest">
                                <option value="en">EN</option>
                                <option value="om">OM</option>
                                <option value="am">AM</option>
                            </select>
                        </div>
                        <button onClick={signout} className="flex items-center gap-2 text-white hover:text-red-500 transition-colors" title={t('auth.logout')}>
                            <LogOut size={18} strokeWidth={2.5} />
                        </button>
                    </div>
                </header>



                {/* CONTENT AREA */}
                <div className="p-6 lg:p-10 pb-24">

                    {/* --- LIVE ORDERS BOARD --- */}
                    {activeTab === 'orders' && <OrdersBoard />}

                    {/* --- DASHBOARD ANALYTICS --- */}
                    {activeTab === 'dashboard' && (
                        <div className="space-y-8 animate-fade-in text-gray-900">
                            {/* Stats Cards - STANDARD LIGHT MODE */}
                            <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('categories')}
                                    className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#E89315]/30"
                                >
                                    <div className="flex justify-between items-start mb-4 relative z-10">
                                        <div className="p-3 bg-green-50 rounded-lg text-green-600 border border-green-100"><Layers size={20} /></div>
                                    </div>
                                    <h3 className="text-gray-400 text-[10px] font-black uppercase tracking-widest">{t('admin.tabs.categories')}</h3>
                                    <p className="text-2xl font-black text-gray-900 tracking-tight mt-1">{categories.length}</p>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedCategoryFilter('all');
                                        setActiveTab('menu');
                                    }}
                                    className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#E89315]/30"
                                >
                                    <div className="flex justify-between items-start mb-4 relative z-10">
                                        <div className="p-3 bg-blue-50 rounded-lg text-blue-600 border border-blue-100"><Coffee size={20} /></div>
                                    </div>
                                    <h3 className="text-gray-400 text-[10px] font-black uppercase tracking-widest">{t('admin.menu.inventory')}</h3>
                                    <p className="text-2xl font-black text-gray-900 tracking-tight mt-1">{items.length}</p>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedCategoryFilter('all');
                                        setActiveTab('menu');
                                    }}
                                    className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#E89315]/30"
                                >
                                    <div className="flex justify-between items-start mb-4 relative z-10">
                                        <div className="p-3 bg-purple-50 rounded-lg text-purple-600 border border-purple-100"><Star size={20} /></div>
                                    </div>
                                    <h3 className="text-gray-400 text-[10px] font-black uppercase tracking-widest">{t('admin.analytics.menu_visibility')}</h3>
                                    <p className="text-2xl font-black text-gray-900 tracking-tight mt-1">{items.filter(i => i.is_available).length}</p>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('qr')}
                                    className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#E89315]/30"
                                >
                                    <div className="flex justify-between items-start mb-4 relative z-10">
                                        <div className="p-3 bg-gold/10 rounded-lg text-gold border border-gold/20"><QrCode size={20} /></div>
                                    </div>
                                    <h3 className="text-gray-400 text-[10px] font-black uppercase tracking-widest">{t('admin.qr.title')}</h3>
                                    {/* <p className="text-2xl font-black text-gray-900 tracking-tight mt-1">{t('common.portal')}</p> */}
                                </button>
                            </div>

                            {/* Inventory Insights Row */}
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                {/* Category Distribution (Donut Chart) */}
                                <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-gray-100 shadow-sm flex flex-col">
                                    <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight mb-6">{t('admin.analytics.category_distribution')}</h3>
                                    <div className="flex-1 min-h-[300px] relative">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <RechartsPieChart>
                                                <RechartsPie
                                                    data={inventoryAnalytics.itemDistribution}
                                                    cx="50%"
                                                    cy="50%"
                                                    innerRadius={80}
                                                    outerRadius={110}
                                                    paddingAngle={5}
                                                    dataKey="count"
                                                >
                                                    {inventoryAnalytics.itemDistribution.map((entry, index) => (
                                                        <RechartsCell key={`cell-${index}`} fill={categoryColors[index % categoryColors.length]} strokeWidth={0} />
                                                    ))}
                                                </RechartsPie>
                                                <RechartsTooltip
                                                    contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', border: 'none', color: '#1f2937', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                                                    itemStyle={{ color: '#1f2937', fontSize: '12px', fontWeight: 'bold' }}
                                                />
                                                <Legend
                                                    verticalAlign="middle"
                                                    align="right"
                                                    layout="vertical"
                                                    iconType="circle"
                                                    iconSize={8}
                                                    wrapperStyle={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 'bold', color: '#9ca3af' }}
                                                />
                                            </RechartsPieChart>
                                        </ResponsiveContainer>
                                        {/* Center Text */}
                                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                            <span className="text-xl font-black text-gray-900">{inventoryAnalytics.totalItems}</span>
                                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest mt-1">{t('admin.menu.inventory')}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Menu Visibility Status */}
                                <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
                                    <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight mb-2">{t('admin.analytics.menu_visibility')}</h3>
                                    <p className="text-gray-400 text-xs font-bold mb-8">{t('admin.analytics.live_vs_hidden')}</p>

                                    <div className="space-y-8">
                                        <div>
                                            <div className="flex justify-between items-end mb-2">
                                                <span className="text-xs font-black text-gray-400 uppercase tracking-widest">{t('admin.menu.live')}</span>
                                                <span className="text-xl font-black text-green-500">{inventoryAnalytics.liveCount}</span>
                                            </div>
                                            <div className="h-4 bg-gray-50 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-green-500 rounded-full transition-all duration-1000 ease-out"
                                                    style={{ width: `${(inventoryAnalytics.liveCount / inventoryAnalytics.totalItems) * 100}%` }}
                                                ></div>
                                            </div>
                                        </div>

                                        <div>
                                            <div className="flex justify-between items-end mb-2">
                                                <span className="text-xs font-black text-gray-400 uppercase tracking-widest">{t('admin.menu.hidden')}</span>
                                                <span className="text-xl font-black text-gray-400">{inventoryAnalytics.hiddenCount}</span>
                                            </div>
                                            <div className="h-4 bg-gray-50 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-gray-300 rounded-full transition-all duration-1000 ease-out"
                                                    style={{ width: `${(inventoryAnalytics.hiddenCount / inventoryAnalytics.totalItems) * 100}%` }}
                                                ></div>
                                            </div>
                                        </div>

                                        <div className="p-4 bg-gray-50 rounded-xl border border-gray-100 mt-8">
                                            <div className="flex gap-3">
                                                <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center text-gold shadow-sm">
                                                    <CheckCircle size={20} />
                                                </div>
                                                <div>
                                                    <h4 className="text-xs font-black text-gray-900 uppercase">{t('admin.analytics.system_status')}</h4>
                                                    <p className="text-[10px] text-gray-400 font-bold mt-0.5">{t('admin.analytics.sync_active')}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* QR CONCIERGE VIEW - SINGLE POSTER REDESIGN */}
                    {
                        activeTab === 'qr' && (
                            <div className="flex flex-col items-center animate-fade-in pb-20">
                                {/* Controls */}
                                <div className="w-full max-w-2xl flex flex-col md:flex-row justify-between items-center gap-4 mb-10">
                                    {/* <div>
                                        <h2 className="text-2xl font-black text-gray-900 tracking-tighter uppercase">{t('admin.qr.poster_title')}</h2>
                                        <p className="text-gray-400 text-xs font-bold mt-1 uppercase tracking-widest">{t('admin.qr.poster_subtitle')}</p>
                                    </div> */}
                                    <button onClick={() => window.print()} className="flex items-center gap-2 px-8 py-4 bg-gray-900 text-white rounded-.5xl font-black text-xs uppercase tracking-widest hover:bg-black transition-all shadow-xl shadow-gray-200 shrink-0">
                                        <Download size={16} /> {t('admin.qr.generate')}
                                    </button>
                                </div>



                                {/* The Poster (Printable Area) */}

                                <div className="bg-white w-full max-w-sm md:max-w-md aspect-[3/4] rounded-[.5rem] border border-gray-100 shadow-2xl relative overflow-hidden flex flex-col items-center justify-between p-12 text-center print:shadow-none print:border-none print:w-full print:h-screen print:rounded-none group hover:scale-[1.02] transition-transform duration-500">
                                    {/* Decorative Background Elements */}
                                    <div className="absolute top-0 right-0 w-64 h-64 bg-gold/5 blur-[80px] rounded-full -translate-y-1/2 translate-x-1/2"></div>
                                    <div className="absolute bottom-0 left-0 w-64 h-64 bg-black/5 blur-[80px] rounded-full translate-y-1/2 -translate-x-1/2"></div>
                                    <div className="absolute inset-0 border-[1.5rem] border-white/50 pointer-events-none rounded-[3rem] z-20"></div>

                                    {/* Header */}
                                    <div className="relative z-10 space-y-6 flex flex-col items-center">
                                        {/* <div className="w-24 h-24 bg-black/[0.03] rounded-3xl flex items-center justify-center border border-black/[0.05] shadow-sm">
                                            <Coffee size={40} className="text-gold" />
                                        </div> */}
                                        <div>
                                            <h3 className="text-xl font-black text-gray-900 tracking-tighter uppercase mb-2 leading-none">
                                                {t('nav.brand_part1')}<span className="text-[#E89315]">{t('nav.brand_part2')}</span>
                                            </h3>
                                            <div className="flex items-center justify-center gap-3">
                                                <div className="h-[1px] w-8 bg-gray-200"></div>
                                                <p className="text-[10px] mb-2 text-[#E89315] font-bold tracking-[0.5em]">{t('admin.qr.poster_subtitle')}</p>
                                                <div className="h-[1px] w-8 bg-gray-200"></div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* QR Code Area */}
                                    <div className="relative z-10 p-6 bg-white rounded-[0.5rem] shadow-inner group-hover:border-gold/50 transition-colors duration-500">
                                        <QRCodeSVG
                                            value={`${window.location.origin}/?cafe=${currentUser?.cafe_id || 1}`}
                                            size={200}
                                            level="H"
                                            includeMargin={true}
                                            className="rounded-xl text-[#E89315] border-4 border-gray-100 bg-white p-2 shadow-lg"
                                        />
                                    </div>

                                    {/* Footer Call to Action */}
                                    <div className="relative z-10 space-y-6 w-full">
                                        <div>
                                            <h4 className="text-l font-black text-gray-900  tracking-tight mb-2">{t('admin.qr.poster_instruction')}</h4>
                                            {/* <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">{t('admin.qr.desc')}</p> */}
                                        </div>

                                        {/* <div className="w-full h-px bg-gradient-to-r from-transparent via-gray-200 to-transparent"></div> */}

                                        <div className="flex items-center justify-center gap-2 text-[#E89315] opacity-80">
                                            <Star size={14} fill="currentColor" />
                                            <Star size={14} fill="currentColor" />
                                            <Star size={14} fill="currentColor" />
                                            <Star size={14} fill="currentColor" />
                                            <Star size={14} fill="currentColor" />
                                        </div>
                                    </div>
                                </div>



                            </div>
                        )
                    }

                    {activeTab === 'carambole' && (
                        <div className="space-y-6 animate-fade-in">
                            <div className="bg-white rounded-[1rem] border border-gray-100 p-6 lg:p-8 shadow-sm">
                                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                                    <div>
                                        <h2 className="text-2xl font-black text-[#E89315] tracking-tighter ">{t('admin.carambole.title')}</h2>
                                        <p className="text-xs text-gray-500 font-bold mt-1">{t('admin.carambole.subtitle')}</p>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <select
                                            value={caramboleTableFilter}
                                            onChange={(event) => setCaramboleTableFilter(event.target.value)}
                                            className="bg-gray-50 border border-gray-200 cursor-pointer rounded-xl px-3 py-2 text-xs font-bold text-gray-800"
                                        >
                                            <option value="all">{t('admin.carambole.filters.all_tables')}</option>
                                            {caramboleTables.map((table) => (
                                                <option key={table.uuid} value={table.code}>
                                                    {table.code}
                                                </option>
                                            ))}
                                        </select>
                                        <button
                                            type="button"
                                            onClick={() => fetchCaramboleData({ showLoader: true })}
                                            className="px-4 py-2 rounded-xl bg-gray-900 cursor-pointer text-white text-xs font-black uppercase tracking-wider"
                                        >
                                            {caramboleRefreshing ? t('admin.carambole.actions.refreshing') : t('admin.carambole.actions.refresh')}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {caramboleLoading ? (
                                <div className="bg-white rounded-[0.5rem] border border-gray-100 p-8 text-center text-sm font-semibold text-gray-500">
                                    {t('admin.carambole.loading')}
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
                                    <section className="xl:col-span-2 bg-white rounded-[0.5rem] border border-gray-100 p-6 shadow-sm space-y-4">
                                        <h3 className="text-lg font-black text-center text-[#E89315] uppercase tracking-tight">{t('admin.carambole.rates_title')}</h3>
                                        <form onSubmit={handleSaveCaramboleRate} className="space-y-3">
                                            <div className="grid grid-cols-2 gap-3">
                                                <input
                                                    type="number"
                                                    min={1}
                                                    step={1}
                                                    value={rateFormData.duration_minutes}
                                                    onChange={(event) => setRateFormData((prev) => ({ ...prev, duration_minutes: event.target.value }))}
                                                    placeholder={t('admin.carambole.labels.duration')}
                                                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm font-bold"
                                                />
                                                <input
                                                    type="number"
                                                    min={0.01}
                                                    step={0.01}
                                                    value={rateFormData.price}
                                                    onChange={(event) => setRateFormData((prev) => ({ ...prev, price: event.target.value }))}
                                                    placeholder={t('admin.carambole.labels.price')}
                                                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm font-bold"
                                                />
                                            </div>
                                            <label className="flex items-center gap-2 text-xs  font-bold text-gray-700">
                                                <input
                                                    type="checkbox"
                                                    checked={Boolean(rateFormData.is_active)}
                                                    onChange={(event) => setRateFormData((prev) => ({ ...prev, is_active: event.target.checked }))}
                                                    className="accent-[#E89315]"
                                                />
                                                {t('admin.carambole.labels.rate_active')}
                                            </label>
                                            <div className="flex gap-2">
                                                <button type="submit" className="flex-1 px-3 py-2 cursor-pointer rounded-xl bg-[#E89315] text-white text-xs font-black uppercase tracking-wider">
                                                    {rateFormData.id ? t('admin.carambole.actions.update_rate') : t('admin.carambole.actions.add_rate')}
                                                </button>
                                                {rateFormData.id && (
                                                    <button
                                                        type="button"
                                                        onClick={clearRateForm}
                                                        className="px-3 py-2 rounded-xl  border border-gray-200 text-xs font-black uppercase tracking-wider text-gray-700"
                                                    >
                                                        {t('common.cancel')}
                                                    </button>
                                                )}
                                            </div>
                                        </form>

                                        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                                            {caramboleRates.length ? caramboleRates.map((rate) => (
                                                <div key={rate.id} className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-2 flex items-center justify-between">
                                                    <div>
                                                        <p className="text-sm font-black text-gray-900">{rate.duration_minutes} {t('playground.minutes_label')}</p>
                                                        <p className="text-xs font-bold text-gray-600">{rate.price} {t('playground.currency')}</p>
                                                        <p className={`text-[10px] font-black uppercase ${rate.is_active ? 'text-green-600' : 'text-gray-400'}`}>
                                                            {rate.is_active ? t('admin.menu.live') : t('admin.menu.hidden')}
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <button onClick={() => handleEditCaramboleRate(rate)} className="text-xs cursor-pointer font-black text-gray-700">
                                                            {t('common.edit')}
                                                        </button>
                                                        <button onClick={() => handleDeleteCaramboleRate(rate)} className="text-xs cursor-pointer font-black text-red-500">
                                                            {t('common.delete')}
                                                        </button>
                                                    </div>
                                                </div>
                                            )) : (
                                                <p className="text-sm font-semibold text-gray-500">{t('admin.carambole.empty_rates')}</p>
                                            )}
                                        </div>
                                    </section>

                                    <section className="xl:col-span-3 bg-white rounded-[0.5rem] border border-gray-100 p-6 shadow-sm">
                                        <div className="flex items-center justify-between">
                                            <h3 className="text-lg font-black text-[#E89315] uppercase tracking-tight">{t('admin.carambole.orders_title')}</h3>
                                            <span className="text-xs font-bold text-[#E89315]">
                                                {t('admin.carambole.labels.live_count', { count: filteredCaramboleSessions.length })}
                                            </span>
                                        </div>
                                        <div className="mt-4 space-y-3 max-h-[560px] overflow-y-auto pr-1">
                                            {filteredCaramboleSessions.length ? filteredCaramboleSessions.map((session) => {
                                                const targetTime = session.status === 'active' ? session.end_time : session.start_time;
                                                const remainingMs = Math.max(0, (toTimestamp(targetTime) || 0) - caramboleNowMs);
                                                return (
                                                    <div key={session.uuid} className="rounded-2xl border border-gray-100 bg-[#fffdf9] p-4">
                                                        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                                                            <div>
                                                                <p className="text-sm font-black text-gray-900">
                                                                    {session.customer_name || t('admin.carambole.labels.guest')}
                                                                </p>
                                                                <p className="text-xs font-bold text-gray-600 mt-1">
                                                                    {t('admin.carambole.labels.table')}: {session.table_code} · {session.duration_minutes} {t('playground.minutes_label')}
                                                                </p>
                                                                {session.status === 'queued' && (
                                                                    <p className="text-xs font-bold text-blue-600">
                                                                        #{session.queue_position || 0}
                                                                    </p>
                                                                )}
                                                                <p className="text-xs text-gray-500 mt-1">
                                                                    {t('admin.carambole.labels.start')}: {formatDateTime(session.start_time)}
                                                                </p>
                                                                <p className="text-xs text-gray-500">
                                                                    {t('admin.carambole.labels.end')}: {formatDateTime(session.end_time)}
                                                                </p>
                                                                <p className={`text-xs font-black mt-2 ${session.status === 'active' ? 'text-[#E89315]' : 'text-blue-600'}`}>
                                                                    {session.status === 'active'
                                                                        ? t('admin.carambole.labels.ends_in', { countdown: formatCountdown(remainingMs) })
                                                                        : t('admin.carambole.labels.starts_in', { countdown: formatCountdown(remainingMs) })}
                                                                </p>
                                                            </div>
                                                            <div className="flex flex-col items-start md:items-end gap-2">
                                                                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${session.status === 'active' ? 'bg-[#E89315]/15 text-[#E89315]' : 'bg-blue-50 text-blue-600'}`}>
                                                                    {session.status}
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleCancelCaramboleOrder(session)}
                                                                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl cursor-pointer bg-red-50 text-red-600 text-[10px] font-black uppercase tracking-wider border border-red-100"
                                                                >
                                                                    <XCircle size={14} />
                                                                    {t('admin.carambole.actions.cancel_order')}
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            }) : (
                                                <p className="text-sm font-semibold text-gray-500">{t('admin.carambole.empty_orders')}</p>
                                            )}
                                        </div>
                                    </section>
                                </div>
                            )}
                        </div>
                    )}


                    {/* MENU VIEW (With filtering) */}
                    {/* MENU VIEW */}
                    {
                        activeTab === 'menu' && (
                            <>
                                {/* MOBILE VIEW (Stack of Cards) */}
                                <div className="lg:hidden space-y-6">
                                    <div className="flex flex-col gap-4">
                                        <div className="flex justify-between items-center bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                                            <div>
                                                <h2 className="text-xl font-black text-gray-900 tracking-tighter uppercase">{t('admin.menu.inventory')}</h2>
                                                {selectedCategoryFilter !== 'all' && (
                                                    <div className="mt-2 text-[10px] font-bold bg-gray-100 text-gray-500 px-2 py-1 rounded-md uppercase tracking-wide inline-block">
                                                        {getLocalizedValue(categories.find(c => c.id === selectedCategoryFilter), 'name')}
                                                    </div>
                                                )}
                                            </div>
                                            {currentUser?.role === 'ADMIN' && (
                                                <button onClick={() => openModal()} className="w-10 h-10 bg-gray-900 text-white rounded-xl flex items-center justify-center shadow-lg shadow-gray-200">
                                                    <Plus size={20} />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        {items.filter(item => selectedCategoryFilter === 'all' || item.category === selectedCategoryFilter).map((item) => (
                                            <div key={item.id} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col gap-4">
                                                <div className="flex gap-4">
                                                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-gray-50 flex-shrink-0 border border-gray-100 flex items-center justify-center">
                                                        {item.image ? (
                                                            <img src={item.image} className="w-full h-full object-cover" alt="" />
                                                        ) : (
                                                            <Coffee className="text-gray-200" size={24} />
                                                        )}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex justify-between items-start mb-1">
                                                            <h3 className="text-base font-black text-gray-900 uppercase tracking-tight line-clamp-2 leading-tight">{getLocalizedValue(item, 'name')}</h3>
                                                            <span className="text-lg font-black text-gold tracking-tighter ml-2">{t('playground.currency')} {item.price}</span>
                                                        </div>
                                                        <div className="inline-block px-2 py-0.5 bg-gray-50 rounded-lg text-[9px] font-bold text-gray-400 uppercase tracking-widest border border-gray-100">
                                                            {getLocalizedValue(categories.find(c => c.id === item.category), 'name') || t('common.misc')}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between pt-3 border-t border-gray-50">
                                                    <button
                                                        onClick={() => toggleItemAvailability(item)}
                                                        className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest border transition-all ${item.is_available ? 'text-green-600 border-green-100 bg-green-50' : 'text-red-500 border-red-100 bg-red-50'}`}
                                                    >
                                                        {item.is_available ? t('admin.menu.live') : t('admin.menu.hidden')}
                                                    </button>

                                                    {currentUser?.role === 'ADMIN' && (
                                                        <div className="flex items-center gap-2">
                                                            <button onClick={() => openModal(item)} className="p-2 text-gray-400 hover:text-gray-900 bg-gray-50 hover:bg-gray-100 rounded-lg transition-all border border-transparent hover:border-gray-100">
                                                                <Edit size={16} />
                                                            </button>
                                                            <button onClick={() => handleDeleteItem(item.id)} className="p-2 text-gray-400 hover:text-red-500 bg-gray-50 hover:bg-red-50 rounded-lg transition-all border border-transparent hover:border-red-100">
                                                                <Trash2 size={16} />
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* DESKTOP VIEW (Original Card Table) */}
                                <div className="hidden lg:block bg-white rounded-[0.5rem] border border-gray-100 overflow-hidden shadow-sm">
                                    <div className="p-10 flex flex-col md:flex-row justify-between items-center gap-6 border-b border-gray-100">
                                        <div>
                                            <h2 className="text-2xl font-black text-[#E89315] tracking-tighter uppercase">{t('admin.menu.inventory')}</h2>
                                            {selectedCategoryFilter !== 'all' && (
                                                <div className="flex items-center gap-2 mt-2">
                                                    <span className="text-[10px] font-bold bg-gray-100 text-gray-500 px-2 py-1 rounded-md uppercase tracking-wide">
                                                        {getLocalizedValue(categories.find(c => c.id === selectedCategoryFilter), 'name')}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                        {currentUser?.role === 'ADMIN' && (
                                            <button onClick={() => openModal()} className="px-8 py-4 bg-[#E89315] text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-black transition-all shadow-lg shadow-gray-200">
                                                + {t('admin.menu.add')}
                                            </button>
                                        )}
                                    </div>


                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left">
                                            <thead className="bg-gray-50">
                                                <tr>
                                                    <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">{t('admin.menu.table.item')}</th>
                                                    <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">{t('admin.menu.table.value')}</th>
                                                    <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">{t('admin.menu.table.actions')}</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                                {items.filter(item => selectedCategoryFilter === 'all' || item.category === selectedCategoryFilter).map((item) => (
                                                    <tr key={item.id} className="hover:bg-gray-50 transition-colors group">
                                                        <td className="px-8 py-6">
                                                            <div className="flex items-center space-x-6">
                                                                <div className="w-16 h-16 rounded-2xl overflow-hidden border border-gray-100 group-hover:border-gold transition-all shadow-sm flex-shrink-0 flex items-center justify-center bg-gray-50">
                                                                    {item.image ? (
                                                                        <img src={item.image} className="w-full h-full object-cover" alt="" />
                                                                    ) : (
                                                                        <Coffee className="text-gray-200" size={20} />
                                                                    )}
                                                                </div>
                                                                <div>
                                                                    <div className="text-lg font-black text-gray-900 uppercase tracking-tight">{getLocalizedValue(item, 'name')}</div>
                                                                    <div className="px-2 py-0.5 mt-1 inline-block bg-white rounded-lg border border-gray-100 text-[8px] font-black text-gray-400 uppercase tracking-widest">
                                                                        {getLocalizedValue(categories.find(c => c.id === item.category), 'name')?.toUpperCase() || t('common.misc')}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-8 py-6">
                                                            <div className="text-xl font-black text-gold tracking-tighter">{t('playground.currency')} {item.price}</div>
                                                            <button
                                                                onClick={() => toggleItemAvailability(item)}
                                                                className={`text-[10px] font-black uppercase mt-1 px-2 py-0.5 rounded-lg border transition-all ${item.is_available ? 'text-green-600 border-green-100 bg-green-50 hover:bg-green-100' : 'text-red-500 border-red-100 bg-red-50 hover:bg-red-100'}`}
                                                            >
                                                                {item.is_available ? t('admin.menu.live') : t('admin.menu.hidden')}
                                                            </button>
                                                        </td>
                                                        <td className="px-8 py-6 text-right space-x-4">
                                                            {currentUser?.role === 'ADMIN' ? (
                                                                <>
                                                                    <button onClick={() => openModal(item)} className="text-gray-400 cursor-pointer hover:text-gray-900 transition-colors"><Edit size={18} /></button>
                                                                    <button onClick={() => handleDeleteItem(item.id)} className="text-gray-400 cursor-pointer hover:text-red-500 transition-colors"><Trash2 size={18} /></button>
                                                                </>
                                                            ) : <span className="text-gray-300 font-black text-[10px] uppercase tracking-widest">{t('admin.menu.readonly')}</span>}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </>
                        )
                    }

                    {/* CATEGORIES VIEW */}
                    {/* CATEGORIES VIEW */}
                    {
                        activeTab === 'categories' && (
                            <>
                                {/* MOBILE VIEW (Stack of Cards) */}
                                <div className="lg:hidden space-y-6">
                                    <div className="flex flex-col gap-4">
                                        <div className="flex justify-between items-center bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                                            <h2 className="text-xl font-black text-gray-900 tracking-tighter uppercase">{t('admin.tabs.categories')}</h2>
                                            {currentUser?.role === 'ADMIN' && (
                                                <button onClick={() => openCategoryModal()} className="w-10 h-10 bg-gray-900 text-white rounded-xl flex items-center justify-center shadow-lg shadow-gray-200">
                                                    <Plus size={20} />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        {categories.map((cat) => (
                                            <div key={cat.id} className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex flex-col gap-4">
                                                <div className="flex gap-4">
                                                    <div className="w-16 h-16 rounded-xl bg-gray-100 overflow-hidden shrink-0 border border-gray-100 flex items-center justify-center">
                                                        {cat.image ? (
                                                            <img src={cat.image} className="w-full h-full object-cover" alt="" />
                                                        ) : (
                                                            <Layers className="text-gray-300" size={20} />
                                                        )}
                                                    </div>
                                                    <div className="flex-1">
                                                        <h3 className="text-base font-black text-gray-900 uppercase tracking-tight">{getLocalizedValue(cat, 'name')}</h3>
                                                        <p className="text-[10px] text-gray-400 font-bold line-clamp-2 mt-1">{getLocalizedValue(cat, 'description') || t('home.no_desc')}</p>
                                                    </div>
                                                </div>

                                                {currentUser?.role === 'ADMIN' && (
                                                    <div className="flex items-center justify-end border-t border-gray-50 pt-3 gap-2">
                                                        <button onClick={() => openCategoryModal(cat)} className="p-2 bg-gray-50 hover:bg-gray-100 cursor-pointer rounded-lg text-gray-400 hover:text-gray-900 transition-all">
                                                            <Edit size={16} />
                                                        </button>
                                                        <button onClick={() => handleDeleteCategory(cat.id)} className="p-2 bg-red-50 cursor-pointer hover:bg-red-100 rounded-lg text-red-400 hover:text-red-500 transition-all">
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* DESKTOP VIEW (Original Card Table) */}
                                <div className="hidden lg:block bg-white rounded-[.5rem] border border-gray-100 overflow-hidden shadow-sm">
                                    <div className="p-10 flex flex-col md:flex-row justify-between items-center gap-6 border-b border-gray-100">
                                        <div><h2 className="text-2xl font-black text-[#E89315] tracking-tighter uppercase">{t('admin.tabs.categories')}</h2></div>
                                        {currentUser?.role === 'ADMIN' && <button onClick={() => openCategoryModal()} className="px-8 py-4 bg-[#E89315] text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-black transition-all">+ {t('admin.menu.add')}</button>}
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left">
                                            <thead className="bg-gray-50">
                                                <tr>
                                                    <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">{t('admin.menu.table.item')}</th>
                                                    <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">{t('admin.menu.table.value')}</th>
                                                    <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">{t('admin.menu.table.actions')}</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                                {categories.map((cat) => (
                                                    <tr key={cat.id} className="hover:bg-gray-50 transition-colors">
                                                        <td className="px-10 py-6">
                                                            <div className="flex items-center space-x-6">
                                                                <div className="w-16 h-16 rounded-2xl overflow-hidden border border-gray-100 shrink-0 flex items-center justify-center bg-gray-50">
                                                                    {cat.image ? (
                                                                        <img src={cat.image} className="w-full h-full object-cover" alt="" />
                                                                    ) : (
                                                                        <Layers className="text-gray-300" size={20} />
                                                                    )}
                                                                </div>
                                                                <div className="text-sm font-black text-gray-900 uppercase tracking-tight">{getLocalizedValue(cat, 'name')}</div>
                                                            </div>
                                                        </td>
                                                        <td className="px-10 py-6"><span className="text-gray-400 text-xs font-medium line-clamp-1">{getLocalizedValue(cat, 'description') || '-'}</span></td>
                                                        <td className="px-10 py-6 text-right space-x-4">
                                                            {currentUser?.role === 'ADMIN' ? (
                                                                <>
                                                                    <button onClick={() => openCategoryModal(cat)} className="text-gray-400 hover:text-gray-900 transition-colors"><Edit size={18} /></button>
                                                                    <button onClick={() => handleDeleteCategory(cat.id)} className="text-gray-400 hover:text-red-500 transition-colors"><Trash2 size={18} /></button>
                                                                </>
                                                            ) : <span className="text-gray-300 font-black text-[10px] uppercase tracking-widest">{t('admin.menu.readonly')}</span>}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </>
                        )
                    }

                    {/* STAFF VIEW */}
                    {/* STAFF VIEW */}
                    {
                        activeTab === 'staff' && (
                            <>
                                {/* MOBILE VIEW (Stack of Cards) */}
                                <div className="lg:hidden space-y-6">
                                    <div className="flex flex-col gap-4">
                                        <div className="flex justify-between items-center bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                                            <h2 className="text-xl font-black text-gray-900 tracking-tighter uppercase">{t('admin.staff.roster')}</h2>
                                            <button onClick={() => openStaffModal()} className="w-10 h-10 bg-gray-900 text-white rounded-xl flex items-center justify-center shadow-lg shadow-gray-200">
                                                <UserPlus size={20} />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        {staff.map((member) => (
                                            <div key={member.id} className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex flex-col gap-4">
                                                <div className="flex items-center gap-4">
                                                    <div className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center text-gray-400 border border-gray-100">
                                                        <User size={20} />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <h3 className="text-base font-black text-gray-900 uppercase tracking-tight truncate">{member.username}</h3>
                                                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest truncate">{member.email}</p>
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between border-t border-gray-50 pt-3">
                                                    <span className="text-[9px] font-black uppercase tracking-tight text-gray-900 bg-gray-100 px-3 py-1.5 rounded-lg border border-gray-200">
                                                        {member.role}
                                                    </span>
                                                    <div className="flex items-center gap-2">
                                                        <button onClick={() => openStaffModal(member)} className="p-2 text-gray-400 hover:text-gray-900 bg-gray-50 hover:bg-gray-100 rounded-lg transition-all border border-transparent hover:border-gray-100">
                                                            <Edit size={16} />
                                                        </button>
                                                        <button onClick={() => handleDeleteStaff(member.id)} className="p-2 text-gray-400 hover:text-red-500 bg-gray-50 hover:bg-red-50 rounded-lg transition-all border border-transparent hover:border-red-100">
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* DESKTOP VIEW (Original Card Table) */}
                                <div className="hidden lg:block bg-white rounded-[3rem] border border-gray-100 overflow-hidden shadow-sm">
                                    <div className="p-10 flex flex-col md:flex-row justify-between items-center gap-6 border-b border-gray-100">
                                        <div><h2 className="text-2xl font-black text-gray-900 tracking-tighter uppercase">{t('admin.staff.roster')}</h2></div>
                                        <button onClick={() => openStaffModal()} className="px-8 py-4 bg-gray-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-black transition-all"><UserPlus size={16} className="inline mr-2" /> {t('admin.staff.recruit')}</button>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left">
                                            <thead className="bg-gray-50">
                                                <tr>
                                                    <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">{t('admin.staff.table.identify')}</th>
                                                    <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">{t('admin.staff.table.assignment')}</th>
                                                    <th className="px-10 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">{t('admin.menu.table.actions')}</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                                {staff.map((member) => (
                                                    <tr key={member.id} className="hover:bg-gray-50 transition-colors">
                                                        <td className="px-10 py-6">
                                                            <div className="flex items-center space-x-4">
                                                                <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-400"><User size={16} /></div>
                                                                <div><div className="text-sm font-black text-gray-900 uppercase tracking-tight">{member.username}</div><div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">{member.email}</div></div>
                                                            </div>
                                                        </td>
                                                        <td className="px-10 py-6"><span className="text-gray-900 font-bold uppercase tracking-tight text-xs bg-gray-100 px-3 py-1 rounded-lg">{member.role}</span></td>
                                                        <td className="px-10 py-6 text-right space-x-4">
                                                            <button onClick={() => openStaffModal(member)} className="text-gray-400 hover:text-gray-900 font-black text-[10px] uppercase tracking-widest">{t('common.edit')}</button>
                                                            <button onClick={() => handleDeleteStaff(member.id)} className="text-gray-400 hover:text-red-500 font-black text-[10px] uppercase tracking-widest">{t('common.delete')}</button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </>
                        )
                    }

                    {/* REVIEWS VIEW */}
                    {activeTab === 'reviews' && (
                        <div className="space-y-8 animate-fade-in">
                            <div className="flex flex-col md:flex-row justify-between items-center bg-white p-8 rounded-[0.5rem] border border-gray-100 shadow-sm gap-6">
                                <div>
                                    <h2 className="text-xl font-black text-[#E89315] tracking-tighter uppercase">{t('nav.review')}</h2>
                                    <p className="text-gray-400 text-xs font-bold mt-1  tracking-widest">{t('admin.reviews.desc')}</p>
                                </div>
                                <div className="flex items-center gap-4 bg-gray-50 px-6 py-3 rounded-2xl border border-gray-100">
                                    <Star className="text-[#E89315] border-none fill-gold" size={18} />
                                    <span className="text-lg font-black text-[#E89315] tracking-tighter">
                                        {reviewsData.length > 0 ? (reviewsData.reduce((acc, r) => acc + (r.rating || 0), 0) / reviewsData.length).toFixed(1) : '0.0'}
                                    </span>
                                    <span className="text-[10px] font-bold text-gray-400 tracking-widest">{reviewsData.length} {t('admin.reviews.count_label')}</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {reviewsData.length === 0 ? (
                                    <div className="col-span-full py-20 text-center bg-white rounded-[0.5rem] border-gray-200">
                                        <MessageSquare size={50} className="mx-auto text-[#E89315] mb-4" />
                                        <p className="text-[#E89315] font-bold  tracking-widest text-xs">{t('admin.reviews.no_reviews_msg')}</p>
                                    </div>
                                ) : (
                                    reviewsData.map((review) => (
                                        <div key={review.id} className="bg-white rounded-[2.5rem] p-8 border border-gray-100 shadow-sm hover:shadow-md transition-all relative overflow-hidden group">
                                            <Quote className="absolute top-8 right-8 text-gray-50 group-hover:text-gold/5 transition-colors" size={60} />

                                            <div className="flex items-center gap-4 mb-6 relative z-10">
                                                <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center text-gray-400 font-black text-sm uppercase border border-gray-100">
                                                    {review.name ? review.name[0] : 'U'}
                                                </div>
                                                <div>
                                                    <h4 className="text-sm font-black text-gray-900 uppercase tracking-tight">{review.name || t('admin.reviews.anonymous')}</h4>
                                                    <div className="flex items-center gap-1.5 mt-1">
                                                        {[1, 2, 3, 4, 5].map(s => (
                                                            <Star key={s} size={10} className={s <= (review.rating || 0) ? "fill-gold text-gold" : "text-gray-200"} />
                                                        ))}
                                                        <span className="text-[8px] text-gray-400 font-black uppercase tracking-widest ml-1">
                                                            {new Date(review.created_at).toLocaleDateString()}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>

                                            <p className="text-sm text-gray-600 leading-relaxed font-medium relative z-10 italic">
                                                "{review.text || review.comment || (review.message || t('admin.reviews.no_comment'))}"
                                            </p>

                                            <div className="mt-6 pt-6 border-t border-gray-50 flex justify-between items-center relative z-10">
                                                <span className={`text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-full ${review.is_approved ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                                                    {review.is_approved ? t('admin.reviews.published') : t('admin.reviews.internal')}
                                                </span>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    )}
                </div >

                {/* --- MODALS (Code shortened but logic preserved) --- */}
                {
                    showModal && (
                        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-md">
                            <div className="bg-white rounded-[2rem] w-full max-w-xl p-6 lg:p-10 border border-gray-100 shadow-2xl relative overflow-y-auto max-h-[90vh]">
                                <h3 className="text-2xl font-black text-gray-900 tracking-tighter uppercase mb-6">{editingItem ? t('admin.menu.modal.edit') : t('admin.menu.modal.add')}</h3>
                                <form onSubmit={handleSaveItem} className="space-y-4">
                                    {/* Form fields for Items (Name, Category, Price, Image, etc.) */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <input type="text" placeholder={`${t('admin.menu.modal.title')} (${t('languages.en')})`} required className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                                        <input type="text" placeholder={`${t('admin.menu.modal.title')} (${t('languages.am')})`} className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none" value={formData.name_am} onChange={e => setFormData({ ...formData, name_am: e.target.value })} />
                                        <input type="text" placeholder={`${t('admin.menu.modal.title')} (${t('languages.om')})`} className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none" value={formData.name_om} onChange={e => setFormData({ ...formData, name_om: e.target.value })} />
                                    </div>
                                    <select required className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none" value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })} >
                                        {categories.map(c => <option key={c.id} value={c.id}>{getLocalizedValue(c, 'name')}</option>)}
                                    </select>
                                    <div className="space-y-4">
                                        <textarea rows="2" placeholder={t('admin.menu.modal.desc') + " (EN)"} className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none" value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} />
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <textarea rows="2" placeholder={t('admin.menu.modal.desc') + " (AM)"} className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none" value={formData.description_am} onChange={e => setFormData({ ...formData, description_am: e.target.value })} />
                                            <textarea rows="2" placeholder={t('admin.menu.modal.desc') + " (OM)"} className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none" value={formData.description_om} onChange={e => setFormData({ ...formData, description_om: e.target.value })} />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <input type="number" placeholder={t('admin.menu.modal.price')} step="0.01" required className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none" value={formData.price} onChange={e => setFormData({ ...formData, price: e.target.value })} />
                                        <input type="file" className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-[10px]" onChange={e => setFormData({ ...formData, image: e.target.files[0] })} />
                                    </div>
                                    <div className="flex items-center gap-3 px-4">
                                        <input
                                            type="checkbox"
                                            id="is_available"
                                            checked={formData.is_available}
                                            onChange={e => setFormData({ ...formData, is_available: e.target.checked })}
                                            className="w-5 h-5 accent-gold cursor-pointer"
                                        />
                                        <label htmlFor="is_available" className="text-sm font-bold text-gray-700 cursor-pointer uppercase tracking-widest">{t('admin.menu.live')}</label>
                                    </div>
                                    <div className="flex gap-4 pt-4">
                                        <button type="button" onClick={() => setShowModal(false)} className="flex-1 py-4 text-gray-400 font-black text-xs uppercase">{t('common.cancel')}</button>
                                        <button type="submit" className="flex-1 py-4 bg-gray-900 text-white rounded-2xl font-black text-xs uppercase shadow-lg shadow-gray-200">{t('common.save')}</button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )
                }

                {/* Other modals (Category, Staff, Profile) follow similar simplified structure for brevity but use full logic */}
                {/* ... (Category, Staff, Profile Modals included in logic above) ... */}
                {
                    showCategoryModal && (
                        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-md">
                            <div className="bg-white rounded-[2rem] w-full max-w-xl p-6 lg:p-10 border border-gray-100 shadow-2xl relative overflow-y-auto max-h-[90vh]">
                                <h3 className="text-2xl font-black text-gray-900 tracking-tighter uppercase mb-6">{t('admin.tabs.categories')}</h3>
                                <form onSubmit={handleSaveCategory} className="space-y-4">
                                    <div className="flex flex-col items-center mb-4">
                                        <div className="w-24 h-24 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200 flex items-center justify-center relative overflow-hidden group">
                                            {categoryFormData.image instanceof File ? (
                                                <img src={URL.createObjectURL(categoryFormData.image)} className="w-full h-full object-cover" alt="Preview" />
                                            ) : editingCategory?.image ? (
                                                <img src={editingCategory.image} className="w-full h-full object-cover" alt="Current" />
                                            ) : (
                                                <div className="text-center p-2">
                                                    <Layers size={24} className="text-gray-300 mx-auto mb-1" />
                                                    <span className="text-[8px] font-bold text-gray-400 uppercase">Upload</span>
                                                </div>
                                            )}
                                            <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" onChange={e => setCategoryFormData({ ...categoryFormData, image: e.target.files[0] })} />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <input type="text" placeholder={`${t('admin.menu.modal.title')} (${t('languages.en')})`} required className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none focus:ring-2 focus:ring-gold/20 transition-all" value={categoryFormData.name} onChange={e => setCategoryFormData({ ...categoryFormData, name: e.target.value })} />
                                        <input type="text" placeholder={`${t('admin.menu.modal.title')} (${t('languages.am')})`} className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none focus:ring-2 focus:ring-gold/20 transition-all" value={categoryFormData.name_am} onChange={e => setCategoryFormData({ ...categoryFormData, name_am: e.target.value })} />
                                        <input type="text" placeholder={`${t('admin.menu.modal.title')} (${t('languages.om')})`} className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none focus:ring-2 focus:ring-gold/20 transition-all" value={categoryFormData.name_om} onChange={e => setCategoryFormData({ ...categoryFormData, name_om: e.target.value })} />
                                    </div>
                                    <div className="space-y-4">
                                        <textarea rows="2" placeholder="Description (EN - optional)" className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none focus:ring-2 focus:ring-gold/20 transition-all" value={categoryFormData.description} onChange={e => setCategoryFormData({ ...categoryFormData, description: e.target.value })} />
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <textarea rows="2" placeholder="Description (AM - optional)" className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none focus:ring-2 focus:ring-gold/20 transition-all" value={categoryFormData.description_am} onChange={e => setCategoryFormData({ ...categoryFormData, description_am: e.target.value })} />
                                            <textarea rows="2" placeholder="Description (OM - optional)" className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none focus:ring-2 focus:ring-gold/20 transition-all" value={categoryFormData.description_om} onChange={e => setCategoryFormData({ ...categoryFormData, description_om: e.target.value })} />
                                        </div>
                                    </div>
                                    <div className="flex gap-4 pt-4">
                                        <button type="button" onClick={() => setShowCategoryModal(false)} className="flex-1 py-4 text-gray-400 font-black text-xs uppercase hover:bg-gray-50 rounded-xl transition-all">{t('common.cancel')}</button>
                                        <button type="submit" className="flex-1 py-4 bg-gray-900 text-white rounded-2xl font-black text-xs uppercase shadow-lg shadow-gray-200 hover:bg-black transition-all">{t('common.save')}</button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )
                }
                {
                    showProfileModal && (
                        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-md">
                            <div className="bg-white rounded-[0.5rem] w-full max-w-xl p-6 lg:p-10 border border-gray-100 shadow-2xl relative overflow-y-auto max-h-[90vh]">
                                <h3 className="text-xl font-black text-[#E89315] text-center tracking-tighter mb-6">{t('admin.staff.modal.modify')}</h3>
                                <form onSubmit={handleUpdateProfile} className="space-y-4">
                                    <input type="text" placeholder={t('admin.staff.modal.username')} required className="w-full bg-gray-50 border-gray-100 rounded-0.5xl p-4 text-sm font-bold outline-none" value={profileFormData.username} onChange={e => setProfileFormData({ ...profileFormData, username: e.target.value })} />
                                    <input type="email" placeholder="email" className="w-full bg-gray-50 border-gray-100 rounded-0.5xl p-4 text-sm font-bold outline-none" value={profileFormData.email} onChange={e => setProfileFormData({ ...profileFormData, email: e.target.value })} />
                                    <div className="grid grid-cols-2 gap-4">
                                        <input type="text" placeholder={t('admin.staff.modal.first_name')} className="w-full bg-gray-50 border-gray-100 rounded-0.5xl p-4 text-sm font-bold outline-none" value={profileFormData.first_name} onChange={e => setProfileFormData({ ...profileFormData, first_name: e.target.value })} />
                                        <input type="text" placeholder={t('admin.staff.modal.last_name')} className="w-full bg-gray-50 border-gray-100 rounded-0.5xl p-4 text-sm font-bold outline-none" value={profileFormData.last_name} onChange={e => setProfileFormData({ ...profileFormData, last_name: e.target.value })} />
                                    </div>
                                    <input type="text" placeholder="phone" className="w-full bg-gray-50 border-gray-100 rounded-0.5xl p-4 text-sm font-bold outline-none" value={profileFormData.phone_number} onChange={e => setProfileFormData({ ...profileFormData, phone_number: e.target.value })} />

                                    {/* Password Change Toggle */}
                                    <div className="pt-2">
                                        <button
                                            type="button"
                                            onClick={() => setShowPasswordFields(!showPasswordFields)}
                                            className="text-xs font-black text-[#E89315] uppercase tracking-wider flex items-center gap-2 hover:opacity-80 transition-all"
                                        >
                                            {showPasswordFields ? t('admin.staff.modal.hide_password') : "+ " + t('admin.staff.modal.change_password')}
                                        </button>

                                        {showPasswordFields && (
                                            <div className="space-y-4 mt-4 animate-in fade-in slide-in-from-top-2 duration-300">
                                                <input
                                                    type="password"
                                                    placeholder={t('admin.staff.modal.current_password')}
                                                    className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none border-2 focus:border-[#E89315]/20"
                                                    value={profileFormData.current_password}
                                                    onChange={e => setProfileFormData({ ...profileFormData, current_password: e.target.value })}
                                                />
                                                <input
                                                    type="password"
                                                    placeholder={t('admin.staff.modal.new_password')}
                                                    className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none border-2 focus:border-[#E89315]/20"
                                                    value={profileFormData.password}
                                                    onChange={e => setProfileFormData({ ...profileFormData, password: e.target.value })}
                                                />
                                                <input
                                                    type="password"
                                                    placeholder={t('admin.staff.modal.confirm_password')}
                                                    className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none border-2 focus:border-[#E89315]/20"
                                                    value={profileFormData.confirm_password}
                                                    onChange={e => setProfileFormData({ ...profileFormData, confirm_password: e.target.value })}
                                                />
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex gap-4 pt-4">
                                        <button type="button" onClick={() => setShowProfileModal(false)} className="flex-1 py-4 text-gray-400 font-black text-xs uppercase">{t('common.cancel')}</button>
                                        <button type="submit" className="flex-1 py-4 bg-[#E89315] text-white rounded-2xl font-black text-xs uppercase shadow-lg shadow-gray-200">{t('common.save')}</button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )
                }
                {
                    showStaffModal && (
                        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-md">
                            <div className="bg-white rounded-[2rem] w-full max-w-xl p-6 lg:p-10 border border-gray-100 shadow-2xl relative overflow-y-auto max-h-[90vh]">
                                <h3 className="text-2xl font-black text-gray-900 tracking-tighter uppercase mb-6">{t('admin.staff.roster')}</h3>
                                <form onSubmit={handleSaveStaff} className="space-y-4">
                                    <input type="text" placeholder={t('admin.staff.modal.username')} required className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none" value={staffFormData.username} onChange={e => setStaffFormData({ ...staffFormData, username: e.target.value })} />
                                    <input type="password" placeholder={editingStaff ? t('admin.staff.modal.password_hint') : t('admin.staff.modal.password')} required={!editingStaff} className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none" value={staffFormData.password} onChange={e => setStaffFormData({ ...staffFormData, password: e.target.value })} />
                                    <div className="grid grid-cols-2 gap-4">
                                        <input type="text" placeholder={t('admin.staff.modal.first_name')} className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none" value={staffFormData.first_name} onChange={e => setStaffFormData({ ...staffFormData, first_name: e.target.value })} />
                                        <input type="text" placeholder={t('admin.staff.modal.last_name')} className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none" value={staffFormData.last_name} onChange={e => setStaffFormData({ ...staffFormData, last_name: e.target.value })} />
                                    </div>
                                    {/* Role Input Removed - Enforcing ADMIN */}
                                    <input type="hidden" value="ADMIN" />
                                    <select className="w-full bg-gray-50 border-gray-100 rounded-2xl p-4 text-sm font-bold outline-none" value={staffFormData.cafe} onChange={e => setStaffFormData({ ...staffFormData, cafe: e.target.value })}>
                                        {cafes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                    </select>
                                    <div className="flex gap-4 pt-4">
                                        <button type="button" onClick={() => setShowStaffModal(false)} className="flex-1 py-4 text-gray-400 font-black text-xs uppercase">{t('common.cancel')}</button>
                                        <button type="submit" className="flex-1 py-4 bg-gray-900 text-white rounded-2xl font-black text-xs uppercase shadow-lg shadow-gray-200">{t('common.save')}</button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )
                }
                <ConfirmModal
                    isOpen={confirmConfig.isOpen}
                    title={confirmConfig.title}
                    message={confirmConfig.message}
                    onConfirm={confirmConfig.onConfirm}
                    onCancel={confirmConfig.onCancel}
                />
            </main >
        </div >
    );
};

export default AdminDashboard;
