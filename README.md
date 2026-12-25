# Cliply · 轻贴

> Clip simply. Paste instantly.

极简、轻量、高效的剪贴板管理工具。

## 产品信息

| 项目 | 内容 |
|------|------|
| 产品名 | Cliply |
| 中文名 | 轻贴 |
| Slogan | Clip simply. Paste instantly. |
| 产品定位 | 极简、轻量、高效的剪贴板管理工具 |

Cliply 常驻系统托盘，自动记录文本与图片历史，支持搜索、代码高亮、置顶、全键盘操作与中英双语界面；数据只存本地。

## 界面预览

<p align="center">
  <img src="screenshots/main-light.png" alt="Cliply 主界面（浅色主题）" width="360" />
  <img src="screenshots/main-dark.png" alt="Cliply 主界面（暗黑主题）" width="360" />
</p>

<p align="center">主界面：剪贴板历史、代码语法高亮、置顶、图片预览与即时搜索（左：浅色，右：暗黑）。</p>

<p align="center">
  <img src="screenshots/settings.png" alt="Cliply 设置页" width="360" />
</p>

<p align="center">设置页：全局快捷键、关闭行为、窗口置顶、开机启动、语言与主题外观。</p>

## 功能特性

- 📋 **自动监听** - 自动记录系统剪贴板内容
- 📝 **文本支持** - 支持纯文本和代码片段，代码自动语法高亮
- 🖼️ **图片支持** - 支持 PNG、JPEG、GIF 等格式，可缩放预览
- 🔍 **搜索** - 即时搜索并高亮命中内容
- 📌 **置顶** - 每类最多 3 条置顶，不因历史上限被淘汰
- ⌨️ **全键盘操作** - 切标签、选项、复制、删除无需鼠标
- 🖥️ **系统集成** - 全局快捷键、系统托盘、开机启动、窗口置顶
- 🌐 **中英双语** - 界面语言可即时切换，托盘菜单同步
- 🎨 **明暗主题** - 浅色 / 暗黑模式
- 🌍 **跨平台** - 支持 Windows、macOS、Linux

## 快捷键

| 快捷键 | 功能 |
|--------|------|
| `Alt + V` | 显示 / 隐藏窗口（可在设置页自定义） |
| `Ctrl/Cmd + F` | 聚焦搜索框 |
| `← →` | 切换标签 |
| `↑ ↓` | 选择条目 |
| `Enter` | 复制选中项 |
| `Delete` | 删除选中项 |

## 技术栈

- **前端**: React 18 + TypeScript + TailwindCSS + Vite
- **桌面**: Electron 29
- **存储**: electron-store

## 开发

```bash
# 安装依赖
npm install

# 开发模式
npm run electron:dev
```

## 构建

```bash
# 类型检查 + 前端构建 + 打包客户端
npm run build
```

构建产物默认输出到 `release-v2`，`<version>` 取自 `package.json`：
- Windows: `release-v2/Cliply-Setup-<version>.exe`（NSIS 安装版，可自选安装目录）
- Mac: `release-v2/Cliply-<version>.dmg`（Intel x64）与 `release-v2/Cliply-<version>-arm64.dmg`（Apple Silicon）
- Linux: `release-v2/Cliply-<version>.tar.gz`

`npm run electron:build` 可跳过类型检查直接打包。宣传页位于 `site/`，为单文件静态页，无需构建，由 Vercel 在推送 `main` 后自动发布。

### 安装向导图标

`installer/` 是 electron-builder 的 `buildResources` 目录，存放 Windows NSIS 安装过程的图标资源，全部由项目基准图标 `public/clipboard_flat.png` 生成：

| 文件 | 用途 | 尺寸 |
|---|---|---|
| `icon.ico` / `installerIcon.ico` / `uninstallerIcon.ico` | 应用、安装程序、卸载程序图标 | 16/32/48/256 四尺寸 ICO |
| `installerSidebar.bmp` / `uninstallerSidebar.bmp` | 欢迎页、完成页左侧大图 | 164×314 |
| `installerHeader.bmp` | 向导页右上角图 | 150×57 |

NSIS 位图必须是 24bpp BMP（白底 + 基准图标 + 橙色装饰线）；修改基准图标后需重新生成这些资源。`public/clipboard_flat_1024.png` 是基准图标放大版，供 macOS 打包使用（mac 要求图标 ≥512×512）。

**图标格式约束**：三个 ICO 必须与 `public/clipboard_flat_256.ico` 完全相同（16/32/48/256 四尺寸、32bpp BMP-DIB、`biSizeImage=0`）。不要塞入 24/64/128 等额外尺寸——实测含 7 个尺寸的 ICO 经 rcedit / makensis 写入后 `RT_GROUP_ICON` 与 `RT_ICON` 不匹配，Windows 会退回显示默认的蓝白窗口图标。`electron/main.ts` 的窗口图标也使用这份 ICO（打包进 `dist/`）。

**任务栏固定**：NSIS 会用 `build.appId` 给快捷方式写入 AppUserModelID，`electron/main.ts` 顶部的 `APP_USER_MODEL_ID` 常量必须与之保持一致（当前均为 `com.clipboard.manager`），否则固定到任务栏后图标会丢失。

## 发布

### 构建发布版本

```bash
npm run release
```

脚本会读取最新的 `v*` 标签作为基准，根据「自该标签以来的提交 + 工作区改动」自动递增语义化版本，并把 Windows 安装包构建到 `site/downloads/`：

| 判定 | 条件 | 示例 |
|---|---|---|
| `major` | `BREAKING CHANGE`、`type!:`、破坏性 / 不兼容 | `1.0.0 → 2.0.0` |
| `minor` | `feat:`、新增功能 / 新功能 / feature | `1.0.0 → 1.1.0` |
| `patch` | 其余改动（修复、文档、宣传页、图标、CI、构建配置） | `1.0.0 → 1.0.1` |
| 不发版 | 自基准标签以来无任何改动 | — |

完整链路：更新 `package.json` / `package-lock.json` 版本号 → `tsc` + `vite build`（注入 `__APP_VERSION__`）→ `electron-builder --win --x64` 输出 `Cliply-Setup-<version>.exe` 到 `site/downloads/` → 提交版本改动 → 打 `v<version>` 标签并推送 → `release.yml` 构建三平台并发布 Release → `sync-assets.yml` 把四个安装包同步回 `site/downloads/`，调用 `scripts/site-links.mjs` 改写宣传页 6 处下载链接与文件大小、生成 `latest.json` 并清理旧版本包。

大文件始终由 Actions runner 上传，本地只推送文本改动；页面链接也等四包齐全后再切换，避免线上断链。

```bash
npm run release -- --dry-run      # 只看版本判定与执行计划，不改文件
npm run release -- --no-publish   # 本地构建并提交，不打标签、不推送
npm run release -- --bump=minor   # 手动指定递增级别，覆盖自动判定
```

### 版本号与下载链接

版本号只有一处来源：`package.json` 的 `version`（`npm run release` 自动递增）。构建时它同时进入三处：

| 位置 | 机制 |
|---|---|
| 安装包文件名 / NSIS 版本信息 | electron-builder 读取 `package.json`，产物为 `Cliply-Setup-<version>.exe` 等 |
| 应用内显示 | `vite.config.ts` 注入 `__APP_VERSION__` 兜底；安装后以主进程 `app.getVersion()`（IPC `get-app-version`）为准，设置页底部显示「版本 vX.Y.Z」 |
| 宣传页下载链接 | `scripts/site-links.mjs` 生成 `site/downloads/latest.json`，页面运行时据此把 6 处 `href` / `download` / 大小改写到最新版本 |

`latest.json` 记录 `version`、`tag` 和四个平台的 `file` / `size`，与 `site/downloads/` 里的实际文件由同一脚本同步生成。宣传页优先读取它；`file://` 或离线时回退到 HTML 中由该脚本写入的静态链接。版本行与发布日期仍从 GitHub Releases API 补充，API 失败只影响日期显示，不影响下载。

```bash
node scripts/site-links.mjs v1.0.1 --prune   # 改写链接、生成 latest.json 并清理旧包（需四平台齐全）
```

### 手动打标签

```bash
git tag v<version>
git push origin v<version>
```

也可在 GitHub Actions 页面手动运行 `Release` 工作流并填入已存在的标签名。标签名含 `-`（如 `v1.0.0-beta.1`）时会被标记为预发布。

发布后运行 `Sync installers to site` 工作流（填同一标签，或由 Release 发布事件触发），它会把四个平台的安装包下载到 `site/downloads/` 并提交，宣传页的下载按钮随即直接指向站点内的文件、点击即下载。大文件由 Actions runner 在 GitHub 内网上传，本地无需推送。

## 项目结构

```
cliply/
├── electron/           # Electron 主进程代码
│   ├── main.ts         # 主进程入口
│   └── preload.ts      # 预加载脚本
├── src/                # React 前端代码
│   ├── components/     # React 组件
│   ├── i18n/           # 中英双语文案与语言 Context
│   ├── types/          # TypeScript 类型定义
│   ├── App.tsx         # 应用入口
│   └── main.tsx        # React 入口
├── site/               # 宣传页（单文件静态页 + downloads/ 安装包与 latest.json，Vercel 发布）
├── .github/workflows/  # 打 tag 自动打包、发布 Release、同步安装包到站点
├── scripts/            # release.mjs（版本判定与发布）、site-links.mjs（下载链接与 latest.json 同步）
├── installer/          # NSIS 安装向导品牌图标资源（buildResources）
├── screenshots/        # README 界面截图
├── public/             # 静态资源
├── package.json        # 项目配置
├── SPEC.md            # 规格文档
└── README.md
```

## 许可证

MIT
