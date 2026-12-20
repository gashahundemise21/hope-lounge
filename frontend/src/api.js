import axios from 'axios';
import { trackServerWake } from './serverWake';

// In production the frontend host proxies /api to the Django service (see vercel.json),
// and in development Vite does the same (see vite.config.js). Requests stay same-origin,
// so the session cookie is first-party everywhere.
const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || '/api/',
    withCredentials: true,
    xsrfCookieName: 'csrftoken',
    xsrfHeaderName: 'X-CSRFToken',
});

// The public demo account can't change some things; the API says so with `demo: true`.
// Broadcast it so one friendly message replaces the screen's generic error.
api.interceptors.response.use(undefined, (error) => {
    if (error.response?.status === 403 && error.response.data?.demo) {
        window.dispatchEvent(new CustomEvent('demo-locked', { detail: error.response.data.detail }));
    }
    return Promise.reject(error);
});

trackServerWake(api);
trackServerWake(axios); // caramboleApi.js uses the default axios instance

export default api;
