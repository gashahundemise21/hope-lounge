import axios from 'axios';

const API_BASE = '/api/orders';

// Helper to extract error message
const handleError = (error) => {
    const message = error.response?.data?.error 
        || error.response?.data?.detail 
        || error.message 
        || 'An unexpected error occurred';
    throw new Error(typeof message === 'object' ? JSON.stringify(message) : message);
};

export const listCaramboleTables = async (cafeId) => {
    try {
        const res = await axios.get(`${API_BASE}/carambole-tables/`, { 
            params: { cafe: cafeId },
            timeout: 10000
        });
        return res.data;
    } catch (error) {
        return handleError(error);
    }
};

export const getCaramboleQueueStatus = async (tableUuid) => {
    try {
        const res = await axios.get(`${API_BASE}/carambole-sessions/queue_status/`, { 
            params: { table_uuid: tableUuid },
            timeout: 10000
        });
        return res.data;
    } catch (error) {
        return handleError(error);
    }
};

export const createCaramboleSessionOrder = async (data) => {
    try {
        const res = await axios.post(`${API_BASE}/carambole-sessions/`, data, {
            timeout: 15000
        });
        return res.data;
    } catch (error) {
        return handleError(error);
    }
};

export const cancelCaramboleOrder = async (uuid) => {
    try {
        const res = await axios.post(`${API_BASE}/carambole-sessions/${uuid}/cancel/`, {}, {
            timeout: 10000
        });
        return res.data;
    } catch (error) {
        return handleError(error);
    }
};

export const extendCaramboleSession = async (uuid, additionalMinutes) => {
    try {
        const res = await axios.post(`${API_BASE}/carambole-sessions/${uuid}/extend/`, {
            additional_minutes: additionalMinutes
        }, {
            timeout: 10000
        });
        return res.data;
    } catch (error) {
        return handleError(error);
    }
};

export const listCaramboleRates = async (cafeId) => {
    try {
        const res = await axios.get(`${API_BASE}/carambole-rates/`, { 
            params: { cafe: cafeId },
            timeout: 10000
        });
        return res.data;
    } catch (error) {
        return handleError(error);
    }
};

export const getTableReadyNotification = async (tableUuid) => {
    try {
        const res = await axios.get(`${API_BASE}/carambole-tables/${tableUuid}/ready-notification/`, {
            timeout: 10000
        });
        return res.data;
    } catch (error) {
        return handleError(error);
    }
};