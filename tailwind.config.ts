import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["selector", '[data-theme="dark"]'],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      screens: {
        xs: "400px",
        sm: "640px",
        md: "768px",
        lg: "1024px",
        xl: "1280px",
        "2xl": "1536px",
      },
      container: {
        center: true,
        padding: {
          DEFAULT: "1rem",
          sm: "1.5rem",
          lg: "2rem",
        },
        screens: {
          sm: "640px",
          md: "768px",
          lg: "1024px",
          xl: "1280px",
          "2xl": "1440px",
        },
      },
      colors: {
        background: "rgb(var(--color-background) / <alpha-value>)",
        surface: {
          DEFAULT: "rgb(var(--color-surface) / <alpha-value>)",
          secondary: "rgb(var(--color-surface-2) / <alpha-value>)",
          hover: "rgb(var(--color-surface-hover) / <alpha-value>)",
          card: "rgb(var(--color-surface-card) / <alpha-value>)",
          glass: "rgb(var(--color-surface-glass) / <alpha-value>)",
          border: "rgb(var(--color-border) / <alpha-value>)",
          subtle: "rgb(var(--color-surface-subtle) / <alpha-value>)",
        },
        border: {
          DEFAULT: "rgb(var(--color-border) / <alpha-value>)",
          strong: "rgb(var(--color-border-strong) / <alpha-value>)",
          hairline: "rgb(var(--color-hairline) / var(--opacity-hairline))",
          "button-hairline":
            "rgb(var(--color-button-hairline) / var(--opacity-button-hairline))",
        },
        brand: {
          50: "rgb(var(--color-brand-50) / <alpha-value>)",
          100: "rgb(var(--color-brand-100) / <alpha-value>)",
          200: "rgb(var(--color-brand-200) / <alpha-value>)",
          300: "rgb(var(--color-brand-300) / <alpha-value>)",
          400: "rgb(var(--color-brand-400) / <alpha-value>)",
          500: "rgb(var(--color-brand-500) / <alpha-value>)",
          600: "rgb(var(--color-brand-600) / <alpha-value>)",
          700: "rgb(var(--color-brand-700) / <alpha-value>)",
          800: "rgb(var(--color-brand-800) / <alpha-value>)",
          900: "rgb(var(--color-brand-900) / <alpha-value>)",
          DEFAULT: "rgb(var(--color-brand) / <alpha-value>)",
          violet: "rgb(var(--color-brand-violet) / <alpha-value>)",
          "decor-start": "rgb(var(--color-brand-decor-start) / <alpha-value>)",
          "decor-end": "rgb(var(--color-brand-decor-end) / <alpha-value>)",
          fg: "rgb(var(--color-brand-fg) / <alpha-value>)",
          on: "rgb(var(--color-on-brand) / <alpha-value>)",
          glow: "rgb(var(--color-brand) / 0.25)",
        },
        text: {
          DEFAULT: "rgb(var(--color-text) / <alpha-value>)",
          muted: "rgb(var(--color-text-muted) / <alpha-value>)",
          tertiary: "rgb(var(--color-text-tertiary) / <alpha-value>)",
        },
        success: {
          DEFAULT: "rgb(var(--color-success) / <alpha-value>)",
          fg: "rgb(var(--color-success-fg) / <alpha-value>)",
          subtle: "rgb(var(--color-success-subtle) / <alpha-value>)",
        },
        warning: {
          DEFAULT: "rgb(var(--color-warning) / <alpha-value>)",
          fg: "rgb(var(--color-warning-fg) / <alpha-value>)",
          subtle: "rgb(var(--color-warning-subtle) / <alpha-value>)",
        },
        danger: {
          DEFAULT: "rgb(var(--color-danger) / <alpha-value>)",
          fg: "rgb(var(--color-danger-fg) / <alpha-value>)",
          subtle: "rgb(var(--color-danger-subtle) / <alpha-value>)",
        },
        info: {
          DEFAULT: "rgb(var(--color-info) / <alpha-value>)",
          fg: "rgb(var(--color-info-fg) / <alpha-value>)",
          subtle: "rgb(var(--color-info-subtle) / <alpha-value>)",
        },
        focus: {
          DEFAULT: "rgb(var(--color-focus-ring) / <alpha-value>)",
          ring: "rgb(var(--color-focus-ring) / <alpha-value>)",
        },
        accent: {
          cyan: "rgb(var(--chart-cyan) / <alpha-value>)",
          violet: "rgb(var(--chart-violet) / <alpha-value>)",
          emerald: "rgb(var(--chart-emerald) / <alpha-value>)",
          amber: "rgb(var(--chart-amber) / <alpha-value>)",
          rose: "rgb(var(--chart-rose) / <alpha-value>)",
        },
        chart: {
          indigo: "rgb(var(--chart-indigo) / <alpha-value>)",
          violet: "rgb(var(--chart-violet) / <alpha-value>)",
          cyan: "rgb(var(--chart-cyan) / <alpha-value>)",
          emerald: "rgb(var(--chart-emerald) / <alpha-value>)",
          amber: "rgb(var(--chart-amber) / <alpha-value>)",
          rose: "rgb(var(--chart-rose) / <alpha-value>)",
        },
      },
      boxShadow: {
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
        surface: "var(--shadow-md)",
        overlay: "var(--shadow-lg)",
        glass: "var(--shadow-glass)",
        glow: "var(--shadow-glow)",
        "glow-sm": "var(--shadow-glow-sm)",
        "brand-glow-sm": "var(--shadow-glow-sm)",
        "glow-emerald": "var(--shadow-glow-emerald)",
        "brand-glow": "var(--shadow-brand-glow)",
        "focus-glow": "var(--shadow-focus-glow)",
        card: "var(--shadow-card)",
        elevated: "var(--shadow-card-elevated)",
      },
      backgroundImage: {
        "brand-gradient": "var(--gradient-brand)",
        "brand-decorative-gradient": "var(--gradient-brand-decorative)",
        "page-glow": "var(--gradient-page)",
        "panel-glass": "var(--gradient-panel)",
        shimmer: "var(--gradient-skeleton)",
      },
      backdropBlur: {
        glass: "var(--glass-blur)",
      },
      spacing: {
        18: "4.5rem",
        22: "5.5rem",
        30: "7.5rem",
      },
      borderRadius: {
        sm: "var(--radius-sm)",
        control: "var(--radius-control)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
        xl: "var(--radius-xl)",
        "2xl": "var(--radius-2xl)",
        "3xl": "var(--radius-3xl)",
        "4xl": "var(--radius-4xl)",
        card: "var(--radius-card)",
        panel: "var(--radius-panel)",
        pill: "var(--radius-pill)",
      },
      height: {
        control: "var(--control-height)",
        "control-sm": "var(--control-height-sm)",
        "control-lg": "var(--control-height-lg)",
        touch: "var(--control-height-touch)",
      },
      minHeight: {
        control: "var(--control-height)",
        "control-sm": "var(--control-height-sm)",
        "control-lg": "var(--control-height-lg)",
        touch: "var(--control-height-touch)",
      },
      width: {
        control: "var(--control-height)",
        "control-sm": "var(--control-height-sm)",
        "control-lg": "var(--control-height-lg)",
        touch: "var(--control-height-touch)",
      },
      zIndex: {
        60: "60",
        70: "70",
        80: "80",
      },
      keyframes: {
        fade: {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "slide-up": {
          from: { opacity: "0", transform: "translateY(0.5rem)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "200% 0" },
          "100%": { backgroundPosition: "-200% 0" },
        },
      },
      animation: {
        fade: "fade 180ms ease-out",
        "slide-up": "slide-up 220ms ease-out",
        shimmer: "shimmer 1.5s ease-in-out infinite",
      },
      transitionTimingFunction: {
        premium: "cubic-bezier(0.16, 1, 0.3, 1)",
      },
      transitionDuration: {
        180: "180ms",
      },
      fontSize: {
        "page-title": [
          "var(--font-size-page-title)",
          { lineHeight: "var(--line-height-page-title)", letterSpacing: "-0.01em" },
        ],
        "section-title": [
          "var(--font-size-section-title)",
          { lineHeight: "var(--line-height-section-title)" },
        ],
        body: ["var(--font-size-body)", { lineHeight: "var(--line-height-body)" }],
        caption: [
          "var(--font-size-caption)",
          { lineHeight: "var(--line-height-caption)" },
        ],
        overline: [
          "var(--font-size-overline)",
          { lineHeight: "var(--line-height-overline)", letterSpacing: "0.08em" },
        ],
        kpi: [
          "var(--font-size-kpi)",
          { lineHeight: "var(--line-height-kpi)", fontWeight: "600" },
        ],
      },
      fontFamily: {
        sans: [
          "var(--font-inter)",
          "var(--font-noto-sans-gujarati)",
          "var(--font-noto-sans-devanagari)",
          "system-ui",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};

export default config;
