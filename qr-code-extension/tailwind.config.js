/** @type {import('tailwindcss').Config} */
const { heroui } = require('@heroui/react');

module.exports = {
  content: [
    './src/**/*.{html,js,jsx}',
    './node_modules/@heroui/theme/dist/**/*.{js,ts,jsx,tsx}'
  ],
  darkMode: 'media',
  theme: {
    extend: {
      colors: {
        canvas: '#f6f6f7',
        ink: '#1d1d1f',
        subtle: '#86868b',
        accent: '#007aff'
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
  plugins: [heroui()]
};
