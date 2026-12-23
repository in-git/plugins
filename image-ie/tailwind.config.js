/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{html,js,jsx}'],
  theme: {
    extend: {
      colors: {
        label: 'rgb(var(--ii-label) / <alpha-value>)',
        secondary: 'rgb(var(--ii-secondary) / <alpha-value>)',
        surface: 'rgb(var(--ii-surface) / <alpha-value>)',
        grouped: 'rgb(var(--ii-grouped) / <alpha-value>)',
        separator: 'rgb(var(--ii-separator) / <alpha-value>)',
        blue: 'rgb(var(--ii-blue) / <alpha-value>)',
        sidebar: 'rgb(var(--ii-sidebar) / <alpha-value>)',
        'sidebar-accent': 'rgb(var(--ii-sidebar-accent) / <alpha-value>)'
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
      }
    }
  },
  plugins: []
};
