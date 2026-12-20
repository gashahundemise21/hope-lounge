import { describe, it, expect } from 'vitest';

// Define the logic used in components for testing
const getLocalizedValue = (obj, field, lang) => {
    if (!obj) return '';
    if (lang === 'am') return obj[`${field}_am`] || obj[field]; // Fallback to English
    if (lang === 'om') return obj[`${field}_om`] || obj[field];
    return obj[field];
};

describe('Localization Helper Logic', () => {
    const mockItem = {
        name: 'Coffee',
        name_am: 'ቡና',
        name_om: 'Buna',
        description: 'Black coffee',
        description_am: 'ጥቁር ቡና',
    };

    it('returns Amharic value when language is am', () => {
        expect(getLocalizedValue(mockItem, 'name', 'am')).toBe('ቡና');
    });

    it('returns Oromo value when language is om', () => {
        expect(getLocalizedValue(mockItem, 'name', 'om')).toBe('Buna');
    });

    it('falls back to English when translation is missing', () => {
        expect(getLocalizedValue(mockItem, 'description', 'om')).toBe('Black coffee');
    });

    it('returns English value when language is en', () => {
        expect(getLocalizedValue(mockItem, 'name', 'en')).toBe('Coffee');
    });

    it('returns empty string for null/undefined object', () => {
        expect(getLocalizedValue(null, 'name', 'en')).toBe('');
    });
});
