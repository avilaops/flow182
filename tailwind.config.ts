import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        flow: {
          bg: '#07070A',
          panel: '#0E0E13',
          border: '#1A1A22',
          muted: '#7A7A85',
          pink: '#FF3D7F',
          orange: '#FF7847',
          purple: '#7B5CFF',
          blue: '#3DA5FF',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Menlo', 'monospace'],
        display: ['Inter', 'system-ui', 'sans-serif'],
      },
      backgroundImage: {
        'flow-gradient':
          'radial-gradient(ellipse 80% 60% at 50% 100%, #FF3D7F 0%, #FF7847 30%, #7B5CFF 65%, #07070A 100%)',
        'flow-aura':
          'radial-gradient(circle at 50% 50%, rgba(255,61,127,0.35), transparent 60%)',
      },
      animation: {
        'pulse-slow': 'pulse 4s ease-in-out infinite',
        'float': 'float 6s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%,100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
