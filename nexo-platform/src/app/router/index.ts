import { createRouter, createWebHistory } from 'vue-router';
import { routes } from './routes';
import {
  authGuard,
  offlineExpiryGuard,
  platformGuard,
  roleGuard,
  tenantAccessGuard,
  workspaceGuard,
} from './guards';

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 };
  },
});

router.beforeEach(authGuard);
router.beforeEach(roleGuard);
router.beforeEach(workspaceGuard);
router.beforeEach(platformGuard);
router.beforeEach(tenantAccessGuard);
router.beforeEach(offlineExpiryGuard);
