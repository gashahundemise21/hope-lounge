import { useState, useEffect, useContext, createContext } from 'react';
import api from '../api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [isAuthenticated, setIsAuthenticated] = useState(false); // Default to false, let session check determine truth
    const [user, setUser] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [demoMode, setDemoMode] = useState(false);
    const [demoLoginEnabled, setDemoLoginEnabled] = useState(false);

    const fetchUser = async () => {
        try {
            const res = await api.get('core/me/');
            setDemoMode(Boolean(res.data.demo_mode));
            setDemoLoginEnabled(Boolean(res.data.demo_login));

            if (res.data.authenticated === false) {
                setIsAuthenticated(false);
                setUser(null);
                delete api.defaults.headers.common['X-CSRFToken'];
                return;
            }

            setUser(res.data);
            setIsAuthenticated(true);
            // Manually inject CSRF token to Axios headers (Cross-Origin fix for BFF)
            if (res.data.csrf_token) {
                api.defaults.headers.common['X-CSRFToken'] = res.data.csrf_token;
            }
        } catch (err) {
            // Unexpected error (server down, network error, etc.)
            console.error("Auth session check failed unexpectedly", err);
            delete api.defaults.headers.common['X-CSRFToken'];
            setIsAuthenticated(false);
            setUser(null);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchUser();
    }, []);

    const login = async (username, password) => {
        setIsLoading(true);
        setError(null);
        try {
            await api.post('core/login/', { username, password });
            // The request succeeds if cookies are set correctly
            await fetchUser();
            return true;
        } catch (err) {
            console.error("Login failed", err);
            setError(err.response?.data?.non_field_errors?.[0] || err.response?.data?.detail || "Login failed. Please check your credentials.");
            return false;
        } finally {
            setIsLoading(false);
        }
    };

    // One-click sign-in to the seeded demo account (public portfolio demo only).
    const demoLogin = async () => {
        setIsLoading(true);
        setError(null);
        try {
            await api.post('core/demo-login/');
            await fetchUser();
            return true;
        } catch (err) {
            setError(err.response?.data?.detail || "The demo is unavailable right now. Please try again.");
            return false;
        } finally {
            setIsLoading(false);
        }
    };

    const signout = async () => {
        try {
            await api.post('core/logout/');
        } catch (e) {
            console.warn("Logout failed", e);
        }
        // Always clear state and redirect
        setIsAuthenticated(false);
        setUser(null);
        window.location.href = '/';
    };

    const value = {
        isAuthenticated,
        user,
        isLoading,
        error,
        demoMode,
        demoLoginEnabled,
        isDemoUser: Boolean(user?.is_demo_user),
        login,
        demoLogin,
        signout,
        signinRedirect: login,
        signoutRedirect: signout
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) throw new Error("useAuth must be used within an AuthProvider");
    return context;
};
