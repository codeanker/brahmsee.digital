import './assets/farbwelten.css'
import './assets/farbwelten-formular.css'
import './assets/main.scss'

import { createApp } from 'vue'
import { VueQueryPlugin } from '@tanstack/vue-query'
import App from './App.vue'
import { queryClient } from './queryClient'
import router from './router'
import PrimeVue from 'primevue/config'

// Gilt auch auf Seiten ohne den Schalter dafür
if (localStorage.getItem('darkMode') === 'true') document.documentElement.classList.add('dark')

createApp(App)
  .use(router)
  .use(PrimeVue)
  .use(VueQueryPlugin, { queryClient })
  .mount('#app')

// Set Document Title relate to the Hostname
document.title = window.location.hostname
