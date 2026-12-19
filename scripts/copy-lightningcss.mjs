// Bun on Windows skips optionalDependencies, which can leave lightningcss
// without its native binary on machines where Node is a different arch than
// the Bun runtime (for example ARM64 Windows with x64 Node). This postinstall
// copies the pinned platform binary into the lightningcss package when it is
// missing. It is a no-op on Linux/macOS and when the binary already exists.
import { existsSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

if (process.platform === 'win32') {
  const target = join(
    'node_modules',
    'lightningcss',
    'lightningcss.win32-x64-msvc.node'
  );
  const src = join(
    'node_modules',
    'lightningcss-win32-x64-msvc',
    'lightningcss.win32-x64-msvc.node'
  );
  if (!existsSync(target) && existsSync(src)) {
    copyFileSync(src, target);
  }
}
