import { installAntiAdblockDefuser } from '@/core/antiAdblockDefuser';

export default defineUnlistedScript(() => {
  installAntiAdblockDefuser(window);
});
