import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// Served at josephjackman.com/games/SkiSnowboardXtreme/ (the games repo publishes `site/` from this repo's `ready` branch).
const BASE = '/games/SkiSnowboardXtreme/';
// Accounts, cloud saves and the online room relay are Shoallhell's server (shared accounts, game id `sx`).
const SERVER = process.env.SHOALLHELL_SERVER || 'http://localhost:3031';

/** major.minor from package.json; the last number counts the commits since the one that set that version (so a new
 * version starts at .0) */
function gameVersion(): string {
  const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
  const [major = '1', minor = '0'] = pkg.version.split('.');
  try {
    const git = (...a: string[]) => execFileSync('git', a, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    const head = git('rev-parse', '--short', 'HEAD');
    // the commit where package.json got this version
    const from = git('log', '-1', '--format=%H', '-S', `"version": "${pkg.version}"`, '--', 'package.json');
    const n = from ? git('rev-list', '--count', `${from}..HEAD`) : git('rev-list', '--count', 'HEAD');
    return `${major}.${minor}.${n} (${head})`;
  } catch {
    return pkg.version;
  }
}

export default defineConfig({
  base: BASE,
  define: { __GAME_VERSION__: JSON.stringify(gameVersion()) },
  build: { target: 'es2022', outDir: 'dist', sourcemap: false, chunkSizeWarningLimit: 2000 },
  server: {
    port: 5192,
    strictPort: true,
    proxy: {
      '/games/shoallhell/api': { target: SERVER, changeOrigin: true },
      '/games/shoallhell/socket.io': { target: SERVER, ws: true, changeOrigin: true },
    },
  },
  preview: { port: 4192 },
});
