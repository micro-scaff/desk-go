import { copyFileSync, existsSync, readdirSync } from 'node:fs';
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { get } from 'node:http';
import path from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const nativeRoot = path.join(projectRoot, 'harmony');
const cli = path.join(projectRoot, 'node_modules/react-native/cli.js');
const port = 8082;
const children = new Set<ChildProcess>();
const startupErrors = new WeakMap<ChildProcess, Error>();

function start(command: string, args: string[], cwd = projectRoot, env = process.env, interactive = true): ChildProcess {
  const child = spawn(command, args, {
    cwd, env, detached: true,
    stdio: interactive ? 'inherit' : ['ignore', 'inherit', 'inherit'],
  });
  children.add(child);
  child.once('exit', () => children.delete(child));
  child.once('error', (error) => {
    children.delete(child);
    startupErrors.set(child, error);
  });
  return child;
}

function stop(child: ChildProcess): void {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch {
    child.kill('SIGTERM');
  }
}

function run(command: string, args: string[], cwd = projectRoot, env = process.env): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const child = start(command, args, cwd, env);
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${path.basename(command)} 执行失败（${signal ?? code}）。`));
    });
  });
}

const signals: [NodeJS.Signals, number][] = [['SIGINT', 130], ['SIGTERM', 143]];
for (const [signal, code] of signals) {
  process.once(signal, () => {
    for (const child of children) stop(child);
    process.exit(code);
  });
}

function getToolchain() {
  const sdk = process.env.DEVECO_SDK_HOME || [
    '/Applications/DevEco-Studio.app/Contents/sdk',
    '/Applications/DevEco Studio.app/Contents/sdk',
  ].find(existsSync);
  if (!sdk || !existsSync(sdk)) {
    throw new Error('未找到鸿蒙 SDK。请安装 DevEco Studio 和 SDK；安装在其他位置时设置 DEVECO_SDK_HOME 为 Contents/sdk，然后重新运行此命令。');
  }
  const tools = path.resolve(sdk, '../tools');
  const node = [path.join(tools, 'node/bin/node'), path.join(tools, 'node/node')].find(existsSync);
  const ohpm = path.join(tools, 'ohpm/bin/ohpm');
  const hvigor = path.join(tools, 'hvigor/bin/hvigorw.js');
  const javaHome = process.env.JAVA_HOME || path.resolve(sdk, '../jbr/Contents/Home');
  if (!node || !existsSync(ohpm) || !existsSync(hvigor)) {
    throw new Error(`DevEco 工具不完整，请在 IDE 中完成安装：${tools}`);
  }
  if (!existsSync(path.join(javaHome, 'bin/java'))) {
    throw new Error(`未找到 Java 运行环境，请检查 DevEco JBR 或 JAVA_HOME：${javaHome}`);
  }
  return { sdk, node, ohpm, hvigor, javaHome };
}

async function ensureDependencies() {
  const required = [
    'react-native/cli.js', 'typescript/bin/tsc',
    '@react-native-oh/react-native-harmony/react_native_openharmony.har',
    '@react-native-oh/react-native-harmony-cli/package.json',
  ];
  if (required.every((file) => existsSync(path.join(projectRoot, 'node_modules', file)))) return;
  console.log('首次运行，自动安装鸿蒙依赖…');
  await run('npx', ['--yes', '@expo/agent-cli', 'install', '--no-agent-skills', '--no-impact', '--no-followups']);
}

async function assertConnectedDevice(sdk: string, env: NodeJS.ProcessEnv): Promise<void> {
  const hdc = readdirSync(sdk)
    .map((directory) => path.join(sdk, directory, 'openharmony/toolchains/hdc'))
    .find(existsSync);
  if (!hdc) throw new Error('未找到 hdc，请在 DevEco 中安装完整的 OpenHarmony 工具链。');
  const targets = await new Promise<string>((resolve, reject) => {
    execFile(hdc, ['list', 'targets'], { env }, (error, stdout) => error ? reject(error) : resolve(stdout));
  });
  if (!targets.trim() || targets.includes('[Empty]') || targets.includes('[Fail]')) {
    throw new Error('未连接鸿蒙设备。请在 DevEco Device Manager 启动模拟器或连接真机，然后重新运行 npm run harmony。');
  }
}

function getMetroStatus(): Promise<string | null> {
  return new Promise((resolve) => {
    const request = get(`http://127.0.0.1:${port}/status`, { timeout: 1000 }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk: string) => { body += chunk; });
      response.once('end', () => resolve(response.statusCode === 200 ? body : null));
      response.once('error', () => resolve(null));
    });
    request.once('timeout', () => request.destroy());
    request.once('error', () => resolve(null));
  });
}

async function waitForMetro(server: ChildProcess): Promise<void> {
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null || server.signalCode !== null) throw new Error('鸿蒙 Metro 启动失败。');
    const startupError = startupErrors.get(server);
    if (startupError) throw startupError;
    const status = await getMetroStatus();
    if (status === 'packager-status:running') return;
    await delay(250);
  }
  throw new Error('等待鸿蒙 Metro 超时。');
}

async function assertPortAvailable() {
  await new Promise<void>((resolve, reject) => {
    const server = createServer();
    server.once('error', (error: NodeJS.ErrnoException) => reject(new Error(
      error.code === 'EADDRINUSE'
        ? `${port} 端口已被占用，请先停止占用它的服务。`
        : `无法监听 ${port} 端口：${error.message}`,
      { cause: error },
    )));
    server.listen(port, () => server.close((error) => error ? reject(error) : resolve()));
  });
}

async function main() {
  const mode = process.argv[2];
  if (mode !== 'dev' && mode !== 'build') throw new Error('在仓库根目录使用 npm run harmony 或 npm run build:harmony。');
  const profile = path.join(nativeRoot, 'build-profile.json5');
  if (!existsSync(profile)) copyFileSync(path.join(nativeRoot, 'build-profile.template.json5'), profile);
  const toolchain = getToolchain();
  const env = {
    ...process.env,
    DEVECO_SDK_HOME: toolchain.sdk,
    JAVA_HOME: toolchain.javaHome,
    PATH: [path.join(toolchain.javaHome, 'bin'), process.env.PATH].filter(Boolean).join(path.delimiter),
  };
  await ensureDependencies();
  const tsc = path.join(projectRoot, 'node_modules/typescript/bin/tsc');
  await run(process.execPath, [tsc, '--noEmit', '--project', 'tsconfig.json']);

  if (mode === 'dev') {
    await assertConnectedDevice(toolchain.sdk, env);
    await assertPortAvailable();
    const metro = start(process.execPath, [cli, 'start', '--port', String(port)], projectRoot, env, false);
    try {
      await waitForMetro(metro);
      await run(process.execPath, [cli, 'run-harmony', '--port', String(port), '--no-packager', ...process.argv.slice(3)], projectRoot, env);
      console.log('Metro 运行中，修改共享页面即可刷新。按 Ctrl+C 停止。');
      await new Promise<void>((resolve, reject) => {
        if (metro.exitCode !== null || metro.signalCode !== null) return reject(new Error('鸿蒙 Metro 已退出。'));
        metro.once('exit', (code) => code === 0 ? resolve() : reject(new Error('鸿蒙 Metro 意外退出。')));
      });
    } finally {
      stop(metro);
    }
  } else {
    await run(process.execPath, [cli, 'bundle-harmony', '--entry-file', 'index.ts', '--dev', 'false', '--js-engine', 'any']);
    await run(toolchain.ohpm, ['install', '--all'], nativeRoot, env);
    await run(toolchain.node, [toolchain.hvigor,
      '-p', 'module=entry@default', '-p', 'product=default',
      '-p', 'buildMode=release', '-p', 'requiredDeviceType=phone', 'assembleHap',
    ], nativeRoot, env);
    const output = path.join(nativeRoot, 'entry/build/default/outputs/default');
    if (!existsSync(output) || !readdirSync(output).some((file) => file.endsWith('.hap'))) {
      throw new Error('原生构建结束，但没有找到 HAP 产物，请检查 DevEco 构建输出。');
    }
    console.log(`HAP 输出目录：${output}`);
  }
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  for (const child of children) stop(child);
}
