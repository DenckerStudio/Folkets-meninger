/**
 * Pick an iPhone simulator whose iOS runtime matches the active Xcode iphonesimulator SDK
 * (GitHub macos-15-intel ships Xcode 16.4 / iOS 18.x; do not boot iOS 26 betas with that toolchain).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

function run(cmd, args) {
  return execFileSync(cmd, args, { encoding: 'utf8' }).trim();
}

function parseIphoneSimulatorSdk() {
  const sdks = run('xcodebuild', ['-showsdks']);
  const match = sdks.match(/iphonesimulator(\d+\.\d+)/);
  if (!match) {
    throw new Error(`could not parse iphonesimulator SDK from:\n${sdks}`);
  }
  return match[1];
}

function runtimeVersion(runtimeKey) {
  const part = runtimeKey.split('iOS-').pop();
  if (!part) return null;
  return part.replace(/-/g, '.');
}

function listDevices() {
  return JSON.parse(run('xcrun', ['simctl', 'list', 'devices', 'available', '-j']));
}

function pickDevice(data, targetSdk) {
  const candidates = [];
  for (const [runtimeKey, devices] of Object.entries(data.devices ?? {})) {
    if (!runtimeKey.includes('iOS')) continue;
    const version = runtimeVersion(runtimeKey);
    if (!version) continue;
    for (const device of devices) {
      if (!device.isAvailable) continue;
      if (!device.name?.startsWith('iPhone')) continue;
      candidates.push({
        runtimeKey,
        version,
        name: device.name,
        udid: device.udid,
      });
    }
  }

  if (candidates.length === 0) {
    throw new Error('no available iPhone simulators found');
  }

  const exact = candidates.filter((c) => c.version === targetSdk);
  const pool = exact.length > 0 ? exact : candidates.filter((c) => c.version.startsWith(targetSdk.split('.')[0] + '.'));

  if (pool.length === 0) {
    throw new Error(
      `no simulator runtime matching iphonesimulator${targetSdk}; available: ${[...new Set(candidates.map((c) => c.version))].join(', ')}`,
    );
  }

  pool.sort((a, b) => {
    if (a.version !== b.version) return a.version.localeCompare(b.version, undefined, { numeric: true });
    return a.name.localeCompare(b.name);
  });

  const preferred = pool.find((c) => /iPhone 1[56]/.test(c.name)) ?? pool[0];
  return preferred;
}

function main() {
  const xcodeVersion = run('xcodebuild', ['-version']).split('\n')[0];
  const sdk = parseIphoneSimulatorSdk();
  const data = listDevices();
  const device = pickDevice(data, sdk);

  console.log(`${xcodeVersion}`);
  console.log(`Target iphonesimulator SDK: ${sdk}`);
  console.log(`Selected ${device.name} (${device.udid}) on ${device.version}`);

  try {
    run('xcrun', ['simctl', 'shutdown', 'all']);
  } catch {
    // no simulators were booted
  }

  try {
    run('xcrun', ['simctl', 'boot', device.udid]);
  } catch {
    // already booted
  }
  run('xcrun', ['simctl', 'bootstatus', device.udid, '-b']);

  const envPath = process.env.GITHUB_ENV;
  const lines = [
    `IOS_DEVICE_NAME=${device.name}`,
    `IOS_DEVICE_UDID=${device.udid}`,
    `IOS_PLATFORM_VERSION=${device.version}`,
    `IOS_SIMULATOR_SDK=${sdk}`,
  ];
  if (envPath) {
    fs.appendFileSync(envPath, `${lines.join('\n')}\n`);
  } else {
    for (const line of lines) console.log(line);
  }
}

main();