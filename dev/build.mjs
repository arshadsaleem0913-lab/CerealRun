// Run with Node after npm ci in dev/. All assets stay local, including the original licenses.
import { build } from 'esbuild';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../Oblivion Line/', import.meta.url));
const read = (p, enc = 'utf8') => readFileSync(root + p, enc);
const data = (path, type) => 'data:' + type + ';base64,' + read(path, 'base64');
const { outputFiles } = await build({
  absWorkingDir: root, entryPoints: ['js/main.js'], bundle: true, write: false,
  format: 'iife', target: 'es2021', legalComments: 'inline', charset: 'utf8'
});
const textures = Object.fromEntries(readdirSync(root + 'tex').map(n => [n, data('tex/' + n, 'image/' + n.split('.').pop().replace('jpg','jpeg'))]));
const models = Object.fromEntries(readdirSync(root + 'mdl').map(n => [n.slice(0,-5), JSON.parse(read('mdl/' + n))]));
const assets = JSON.stringify({ textures, models }).replaceAll('<','\\u003c');
const html = read('index.html')
  .replace(/<link rel="(?:module)?preload"[^>]+>\s*/g, '')
  .replace(/url\((font\/.+?\.woff2)\)/g, (_, f) => 'url(' + data(f, 'font/woff2') + ')')
  .replace('<script type="module" src="js/main.js"></script>', () =>
    '<!--\n' + read('font/OFL.txt') + '\n' + read('lib/three-LICENSE.txt') + '\n-->\n' +
    '<script>\n"use strict";\nwindow.OBLIVION_ASSETS=' + assets + ';\n' +
    outputFiles[0].text.replace(/<\/script/gi, '<\\/script') + '\n</script>');
writeFileSync(new URL('../Oblivion Line.html', import.meta.url), html);
console.log('Packed', Object.keys(models).length, 'models and', Object.keys(textures).length, 'textures into', Buffer.byteLength(html), 'bytes.');
