// @ts-check
import { defineConfig, envField, fontProviders } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

const site = "https://kinbluu.biz.id/";

export default defineConfig({
  site,
  adapter: cloudflare({ imageService: "compile" }),
  session: false,
  integrations: [react()],
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "connect-src 'self'",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "object-src 'none'",
      ],
      scriptDirective: {
        // The inline theme bootstrap in Layout.astro is rendered via set:html, which Astro does
        // not hash automatically. Keep this in sync when that script changes.
        hashes: ["sha256-UB1oQp/c5cPEEGxzbNI3a4LcXVwAxvnofAbhj4TUUqU="],
      },
      // Only style attributes are allowed inline; <style> elements stay hash-checked.
      styleDirective: {
        resources: [{ resource: "'unsafe-inline'", kind: "attribute" }],
      },
    },
  },
  fonts: [
    {
      provider: fontProviders.google(),
      name: "DM Serif Display",
      cssVariable: "--font-dm-serif",
      weights: [400],
      styles: ["normal", "italic"],
      subsets: ["latin"],
      fallbacks: ["serif"],
    },
    {
      provider: fontProviders.google(),
      name: "Manrope",
      cssVariable: "--font-manrope",
      weights: [400, 600, 700],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["sans-serif"],
    },
    {
      provider: fontProviders.google(),
      name: "DM Sans",
      cssVariable: "--font-dm-sans",
      weights: [400, 500],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["sans-serif"],
    },
  ],
  env: {
    schema: {
      GITHUB_USERNAME: envField.string({
        context: "server",
        access: "public",
        default: "kinbluu",
      }),
      GEMINI_API_KEY: envField.string({
        context: "server",
        access: "secret",
        optional: true,
      }),
      GROQ_API_KEY: envField.string({
        context: "server",
        access: "secret",
        optional: true,
      }),
    },
  },
  vite: {
    plugins: [tailwindcss()],
    // @lucide/astro ships raw .ts/.astro; skip pre-bundling so icons aren't discovered mid-request,
    // which re-optimizes deps and loads a second React copy in workerd SSR (invalid hook call).
    optimizeDeps: { exclude: ["@lucide/astro"] },
  },
});
