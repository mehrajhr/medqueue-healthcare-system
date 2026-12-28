import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      colors: { clinical: '#0F766E', slateblue: '#334155', amberwarm: '#D97706', alabaster: '#F8FAFC' },
      boxShadow: { card: '0 1px 2px rgb(15 23 42 / 0.04)' },
    },
  },
  daisyui: {
    themes: [{
      medqueue: {
        primary: '#0F766E', 'primary-content': '#FFFFFF',
        secondary: '#334155', 'secondary-content': '#FFFFFF',
        accent: '#D97706', 'accent-content': '#FFFFFF',
        neutral: '#334155', 'neutral-content': '#FFFFFF',
        'base-100': '#FFFFFF', 'base-200': '#F8FAFC', 'base-300': '#E2E8F0', 'base-content': '#334155',
        info: '#2563EB', 'info-content': '#FFFFFF', success: '#15803D', 'success-content': '#FFFFFF',
        warning: '#D97706', 'warning-content': '#FFFFFF', error: '#B91C1C', 'error-content': '#FFFFFF',
      },
    }],
  },
  plugins: [require('daisyui')],
};
export default config;
