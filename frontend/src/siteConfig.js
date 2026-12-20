// Café contact details and documents shown in the footer, contact sheet and side menu.
// The public portfolio demo uses example values, so nobody contacts the real café about
// a demo order. A production deployment for the café fills in its real details here.

export const CONTACT = {
    isExample: true,
    phones: [
        { label: 'Manager', display: '+251 900 000 001' },
        { label: 'Reservations', display: '+251 900 000 002' },
    ],
    email: 'hello@example.com',
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=Sheger+City+Oromia',
};

// Business licence PDFs served from /public/licenses. Empty in the public demo.
export const LICENSE_DOCS = [];
