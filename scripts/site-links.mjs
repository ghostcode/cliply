#!/usr/bin/env node
/**
 * 让 site/index.html 的下载链接与 site/downloads/ 里的真实文件保持一致。
 *
 *   node scripts/site-links.mjs [version] [--prune]
 *
 * - version 省略时从安装包文件名推断（取出现次数最多的版本）
 * - 按文件名归类到 4 个平台，改写 6 处 href 与 LOCAL_SIZES 大小
 * - --prune 删除 site/downloads/ 中不属于目标版本的旧安装包
 *
 * 本地发布与 CI 的 sync-assets 工作流共用此脚本，避免两处逻辑分叉。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DL = path.join(ROOT, 'site', 'downloads');
const HTML = path.join(ROOT, 'site', 'index.html');
const VER = '\\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.-]+)?';

// 顺序有意义：arm64 要在通用 dmg 之前匹配
const PATTERNS = [
  { asset: 'exe', re: new RegExp(`^Cliply-Setup-(${VER})\\.exe$`) },
  { asset: 'mac-arm', re: new RegExp(`^Cliply-(${VER})-arm64\\.dmg$`) },
  { asset: 'mac-x64', re: new RegExp(`^Cliply-(${VER})\\.dmg$`) },
  { asset: 'linux', re: new RegExp(`^Cliply-(${VER})\\.tar\\.gz$`) }
];

const args = process.argv.slice(2);
const prune = args.includes('--prune');
const explicit = args.find(a => !a.startsWith('--'));
const target = explicit ? explicit.replace(/^v/, '') : null;

if (!fs.existsSync(DL)) {
  console.error('site/downloads/ 不存在');
  process.exit(1);
}

const files = fs.readdirSync(DL).map(name => {
  for (const p of PATTERNS) {
    const m = p.re.exec(name);
    if (m) return { name, asset: p.asset, version: m[1], size: fs.statSync(path.join(DL, name)).size };
  }
  return { name, asset: null, version: null, size: fs.statSync(path.join(DL, name)).size };
});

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
console.log(`目标版本 ${version}；识别到 ${Object.keys(byAsset).length}/4 个平台安装包`);

let html = fs.readFileSync(HTML, 'utf8');
const original = html;
let hits = 0;

// 2 个主 CTA 按钮
html = html.replace(/(<a[^>]*\bdata-dl-exe\b[^>]*href=")downloads\/[^"]+(")/g, (_, a, b) => {
  if (!byAsset.exe) return _;
  hits++;
  return a + 'downloads/' + byAsset.exe.name + b;
});

// 4 个平台卡片
html = html.replace(/(<a[^>]*\bdata-asset="([^"]+)"[^>]*href=")downloads\/[^"]+(")/g, (whole, a, asset, b) => {
  const f = byAsset[asset];
  if (!f) {
    console.warn(`  ! ${asset} 缺少 ${version} 安装包，保留原链接`);
    return whole;
  }
  hits++;
  return a + 'downloads/' + f.name + b;
});

// 大小按实际文件计算，写进 LOCAL_SIZES
// 目标版本缺失的平台保留原大小（本地发布时只有 Windows 包是新版，其余等 CI 同步）
const oldSizes = {};
const cur = /var LOCAL_SIZES = \{([^}]*)\};/.exec(html);
if (cur) {
  for (const m of cur[1].matchAll(/['"]?([A-Za-z0-9_-]+)['"]?:\s*'([^']+)'/g)) oldSizes[m[1]] = m[2];
}
const sizes = { ...oldSizes };
for (const asset of ['exe', 'mac-arm', 'mac-x64', 'linux']) {
  if (byAsset[asset]) sizes[asset] = Math.round(byAsset[asset].size / 1048576) + ' MB';
}
const order = ['exe', 'mac-arm', 'mac-x64', 'linux'];
const keys = [...order.filter(k => k in sizes), ...Object.keys(sizes).filter(k => !order.includes(k))];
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
  console.log(`  site/index.html 已更新（命中 ${hits} 处）；大小 ${JSON.stringify(sizes)}`);
} else {
  console.log('  site/index.html 已一致，无需改动');
}

if (prune) {
  if (Object.keys(byAsset).length !== PATTERNS.length) {
    console.error('--prune 需要目标版本的 4 个平台安装包齐全，已跳过清理以免页面断链');
    process.exit(1);
  }
  const stale = files.filter(f => f.version && f.version !== version);
  for (const f of stale) {
    fs.unlinkSync(path.join(DL, f.name));
    console.log('  已清理旧版: ' + f.name);
  }
  if (!stale.length) console.log('  无旧版安装包需清理');
}
