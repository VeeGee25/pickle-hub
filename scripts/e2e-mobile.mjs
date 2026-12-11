// Maestro end-to-end flows for the mobile app on an Android emulator (Expo Go),
// against the LOCAL Supabase stack. Never points at the hosted project.
//
//   pnpm e2e:metro            start Metro wired to the local stack (leave it running)
//   pnpm e2e                  prepare the emulator and run every flow in order
//   pnpm e2e 03-search-filters.yaml        run one flow (file in apps/mobile/.maestro)
//   pnpm e2e --large-text     run with Android font size at its maximum (2.0), then restore it
//
// Needs: `pnpm db:start` (and ideally `pnpm db:reset` for clean seed data), a running
// Android emulator with Expo Go installed, Maestro (https://maestro.dev) and Java.
// See docs/testing.md → "Mobile E2E (Maestro)".
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const mobile = join(root, 'apps', 'mobile');
const flowsDir = join(mobile, '.maestro');
const isWin = process.platform === 'win32';
const METRO_PORT = 8082;

function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}

/**
 * Command + args for spawn/spawnSync. On Windows, .cmd/.bat programs (pnpm, npx,
 * maestro.bat) only run through cmd.exe, so build one quoted command line for it
 * (paths here can contain spaces, e.g. C:\Users\First Last).
 */
function command(cmd, args) {
  if (!isWin) return [cmd, args, {}];
  const quote = (a) => (/[\s"&|<>^]/.test(a) ? `"${a.replace(/"/g, '""')}"` : a);
  const line = [cmd, ...args].map(quote).join(' ');
  return ['cmd.exe', ['/d', '/s', '/c', `"${line}"`], { windowsVerbatimArguments: true }];
}

function run(cmd, args, options) {
  const [c, a, extra] = command(cmd, args);
  return spawnSync(c, a, { ...extra, ...options });
}

/** API_URL and ANON_KEY of the local stack, from `supabase status`. */
function localSupabase() {
  const res = run('pnpm', ['exec', 'supabase', 'status', '-o', 'env'], { cwd: root, encoding: 'utf8' });
  if (res.status !== 0) fail('The local Supabase stack is not running. Start it with `pnpm db:start`.');
  const env = Object.fromEntries(
    res.stdout
      .split(/\r?\n/)
      .map((l) => /^([A-Z_]+)="?(.*?)"?$/.exec(l.trim()))
      .filter(Boolean)
      .map((m) => [m[1], m[2]]),
  );
  const apiUrl = env.API_URL;
  if (!apiUrl || !env.ANON_KEY) fail('Could not read API_URL / ANON_KEY from `supabase status`.');
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(apiUrl)) {
    fail(`Refusing to run against a non-local Supabase URL: ${apiUrl}`);
  }
  return { apiUrl: apiUrl.replace('localhost', '127.0.0.1'), anonKey: env.ANON_KEY };
}

function findAdb() {
  const sdk =
    process.env.ANDROID_HOME ??
    process.env.ANDROID_SDK_ROOT ??
    (isWin ? join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk') : join(homedir(), 'Library', 'Android', 'sdk'));
  const adb = join(sdk, 'platform-tools', isWin ? 'adb.exe' : 'adb');
  return existsSync(adb) ? adb : 'adb';
}

function findMaestro() {
  const local = join(homedir(), '.maestro', 'bin', isWin ? 'maestro.bat' : 'maestro');
  return existsSync(local) ? local : 'maestro';
}

/** Maestro needs Java; fall back to the JDK bundled with Android Studio. */
function javaEnv() {
  if (process.env.JAVA_HOME) return {};
  const candidates = isWin
    ? ['C:\\Program Files\\Android\\Android Studio\\jbr']
    : ['/Applications/Android Studio.app/Contents/jbr/Contents/Home'];
  const jbr = candidates.find((p) => existsSync(p));
  return jbr ? { JAVA_HOME: jbr, PATH: `${join(jbr, 'bin')}${isWin ? ';' : ':'}${process.env.PATH}` } : {};
}

function startMetro() {
  const { apiUrl, anonKey } = localSupabase();
  console.log(`Metro on port ${METRO_PORT}, app wired to ${apiUrl} (forwarded to the emulator by \`pnpm e2e\`).`);
  const [c, a, extra] = command('npx', ['expo', 'start', '--go', '--port', String(METRO_PORT)]);
  const child = spawn(c, a, {
    ...extra,
    cwd: mobile,
    stdio: 'inherit',
    env: { ...process.env, EXPO_PUBLIC_SUPABASE_URL: apiUrl, EXPO_PUBLIC_SUPABASE_ANON_KEY: anonKey },
  });
  child.on('exit', (code) => process.exit(code ?? 0));
}

async function runFlows(args) {
  const largeText = args.includes('--large-text');
  const picked = args.filter((a) => !a.startsWith('--'));
  const { apiUrl, anonKey } = localSupabase();
  const adb = findAdb();
  const sh = (...a) => execFileSync(adb, a, { encoding: 'utf8' }).trim();

  const devices = sh('devices')
    .split(/\r?\n/)
    .slice(1)
    .filter((l) => /\tdevice$/.test(l));
  if (devices.length !== 1) fail(`Expected one running emulator/device, found ${devices.length}.`);
  if (!sh('shell', 'pm', 'list', 'packages', 'host.exp.exponent').includes('host.exp.exponent')) {
    fail('Expo Go is not installed on the emulator. Run `pnpm android` once (it installs Expo Go).');
  }
  try {
    const res = await fetch(`http://127.0.0.1:${METRO_PORT}/status`);
    if (!(await res.text()).includes('running')) throw new Error();
  } catch {
    fail(`Metro is not running on port ${METRO_PORT}. Start it in another terminal with \`pnpm e2e:metro\`.`);
  }

  // The emulator reaches Metro and Supabase on the host through adb port forwarding.
  const apiPort = new URL(apiUrl).port || '80';
  sh('reverse', `tcp:${METRO_PORT}`, `tcp:${METRO_PORT}`);
  sh('reverse', `tcp:${apiPort}`, `tcp:${apiPort}`);

  // A photo for the listing flow, and permissions so system prompts don't interrupt flows.
  sh('push', join(mobile, 'assets', 'images', 'promo-gear.jpg'), '/sdcard/Pictures/e2e-paddle.jpg');
  sh(
    'shell',
    'am',
    'broadcast',
    '-a',
    'android.intent.action.MEDIA_SCANNER_SCAN_FILE',
    '-d',
    'file:///sdcard/Pictures/e2e-paddle.jpg',
  );
  for (const p of [
    'ACCESS_FINE_LOCATION',
    'ACCESS_COARSE_LOCATION',
    'POST_NOTIFICATIONS',
    'READ_MEDIA_IMAGES',
    'CAMERA',
  ]) {
    try {
      sh('shell', 'pm', 'grant', 'host.exp.exponent', `android.permission.${p}`);
    } catch {
      // Not every permission exists on every Android version.
    }
  }

  const flows = picked.length
    ? picked.map((f) => join(flowsDir, f))
    : readdirSync(flowsDir)
        .filter((f) => /^\d\d-.*\.yaml$/.test(f))
        .sort()
        .map((f) => join(flowsDir, f));
  const runId = `r${Date.now()}`;
  const fontScale = largeText ? sh('shell', 'settings', 'get', 'system', 'font_scale') : null;
  if (largeText) sh('shell', 'settings', 'put', 'system', 'font_scale', '2.0');

  console.log(`Running ${flows.length} flow(s), RUN_ID=${runId}${largeText ? ', font scale 2.0' : ''}`);
  const res = run(
    findMaestro(),
    [
      'test',
      ...flows,
      '-e',
      `RUN_ID=${runId}`,
      '-e',
      `API_URL=${apiUrl}`,
      '-e',
      `ANON_KEY=${anonKey}`,
      '--test-output-dir',
      join(flowsDir, 'output'),
    ],
    { stdio: 'inherit', env: { ...process.env, ...javaEnv(), MAESTRO_CLI_NO_ANALYTICS: '1' } },
  );
  if (largeText)
    sh('shell', 'settings', 'put', 'system', 'font_scale', fontScale && fontScale !== 'null' ? fontScale : '1.0');
  console.log(`\nScreenshots and logs: ${join(flowsDir, 'output')}`);
  process.exit(res.status ?? 1);
}

const [mode, ...rest] = process.argv.slice(2);
if (mode === 'metro') startMetro();
else if (mode === 'run') await runFlows(rest);
else fail('Usage: node scripts/e2e-mobile.mjs metro | run [flow.yaml ...] [--large-text]');
