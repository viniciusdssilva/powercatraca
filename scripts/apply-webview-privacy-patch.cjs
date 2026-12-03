/* global __dirname */
const { spawnSync } = require('node:child_process');
const { join, resolve } = require('node:path');

const root = resolve(__dirname, '..');
const patch = join(root, 'patches', 'react-native-webview-14.0.1.patch');
const dependency = 'node_modules/react-native-webview';

function apply(...options) {
  return spawnSync('git', ['apply', '--directory=' + dependency, ...options, patch], {
    cwd: root,
    encoding: 'utf8',
  });
}

function checkPatch() {
  const { version } = require(join(root, dependency, 'package.json'));
  if (version !== '14.0.1') {
    throw new Error('Revise a política do portal para esta versão de react-native-webview.');
  }
  const result = apply('--reverse', '--check');
  if (result.error) throw result.error;
  return result.status === 0;
}

function verifyPortalPatch() {
  if (!checkPatch()) {
    throw new Error('A proteção da WebView não está aplicada. Execute npm run postinstall.');
  }
}

function installPortalPatch() {
  if (checkPatch()) return;
  const result = apply();
  if (result.status !== 0) {
    throw new Error(result.stderr || result.error?.message || 'Falha ao proteger a WebView.');
  }
  verifyPortalPatch();
}

module.exports = { verifyPortalPatch };

if (require.main === module) {
  if (process.argv.includes('--check')) verifyPortalPatch();
  else installPortalPatch();
}
