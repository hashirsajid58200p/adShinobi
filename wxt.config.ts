import { defineConfig } from 'wxt';

export const UNIVERSAL_HOST_PERMISSIONS = [
  'http://*/*',
  'https://*/*',
] as const;

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  zip: {
    excludeSources: [
      'docs/**',
      'test-results/**',
      'filters/raw/**',
      '.github/**',
      '.env',
      '.env.*',
    ],
  },
  manifest: ({ browser }) => ({
    name: 'AdShinobi: Stealth Ad & Popup Blocker',
    short_name: 'AdShinobi',
    description:
      'Block ads, popups, redirects & trackers across every site with optional AI slop filtering. 100% local, zero tracking.',
    homepage_url: 'https://adshinobi.xyz',
    version: '2.0.0',
    incognito: 'spanning',
    permissions: ['storage', 'declarativeNetRequest', 'activeTab', 'scripting', 'alarms'],
    host_permissions: [...UNIVERSAL_HOST_PERMISSIONS],
    declarative_net_request: {
      rule_resources: [
        {
          id: 'easylist_1',
          enabled: true,
          path: 'rules/easylist-1.json',
        },
        {
          id: 'easylist_2',
          enabled: true,
          path: 'rules/easylist-2.json',
        },
        {
          id: 'easyprivacy_1',
          enabled: true,
          path: 'rules/easyprivacy-1.json',
        },
        {
          id: 'easyprivacy_2',
          enabled: true,
          path: 'rules/easyprivacy-2.json',
        },
        {
          id: 'ublock_core',
          enabled: true,
          path: 'rules/ublock-core.json',
        },
        {
          id: 'badware_urlhaus',
          enabled: true,
          path: 'rules/badware-urlhaus.json',
        },
        {
          id: 'popunder_redirects',
          enabled: true,
          path: 'rules/popunder-redirects.json',
        },
        {
          id: 'annoyances_streaming',
          enabled: true,
          path: 'rules/annoyances-streaming.json',
        },
        {
          id: 'ad_redirects',
          enabled: true,
          path: 'rules/ad-redirects.json',
        },
      ],
    },
    web_accessible_resources: [
      {
        resources: [
          'noop/*.js',
          'noop/*.css',
          'noop/*.gif',
          'noop/*.png',
          'noop/*.html',
          'noop/*.json',
          'noop/*.mp3',
          'noop/*.mp4',
        ],
        matches: ['http://*/*', 'https://*/*'],
        ...(browser !== 'firefox' ? { use_dynamic_url: true } : {}),
      },
    ],
    icons: {
      16: 'icons/icon-16.png',
      32: 'icons/icon-32.png',
      48: 'icons/icon-48.png',
      96: 'icons/icon-96.png',
      128: 'icons/icon-128.png',
    },
    action: {
      default_title: 'AdShinobi',
      default_icon: {
        16: 'icons/icon-16.png',
        32: 'icons/icon-32.png',
        48: 'icons/icon-48.png',
        96: 'icons/icon-96.png',
        128: 'icons/icon-128.png',
      },
    },
    ...(browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: {
              id: 'webbroom@hashirsajid58200p.github.io',
              strict_min_version: '140.0',
              data_collection_permissions: {
                required: ['none'],
              },
            },
            gecko_android: {
              strict_min_version: '142.0',
            },
          },
        }
      : {}),
  }),
});
