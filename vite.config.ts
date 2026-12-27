import preact from '@preact/preset-vite';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { devServer } from './dev/server.ts';

/** TVs load the app from a local file, where module scripts don't run. Ship a classic script. */
const classicScript = (): Plugin => ({
  name: 'classic-script',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html) =>
      html
        .replace(/<script type="module" crossorigin/g, '<script defer')
        .replace(/<link rel="stylesheet" crossorigin/g, '<link rel="stylesheet"'),
  },
});

/** The scripts that run inside YouTube's page and the viewer's own tabs, both shared with the phone app. Each checks where it is. */
const youtubeScript = (fileName?: string): Plugin => ({
  name: 'youtube-script',
  apply: 'build',
  generateBundle() {
    if (!fileName) return;
    const shared = (file: string) => readFileSync(`mobile/shared/src/commonMain/composeResources/files/${file}`, 'utf8');
    const youtube = shared('youtube.js');
    const adHosts = shared('adhosts.txt');
    const list = adHosts.trim().split('\n').map((host) => `'${host}'`).join(',');
    const webtab = shared('webtab.js').replace('/* AD_HOSTS */', list);
    this.emitFile({ type: 'asset', fileName, source: `${youtube}\n${webtab}` });
    // Android can refuse these servers itself, before the page asks.
    if (fileName === 'youtube.js') this.emitFile({ type: 'asset', fileName: 'adhosts.txt', source: adHosts });
  },
});

/**
 * One app, three TVs. `vite build` makes the LG one; `--mode tizen` and `--mode android`
 * the others. `browser` is the oldest engine that TV family runs.
 */
const TARGETS = {
  webos: { outDir: 'dist', publicDir: 'webos', browser: 'chrome79', youtube: 'webOSUserScripts/userScript.js' }, // LG 2021 and newer
  tizen: { outDir: 'dist-tizen', publicDir: 'tizen', browser: 'chrome69', youtube: undefined }, // Samsung 2020 and newer
  android: { outDir: 'android/app/src/main/assets/www', publicDir: false as const, browser: 'chrome79', youtube: 'youtube.js' },
};

export default defineConfig(({ mode }) => {
  const target = TARGETS[mode as keyof typeof TARGETS] ?? TARGETS.webos;
  return {
    base: './',
    publicDir: target.publicDir,
    plugins: [preact(), classicScript(), youtubeScript(target.youtube), devServer()],
    // Always this address: left alone it is sometimes [::1] instead, and the preview pages need to know.
    server: { host: '127.0.0.1', port: 5173, strictPort: true },
    build: {
      outDir: target.outDir,
      emptyOutDir: true,
      target: target.browser,
      cssTarget: target.browser,
      modulePreload: false,
      chunkSizeWarningLimit: 1500,
      rolldownOptions: { output: { format: 'iife' as const } },
    },
  };
});
