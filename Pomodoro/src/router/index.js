/**
 * router/index.js
 *
 * Automatic routes for ./src/pages/*.vue
 */

import { createRouter, createWebHashHistory } from 'vue-router'
import { routes } from 'vue-router/auto-routes'

const router = createRouter({
    history: createWebHashHistory(import.meta.env.BASE_URL),
    routes,
})

router.afterEach(to => {
    document.title = to.meta?.title ? `森息番茄鐘 | ${to.meta.title}` : '森息番茄鐘'
})

export default router
