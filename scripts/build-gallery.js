// Build the offline gallery from the editable shell and standalone previews.
const fs = require('node:fs');
const path = require('node:path');
const {gzipSync} = require('node:zlib');
process.chdir(path.join(__dirname, '..'));

const read = file => fs.readFileSync(file, 'utf8');
const catalog = read('assets/references.js');
const references = JSON.parse(catalog.slice(catalog.indexOf('=') + 1).trim().replace(/;$/, ''));
const font = fs.readFileSync('assets/inter-latin.woff2').toString('base64');
const fontMarker = '__EMBEDDED_GALLERY_INTER_FONT__';
const components = {};
for (const {slug} of references) {
  const base = 'previews/' + slug;
  const html = read(base + '.html');
  const entry = {};
  for (const type of ['css', 'js']) {
    const source = read(base + '.' + type);
    const start = html.indexOf(source);
    if (start < 0) throw new Error('Sync the standalone before building: ' + base + '.' + type);
    entry[type] = [start, start + source.length];
  }
  if (html.includes(fontMarker)) throw new Error('Font marker collision in ' + base);
  entry.data = gzipSync(html.replaceAll(font, fontMarker), {level: 9}).toString('base64');
  components[slug] = entry;
}
const bundle = {
  font, fontMarker, components, guide: read('README.md'),
  licenses: ['LICENSE', 'LICENSE-components.txt', 'assets/Inter-LICENSE.txt'].map(read).join('\n\n')
};
const styles = read('assets/gallery.css').replace("url('inter-latin.woff2')", () => "url('data:font/woff2;base64," + font + "')");
const script = source => '<script>' + source.replace(/<\/script/gi, '<\\/script') + '</script>';
let page = read('scripts/gallery.html');
page = page.replace(/<link rel="stylesheet" href="assets\/gallery\.css[^"]*">/, () => '<style>' + styles + '</style>')
  .replace(/<script defer src="assets\/[^"]+"><\/script>/g, '')
  .replace('</body>', () => '<script id="gallery-data" type="application/json">' +
    JSON.stringify(bundle).replaceAll('<', '\\u003c') + '</script>\n' +
    script(catalog) + '\n' + script(read('assets/gallery.js')) + '\n</body>');
fs.writeFileSync('index.html', page);
console.log('Built index.html with ' + references.length + ' components');
