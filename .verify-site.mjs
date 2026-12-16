import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync('site/index.html', 'utf8');
const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const manifest = JSON.parse(fs.readFileSync('site/downloads/latest.json', 'utf8'));

function makeEl(attrs = {}) {
  const el = {
    _attrs: { ...attrs },
    dataset: {},
    textContent: '',
    hidden: false,
    children: [],
    classList: { toggle() {}, add() {}, remove() {} },
    setAttribute(k, v) { this._attrs[k] = String(v); },
    getAttribute(k) { return this._attrs[k]; },
    hasAttribute(k) { return k in this._attrs; },
    addEventListener() {},
    appendChild(child) { this.children.push(child); this.textContent += child.textContent || ''; return child; },
    querySelector(sel) { return sel === '.size' ? this._size : null; },
    querySelectorAll() { return []; },
    _size: null
  };
  for (const [k, v] of Object.entries(attrs)) el.dataset[k.replace(/^data-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v;
  return el;
}

const links = [];
for (const key of ['exe', 'exe']) {
  const e = makeEl(key === 'exe' ? { 'data-dl-exe': '' } : {});
  e._size = makeEl();
  links.push({ key: 'exe', el: e });
}
for (const key of ['exe', 'mac-arm', 'mac-x64', 'linux']) {
  const e = makeEl({ 'data-asset': key });
  e._size = makeEl();
  links.push({ key, el: e });
}
const versionEl = makeEl();
const year = makeEl();
const toggle = makeEl();

const document = {
  documentElement: { lang: '' },
  title: '',
  getElementById(id) {
    if (id === 'dl-version') return versionEl;
    if (id === 'year') return year;
    if (id === 'lang-toggle') return toggle;
    if (id === 'win-count') return makeEl();
    return null;
  },
  querySelectorAll(sel) {
    if (sel === '[data-dl-exe], [data-asset]') return links.map(l => l.el);
    if (sel === '.dl-item') return links.slice(2).map(l => l.el);
    return [];
  },
  querySelector() { return null; },
  createElement() { return makeEl(); },
  createTextNode(text) { return { textContent: text }; }
};

const fetchMock = (url) => {
  if (url === 'downloads/latest.json') {
    return Promise.resolve({ ok: true, json: () => Promise.resolve(manifest) });
  }
  return Promise.reject(new Error('offline'));
};

const sandbox = {
  document,
  window: { fetch: fetchMock },
  fetch: fetchMock,
  localStorage: { getItem: () => null, setItem() {} },
  navigator: { language: 'en-US' },
  Date,
  console
};
vm.createContext(sandbox);
vm.runInContext(code, sandbox);
await new Promise(r => setImmediate(r));

let failed = 0;
for (const { key, el } of links) {
  const want = 'downloads/' + manifest.assets[key].file;
  const okHref = el._attrs.href === want;
  const okDownload = el._attrs.download === manifest.assets[key].file;
  const okSize = el._size && el._size.textContent === manifest.assets[key].size;
  if (!okHref || !okDownload || !okSize) {
    failed++;
    console.log(`FAIL ${key}: href=${el._attrs.href} download=${el._attrs.download} size=${el._size?.textContent}`);
  }
}
const okVersion = versionEl.textContent.includes('v' + manifest.version) && versionEl.hidden === false;
if (!okVersion) { failed++; console.log(`FAIL version line: "${versionEl.textContent}" hidden=${versionEl.hidden}`); }

console.log(`checked ${links.length} links + version line; lang=${document.documentElement.lang}`);
console.log(failed ? `${failed} FAILURES` : 'ALL OK: 6 处下载链接均指向 latest.json 最新版本，离线降级正常');
process.exit(failed ? 1 : 0);
