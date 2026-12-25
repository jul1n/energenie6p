/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({
    // La racine /energenie6p/ est la page passerelle (dossier passerelle/).
    base: '/energenie6p/application/',
    build: { outDir: 'dist/application' },
    plugins: [react(), VitePWA({
            registerType: 'autoUpdate',
            workbox: { globPatterns: ['**/*.{js,css,html,ico,svg,json,wasm,png}'], maximumFileSizeToCacheInBytes: 10 * 1024 * 1024, navigateFallback: 'index.html' },
            manifest: { name: 'EnerGénie6P, ancienne version', short_name: 'EnerGénie6P', start_url: './', scope: './', display: 'standalone', background_color: '#ffffff', theme_color: '#e2007a', lang: 'fr', icons: [{ src: 'pwa-192x192.png', sizes: '1024x1024', type: 'image/png', purpose: 'any' }, { src: 'pwa-512x512.png', sizes: '1024x1024', type: 'image/png', purpose: 'maskable' }] }
        })]
});
