import type { Config } from "tailwindcss";

const config: Config = {
    darkMode: ["class"],
    content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    
  ],
  theme: {
  	extend: {
  		fontFamily: {
  			sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
  			display: ['var(--font-display)', 'Georgia', 'serif']
  		},
  		colors: {
  			// Valeurs dans globals.css : elles changent avec l'ambiance (data-mood). Hors Noël, « red » est cobalt et « green » canard.
  			santa: {
  				red: 'rgb(var(--s-red) / <alpha-value>)',
  				redder: 'rgb(var(--s-redder) / <alpha-value>)',
  				dark: 'rgb(var(--s-dark) / <alpha-value>)',
  				ink: 'rgb(var(--s-ink) / <alpha-value>)',
  				inker: 'rgb(var(--s-inker) / <alpha-value>)',
  				cream: 'rgb(var(--s-cream) / <alpha-value>)',
  				green: 'rgb(var(--s-green) / <alpha-value>)',
  				pine: 'rgb(var(--s-pine) / <alpha-value>)',
  				pink: 'rgb(var(--s-pink) / <alpha-value>)',
  				blush: 'rgb(var(--s-blush) / <alpha-value>)',
  				gold: 'rgb(var(--s-gold) / <alpha-value>)',
  				butter: 'rgb(var(--s-butter) / <alpha-value>)'
  			},
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			}
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
};
export default config;
