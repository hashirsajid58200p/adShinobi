import { runTargetedScriptlets } from '@/core/scriptletRunner';

export default defineUnlistedScript(() => {
  runTargetedScriptlets(window);
});
