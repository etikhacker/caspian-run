import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const { version } = JSON.parse(read('package.json'));

test('browser entry, menu and Unity player share a release version', () => {
  const html = read('index.html');
  assert.ok(html.includes('<title>Caspian Run v' + version));
  assert.ok(html.includes('v' + version + '</div>'));
  assert.ok(html.includes('src/main.js?v=' + version + '"'));
  assert.ok(read('Unity/Assets/Editor/CaspianBuild.cs').includes('PlayerSettings.bundleVersion = "' + version + '"'));
});

test('the web game loads matching versions of the scene and the Quay meshes', () => {
  for (const source of ['main','render/scene','render/channel','render/night','render/port','render/geometry','render/waterfront']) {
    const imports = read('src/' + source + '.js').matchAll(/(?:from |new URL\()'([^']+)'/g);
    for (const [,url] of imports) {
      if (/\/(?:(?:scene|geometry|channel|night|port|waterfront|blocks|coupe)\.js|night\.mesh\.gz)(?:\?|$)/.test(url))
        assert.ok(url.endsWith('?v=' + version), source + ' imports ' + url);
    }
  }
});
