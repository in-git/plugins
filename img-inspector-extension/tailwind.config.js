/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,js,jsx}'],
  darkMode: 'media',
  theme: {
    extend: {
      colors: {
        canvas: '#f6f6f7',
        ink: '#1d1d1f',
        subtle: '#86868b',
        accent: '#007aff',
        label: 'rgb(var(--ii-label) / <alpha-value>)',
        secondary: 'rgb(var(--ii-secondary) / <alpha-value>)',
        surface: 'rgb(var(--ii-surface) / <alpha-value>)',
        grouped: 'rgb(var(--ii-grouped) / <alpha-value>)',
        separator: 'rgb(var(--ii-separator) / <alpha-value>)',
        blue: 'rgb(var(--ii-blue) / <alpha-value>)'
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          '"PingFang SC"',
          '"Microsoft YaHei UI"',
          'sans-serif'
        ]
      },
      borderRadius: {
        modal: '16px',
        card: '12px',
        control: '8px'
      }
    }
  },
  plugins: []
};
