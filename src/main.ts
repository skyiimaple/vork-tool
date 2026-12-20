import { createApp, nextTick } from 'vue'
import { postPageView, readVisitorId, trackPageViews } from './analytics'
import { createPinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import App from './app.vue'
import './style.css'
import 'vork-ui/style.css'
const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/tools/:slug',
      redirect: (to) => ({ path: `/${String(to.params.slug)}`, query: to.query, hash: to.hash }),
    },
    { path: '/:pathMatch(.*)*', component: () => import('./tool-page.vue') },
  ],
})
trackPageViews(router, nextTick, (path) => {
  postPageView({
    site: 'tool',
    path,
    title: document.title.slice(0, 240),
    visitorId: readVisitorId(),
    apiBase: import.meta.env.VITE_ANALYTICS_API_BASE,
  })
})
createApp(App).use(createPinia()).use(router).mount('#app')
