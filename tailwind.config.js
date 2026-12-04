/** @type {import('tailwindcss').Config} */
export default {
    darkMode: 'class',
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                primary: '#e2007a',
                primaryLight: '#ff4da6',
                primaryDark: '#a30058',
                background: '#f8f9fa',
                card: '#ffffff',
                text: '#1a202c',
                textSecondary: '#718096',
                success: '#4cd964',
                warning: '#ffcc00',
                error: '#ff3b30',
            }
        },
    },
    plugins: [
        require('@tailwindcss/typography'),
    ],
}
