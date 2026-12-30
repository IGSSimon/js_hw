import { fileURLToPath, URL } from 'node:url'
import Vue from '@vitejs/plugin-vue'
import Fonts from 'unplugin-fonts/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import Vuetify, { transformAssetUrls } from 'vite-plugin-vuetify'
import VueRouter from 'vue-router/vite'

// https://vitejs.dev/config/
export default defineConfig({
    base: './',
    plugins: [
        VueRouter({ dts: false }),
        Vue({
            template: { transformAssetUrls },
        }),
        Vuetify({
            autoImport: true,
            styles: {
                configFile: 'src/styles/settings.scss',
            },
        }),
        Fonts({
            fontsource: {
                families: [
                    {
                        name: 'Roboto',
                        weights: [300, 400, 500, 700],
                        styles: ['normal'],
                    },
                    {
                        name: 'IBM Plex Mono',
                        weights: [400, 500, 600],
                        styles: ['normal'],
                    },
                ],
            },
        }),
        VitePWA({
            devOptions: {
                enabled: true,
            },
            registerType: 'autoUpdate',
            workbox: {
                cleanupOutdatedCaches: true,
                globPatterns: ['**/*'],
                ignoreURLParametersMatching: [/.*/],
            },
            manifest: {
                name: '森息番茄鐘 | 森林系專注計時器',
                short_name: '森息番茄鐘',
                description: '森林系清新舒適風格的番茄鐘專注計時器',
                icons: [
                    {
                        src: './web-app-manifest-192x192.png',
                        sizes: '192x192',
                        type: 'image/png',
                    },
                    {
                        src: './web-app-manifest-512x512.png',
                        sizes: '512x512',
                        type: 'image/png',
                    },
                ],
                theme_color: '#F3F6F0',
                background_color: '#F3F6F0',
                display: 'standalone',
                start_url: './',
                scope: './',
            },
        }),
    ],
    define: { 'process.env': {} },
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('src', import.meta.url)),
        },
        extensions: ['.js', '.json', '.jsx', '.mjs', '.vue'],
    },
    server: {
        port: 3000,
    },
})
