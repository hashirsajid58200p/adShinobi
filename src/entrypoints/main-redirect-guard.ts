import { installMainWorldRedirectGuard } from '@/core/mainWorldGuard';

export default defineUnlistedScript(() => {
  installMainWorldRedirectGuard(window);
});
