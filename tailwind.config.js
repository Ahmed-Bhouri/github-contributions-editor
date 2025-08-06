/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  safelist: [
    'bg-github-green-0',
    'bg-github-green-1',
    'bg-github-green-2',
    'bg-github-green-3',
    'bg-github-green-4'
  ],
  theme: {
    extend: {
      colors: {
        'github': {
          'bg': '#0d1117',
          'border': '#30363d',
          'text': '#f0f6fc',
          'text-secondary': '#8b949e',
          'green-0': '#161b22',
          'green-1': '#0e4429',
          'green-2': '#006d32',
          'green-3': '#26a641',
          'green-4': '#39d353'
        }
      },
      backgroundColor: {
        'github-green-0': '#161b22',
        'github-green-1': '#0e4429',
        'github-green-2': '#006d32',
        'github-green-3': '#26a641',
        'github-green-4': '#39d353'
      },
      fontFamily: {
        'mono': ['SFMono-Regular', 'Consolas', 'Liberation Mono', 'Menlo', 'monospace'],
        'system': ['-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Helvetica', 'Arial', 'sans-serif']
      }
    },
  },
  plugins: [],
}