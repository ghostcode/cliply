#!/usr/bin/env node
/**
 * 让 site/index.html 的下载链接与 site/downloads/ 里的真实文件保持一致，
 * 并生成 downloads/latest.json 供宣传页在运行时把链接指向最新版本。
 *
 *   node scripts/site-links.mjs [version] [--prune]
 *
 * - version 省略时从安装包文件名推断（取出现次数最多的版本）
 * - 按文件名归类到 4 个平台，改写 6 处 href 与 LOCAL_SIZES 大小
 * - 生成 latest.json：版本 + 四平台安装包文件名与大小
 * - --prune 删除 site/downloads/ 中不属于目标版本的旧安装包（要求 4/4 齐全）
 *
 * 本地发布与 CI 的 sync-assets 工作流共用此脚本，避免两处逻辑分叉。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DL = path.join(ROOT, 'site', 'downloads');
const HTML = path.join(ROOT, 'site', 'index.html');
const MANIFEST = path.join(DL, 'latest.json');
const VER = '\\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.-]+)?';

// 顺序有意义：arm64 要在通用 dmg 之前匹配
const PATTERNS = [
  { asset: 'exe', re: new RegExp(`^Cliply-Setup-(${VER})\\.exe$`), name: v => `Cliply-Setup-${v}.exe` },
  { asset: 'mac-arm', re: new RegExp(`^Cliply-(${VER})-arm64\\.dmg$`), name: v => `Cliply-${v}-arm64.dmg` },
  { asset: 'mac-x64', re: new RegExp(`^Cliply-(${VER})\\.dmg$`), name: v => `Cliply-${v}.dmg` },
  { asset: 'linux', re: new RegExp(`^Cliply-(${VER})\\.tar\\.gz$`), name: v => `Cliply-${v}.tar.gz` }
];
const ASSETS = PATTERNS.map(p => p.asset);

const args = process.argv.slice(2);
const prune = args.includes('--prune');
const explicit = args.find(a => !a.startsWith('--'));
const target = explicit ? explicit.replace(/^v/, '') : null;

if (!fs.existsSync(DL)) {
  console.error('site/downloads/ 不存在');
  process.exit(1);
}

const files = fs.readdirSync(DL).map(name => {
  if (name === 'latest.json') return null;
  for (const p of PATTERNS) {
    const m = p.re.exec(name);
    if (m) return { name, asset: p.asset, version: m[1], size: fs.statSync(path.join(DL, name)).size };
  }
  return { name, asset: null, version: null, size: fs.statSync(path.join(DL, name)).size };
}).filter(Boolean);

const counts = new Map();
for (const f of files) if (f.version) counts.set(f.version, (counts.get(f.version) || 0) + 1);
if (!counts.size) {
  console.error('site/downloads/ 中没有可识别的安装包');
  process.exit(1);
}
const version = target || [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
if (target && !counts.has(target)) {
  console.error(`指定版本 ${target} 在 site/downloads/ 中没有对应安装包`);
  process.exit(1);
}

const byAsset = {};
for (const f of files) if (f.version === version && f.asset) byAsset[f.asset] = f;
console.log(`目标版本 ${version}；本地识别到 ${Object.keys(byAsset).length}/4 个平台安装包`);

// --prune 必须四平台齐全，否则拒绝清理以免线上页面断链
if (prune && Object.keys(byAsset).length !== PATTERNS.length) {
  console.error('--prune 需要目标版本的 4 个平台安装包齐全，已跳过清理以免页面断链');
  process.exit(1);
}

let html = fs.readFileSync(HTML, 'utf8');
const original = html;
let hits = 0;

// 目标平台的文件名：本地有实际文件就用真实文件名，否则按命名规则推导。
// 这样本地只有 Windows 包时，宣传页的静态兜底链接也能全部指向目标版本。
const expected = {};
for (const p of PATTERNS) expected[p.asset] = p.name(version);
const fileName = asset => byAsset[asset]?.name || expected[asset];

// 2 个主 CTA 按钮
html = html.replace(/(<a[^>]*\bdata-dl-exe\b[^>]*href=")downloads\/[^"]+(")/g, (_, a, b) => {
  hits++;
  return a + 'downloads/' + fileName('exe') + b;
});

// 4 个平台卡片
html = html.replace(/(<a[^>]*\bdata-asset="([^"]+)"[^>]*href=")downloads\/[^"]+(")/g, (whole, a, asset, b) => {
  if (!ASSETS.includes(asset)) return whole;
  hits++;
  return a + 'downloads/' + fileName(asset) + b;
});

// 大小按实际文件计算，写进 LOCAL_SIZES；目标版本缺失的平台保留原大小
const oldSizes = {};
const cur = /var LOCAL_SIZES = \{([^}]*)\};/.exec(html);
if (cur) {
  for (const m of cur[1].matchAll(/['"]?([A-Za-z0-9_-]+)['"]?:\s*'([^']+)'/g)) oldSizes[m[1]] = m[2];
}
const sizes = { ...oldSizes };
for (const asset of ASSETS) {
  if (byAsset[asset]) sizes[asset] = Math.round(byAsset[asset].size / 1048576) + ' MB';
}
const keys = [...ASSETS.filter(k => k in sizes), ...Object.keys(sizes).filter(k => !ASSETS.includes(k))];
const sizeLine = 'var LOCAL_SIZES = { ' + keys
  .map(k => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : "'" + k + "'") + ": '" + sizes[k] + "'")
  .join(', ') + ' };';
const sizeRe = /var LOCAL_SIZES = \{[^}]*\};/;
if (sizeRe.test(html)) {
  const next = html.replace(sizeRe, sizeLine);
  if (next !== html) { html = next; hits++; }
} else {
  console.warn('  ! 未找到 LOCAL_SIZES 定义');
}

if (html !== original) {
  fs.writeFileSync(HTML, html);
  console.log(`  site/index.html 已更新（命中 ${hits} 处）；静态链接指向 ${version}；大小 ${JSON.stringify(sizes)}`);
} else {
  console.log('  site/index.html 已一致，无需改动');
}

// 生成 latest.json：宣传页运行时据此把 6 处下载链接指向最新版本
const manifest = {
  version,
  tag: 'v' + version,
  assets: Object.fromEntries(ASSETS.map(asset => [asset, {
    file: fileName(asset),
    size: sizes[asset] || ''
  }]))
};
const manifestText = JSON.stringify(manifest, null, 2) + '\n';
if (!fs.existsSync(MANIFEST) || fs.readFileSync(MANIFEST, 'utf8') !== manifestText) {
  fs.writeFileSync(MANIFEST, manifestText);
  console.log(`  site/downloads/latest.json 已写入（${version}，${ASSETS.length} 个平台）`);
} else {
  console.log('  site/downloads/latest.json 已一致，无需改动');
}

if (prune) {
  const stale = files.filter(f => f.version && f.version !== version);
  for (const f of stale) {
    fs.unlinkSync(path.join(DL, f.name));
    console.log('  已清理旧版: ' + f.name);
  }
  if (!stale.length) console.log('  无旧版安装包需清理');
}
