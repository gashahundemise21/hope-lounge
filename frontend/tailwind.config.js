/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                gold: {
                    DEFAULT: '#D4AF37',
                    light: '#F9E79F',
                    dark: '#996515',
                },
                dark: {
                    bg: '#FAFAFB',
                    surface: '#FFFFFF',
                },
                accent: '#6C63FF',
            },
            fontFamily: {
                heading: ['Outfit', 'sans-serif'],
                sans: ['Inter', 'sans-serif'],
            },
            boxShadow: {
                'glass': '0 20px 50px rgba(0, 0, 0, 0.05)',
                'glass-hover': '0 40px 80px rgba(0, 0, 0, 0.08)',
                'gold-glow': '0 10px 30px -10px rgba(212, 175, 55, 0.5)',
            },
            backgroundImage: {
                'premium-gradient': 'linear-gradient(135deg, #FFFFFF 0%, #FAFAFB 100%)',
                'gold-gradient': 'linear-gradient(135deg, #F9E79F 0%, #D4AF37 50%, #996515 100%)',
            }
        },
    },
    plugins: [],
}
