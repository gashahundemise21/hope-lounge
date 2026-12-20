// The demo API runs on a free host that sleeps when idle; the first request after a
// nap can take ~30 seconds. This module notices slow requests so the UI can explain
// the wait instead of looking broken.

const SLOW_AFTER_MS = 2500;
const listeners = new Set();
let pending = 0;
let slowTimer = null;
let isSlow = false;

const emit = (value) => {
    if (isSlow === value) return;
    isSlow = value;
    listeners.forEach((listener) => listener(value));
};

const started = () => {
    pending += 1;
    if (!slowTimer) slowTimer = setTimeout(() => emit(true), SLOW_AFTER_MS);
};

const finished = () => {
    pending = Math.max(0, pending - 1);
    if (pending === 0) {
        clearTimeout(slowTimer);
        slowTimer = null;
        emit(false);
    }
};

export const trackServerWake = (instance) => {
    instance.interceptors.request.use((config) => {
        started();
        return config;
    });
    instance.interceptors.response.use(
        (response) => {
            finished();
            return response;
        },
        (error) => {
            finished();
            return Promise.reject(error);
        },
    );
};

export const subscribeServerWake = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};
