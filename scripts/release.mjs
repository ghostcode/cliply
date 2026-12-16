#!/usr/bin/env node
/**
 * 构建发布版本：按改动情况自动递增语义化版本号，构建安装包到 site/downloads/。
 *
 *   node scripts/release.mjs              # 完整发布（提交 + 打 tag + 推送，触发 CI 补齐三平台）
 *   node scripts/release.mjs --dry-run    # 只打印版本判定与执行计划
 *   node scripts/release.mjs --no-publish # 只做本地（提交，但不打 tag / 不推送）
 *   node scripts/release.mjs --bump=minor # 手动指定递增级别，覆盖自动判定
 *
 * 版本判定基于「自最新 v* 标签以来的提交 + 工作区改动」：
 *   major — BREAKING CHANGE / type!: / 破坏性 / 不兼容
 *   minor — feat: / 新增功能 / 新功能 / feature
 *   patch — 其余改动（修复、文档、宣传页、图标、CI、构建配置等）
 *   无改动则不发版。
 *
 * 本地只构建 Windows 安装包；打 tag 后由 release.yml 构建三平台并发布 Release，
 * 再由 sync-assets.yml 把四个包同步回 site/downloads/ 并自动改写宣传页链接。
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const DRY = args.includes('--dry-run');
const NO_PUBLISH = args.includes('--no-publish');
const FORCE = (args.find(a => a.startsWith('--bump=')) || '').split('=')[1];

function run(cmd, argv, opts = {}) {
  // Windows 上 npx 是 .cmd 批处理，必须经 shell 执行；git / node 是 .exe，直接调用避免参数被二次解析
  const shell = process.platform === 'win32' && cmd === 'npx';
  const r = spawnSync(cmd, argv, { cwd: ROOT, encoding: 'utf8', stdio: 'pipe', shell, ...opts });
  if (r.status !== 0) {
    console.error(`命令失败: ${cmd} ${argv.join(' ')}\n${(r.stderr || r.stdout || '').slice(-2000)}`);
    process.exit(1);
  }
  return (r.stdout || '').trim();
}
const git = (...a) => run('git', a);
const log = (...a) => console.log(...a);

/* ---------- 1. 找到基准版本 ---------- */
function parseVer(s) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(s);
  return m ? { raw: s, major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] || null } : null;
}
function cmpVer(a, b) {
  for (const k of ['major', 'minor', 'patch']) if (a[k] !== b[k]) return a[k] - b[k];
  if (a.pre === b.pre) return 0;
  return a.pre === null ? 1 : b.pre === null ? -1 : a.pre.localeCompare(b.pre);
}

const tags = git('tag', '-l', 'v*').split('\n').filter(Boolean)
  .map(parseVer).filter(Boolean).sort(cmpVer);
if (!tags.length) {
  console.error('找不到 v* 语义化标签，无法判定基准版本');
  process.exit(1);
}
const base = tags[tags.length - 1];
const baseTag = base.raw.startsWith('v') ? base.raw : 'v' + base.raw;
const baseVersion = `${base.major}.${base.minor}.${base.patch}${base.pre ? '-' + base.pre : ''}`;

/* ---------- 2. 收集改动 ---------- */
const commits = git('log', '--format=%s%n%b', `${baseTag}..HEAD`).split('\n').map(s => s.trim()).filter(Boolean);
const changed = git('diff', '--name-only', `${baseTag}..HEAD`).split('\n').filter(Boolean);
const dirty = git('status', '--porcelain').split('\n').filter(Boolean)
  .map(l => l.slice(3).trim()).filter(Boolean);
const allFiles = [...new Set([...changed, ...dirty])];
const text = commits.join('\n');

const groups = {
  '应用代码': /^(src|electron)\//,
  '构建配置': /^(package\.json|package-lock\.json|vite\.config|tsconfig|tailwind\.config|postcss\.config|installer)\//,
  '宣传页': /^site\//,
  'CI 工作流': /^\.github\//,
  '文档': /\.md$|^README/,
  '图标资源': /^public\//
};
const summary = {};
for (const f of allFiles) {
  const k = Object.keys(groups).find(k => groups[k].test(f)) || '其他';
  summary[k] = (summary[k] || 0) + 1;
}

log(`基准标签 ${baseTag}（${baseVersion}）`);
log(`自基准以来 ${commits.length} 个提交，${changed.length} 个已提交文件改动${dirty.length ? `，${dirty.length} 个工作区改动` : ''}`);
if (Object.keys(summary).length) log('改动分布: ' + Object.entries(summary).map(([k, v]) => `${k} ${v}`).join(' · '));

if (!commits.length && !dirty.length) {
  log('无改动，无需发版。');
  process.exit(0);
}

/* ---------- 3. 判定递增级别 ---------- */
let level, reason;
if (FORCE) {
  if (!['major', 'minor', 'patch'].includes(FORCE)) {
    console.error('--bump 只接受 major / minor / patch');
    process.exit(1);
  }
  level = FORCE;
  reason = `手动指定 --bump=${FORCE}`;
} else if (/BREAKING CHANGE|^[a-z]+(\([^)]*\))?!:/m.test(text) || /破坏性|不兼容|\bmajor\b/i.test(text)) {
  level = 'major';
  reason = '提交中声明了破坏性变更（BREAKING CHANGE / type!: / 破坏性）';
} else if (/^feat(\([^)]*\))?:/m.test(text) || /新增功能|新功能|\bfeature\b/i.test(text)) {
  level = 'minor';
  reason = '提交中包含 feat: / 新功能';
} else {
  level = 'patch';
  const appCode = summary['应用代码'] || 0;
  reason = appCode
    ? `应用代码有 ${appCode} 处改动但无 feat/破坏性声明，按修复处理`
    : '仅修复、文档、宣传页、图标或 CI/构建配置改动';
}
const next = level === 'major'
  ? `${base.major + 1}.0.0`
  : level === 'minor'
    ? `${base.major}.${base.minor + 1}.0`
    : `${base.major}.${base.minor}.${base.patch + 1}`;

log(`\n版本判定: ${baseVersion} → ${next}  [${level.toUpperCase()}]`);
log(`依据: ${reason}\n`);

/* ---------- 4. 执行计划 ---------- */
const TMP = path.join(ROOT, `release-${Date.now()}`);
const plan = [
  `更新 package.json / package-lock.json 版本号为 ${next}`,
  'tsc + vite build 类型检查与前端构建',
  `electron-builder --win --x64 输出到临时目录 ${path.basename(TMP)}`,
  `复制 Cliply-Setup-${next}.exe 到 site/downloads/`,
  `提交版本改动（不含 site/downloads 大文件与宣传页链接）`,
  NO_PUBLISH ? '（--no-publish）跳过打标签与推送' : `打标签 v${next} 并推送 main + v${next}，由 CI 补齐三平台安装包`,
  'CI 的 sync-assets 工作流在四包齐全后统一更新宣传页链接、大小并清理旧版'
];
plan.forEach((s, i) => log(`  ${i + 1}. ${s}`));
if (DRY) { log('\n--dry-run：以上仅为计划，未改动任何文件。'); process.exit(0); }

/* ---------- 5. 写版本号 ---------- */
function replaceVersion(file, count) {
  const p = path.join(ROOT, file);
  const lines = fs.readFileSync(p, 'utf8').split('\n');
  let n = 0;
  const out = lines.map(line => {
    if (n < count && /"version": "\d+\.\d+\.\d+/.test(line)) {
      n++;
      return line.replace(/"version": "[^"]+"/, `"version": "${next}"`);
    }
    return line;
  });
  if (n !== count) {
    console.error(`${file} 预期 ${count} 处版本字段，实际 ${n} 处`);
    process.exit(1);
  }
  fs.writeFileSync(p, out.join('\n'));
  log(`  ${file}: ${n} 处版本字段 → ${next}`);
}
replaceVersion('package.json', 1);
replaceVersion('package-lock.json', 2);

/* ---------- 6. 构建 ---------- */
log('\n[1/3] 类型检查与前端构建...');
run('npx', ['tsc']);
run('npx', ['vite', 'build']);
log('  完成');

log('[2/3] electron-builder 打包 Windows 安装程序...');
run('npx', ['electron-builder', '--win', '--x64', '--publish', 'never',
  '-c.directories.output=' + path.basename(TMP)], { stdio: 'inherit' });

const built = path.join(TMP, `Cliply-Setup-${next}.exe`);
if (!fs.existsSync(built)) {
  console.error('未找到构建产物: ' + built);
  process.exit(1);
}
const dest = path.join(ROOT, 'site', 'downloads', `Cliply-Setup-${next}.exe`);
fs.copyFileSync(built, dest);
log(`  已复制 → site/downloads/Cliply-Setup-${next}.exe (${(fs.statSync(dest).size / 1048576).toFixed(1)} MB)`);

try {
  fs.rmSync(TMP, { recursive: true, force: true });
  log('  已清理临时构建目录');
} catch (e) {
  log(`  ! 临时目录 ${path.basename(TMP)} 暂无法删除（文件被占用），可稍后手动删除`);
}

log('[3/3] 收尾...');
log('  宣传页链接留待 CI 在四个平台安装包齐全后统一更新，避免线上短暂断链。');

/* ---------- 7. 提交与发布 ---------- */
// 只提交文本改动；site/downloads 的大文件与页面链接由 CI 的 sync-assets 工作流统一处理
const PATHS = ['package.json', 'package-lock.json', 'scripts', '.github', 'README.md'];
git('add', '-A', '--', ...PATHS);
if (git('diff', '--cached', '--name-only')) {
  git('commit', '-m', `release: v${next}`);
  log(`  已提交: release: v${next}`);
} else {
  log('  无文本改动需提交');
}

if (NO_PUBLISH) {
  log('\n--no-publish：已完成本地构建，未打标签、未推送。');
  log('提示: site/downloads 中的新 exe 未纳入版本控制，正式产物由 CI 同步。');
  process.exit(0);
}

git('tag', `v${next}`);
const PUSH = ['-c', 'http.proxy=', '-c', 'http.schannelCheckRevoke=false'];
try {
  git(...PUSH, 'push', 'origin', 'main');
  git(...PUSH, 'push', 'origin', `v${next}`);
  log(`\n已推送 main 与 v${next}，CI 将构建三平台安装包并同步到 site/downloads/。`);
} catch (e) {
  log('\n推送失败，本地改动与标签均已就绪。可稍后重试:');
  log(`  git -c http.proxy= -c http.schannelCheckRevoke=false push origin main`);
  log(`  git -c http.proxy= -c http.schannelCheckRevoke=false push origin v${next}`);
  process.exit(1);
}
