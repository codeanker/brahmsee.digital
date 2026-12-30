import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import basicSsl from '@vitejs/plugin-basic-ssl'
import path from 'path'
import { pluginHttp2Proxy } from './pluginHttp2Proxy'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    // Die Entwicklerleiste läge in den E2E-Tests über der Seite
    !process.env.E2E && vueDevTools(),
    vue(),
    basicSsl(),
    pluginHttp2Proxy(),
  ],
  resolve: {
    alias: [{ find: '@', replacement: path.resolve(__dirname, 'src') }],
  },
  server: {
    port: 8080,
    host: '0.0.0.0',
    https: true,
    proxy: {
      '/api': {
        target: process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:3030',
        ws: true,
      },
    },
  },
  css: {
    devSourcemap: true,
  },
})
