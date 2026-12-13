import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const read = path => readFileSync(path, 'utf8');
const data = (name, type) => 'data:' + type + ';base64,' + readFileSync('assets/' + name, 'base64');
const assets = {
  font: data('CrawlJP.woff2', 'font/woff2'),
  sky: data('firmament.webp', 'image/webp'),
  planet: data('planet.webp', 'image/webp'),
  music: data('score.m4a', 'audio/mp4'),
};
const scripts = ['story', 'lettering', 'shaders', 'renderer', 'audio', 'writer', 'export', 'app'];
const program = scripts.map(name => read('src/' + name + '.js')).join('\n');
let html = read('src/studio.html');
for (const [marker, content] of [
  ['/*css*/', read('src/studio.css')],
  ['<!--script-->', '<script>\n"use strict";\nconst ASSETS=' + JSON.stringify(assets) + ';\n' + program + '\n</script>'],
  ['<!--license-->', read('assets/font-license.txt')],
]) {
  if (!html.includes(marker)) throw new Error('Missing template marker ' + marker);
  html = html.replace(marker, () => content);
}

const output = 'docs/index.html';
if (process.argv.includes('--check')) {
  if (read(output) !== html) throw new Error('Run node build.mjs to regenerate ' + output);
  console.log('Verified ' + output);
} else {
  mkdirSync('docs', { recursive: true });
  writeFileSync(output, html);
  console.log('Built ' + output);
}
