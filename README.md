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

构建产物默认输出到 `release-v2`：
- Windows: `release-v2/Cliply-Setup-1.0.0.exe`（NSIS 安装版，可自选安装目录）
- Mac: `release-v2/Cliply-1.0.0.dmg`（Intel x64）与 `release-v2/Cliply-1.0.0-arm64.dmg`（Apple Silicon）
- Linux: `release-v2/Cliply-1.0.0.tar.gz`

`npm run electron:build` 可跳过类型检查直接打包。宣传页位于 `site/`，为单文件静态页，无需构建，由 Vercel 在推送 `main` 后自动发布。

### 安装向导图标

`installer/` 是 electron-builder 的 `buildResources` 目录，存放 Windows NSIS 安装过程的图标资源，全部由项目基准图标 `public/clipboard_flat.png` 生成：

| 文件 | 用途 | 尺寸 |
|---|---|---|
| `icon.ico` / `installerIcon.ico` / `uninstallerIcon.ico` | 应用、安装程序、卸载程序图标 | 16–256px 多尺寸 ICO |
| `installerSidebar.bmp` / `uninstallerSidebar.bmp` | 欢迎页、完成页左侧大图 | 164×314 |
| `installerHeader.bmp` | 向导页右上角图 | 150×57 |

NSIS 位图必须是 24bpp BMP（白底 + 基准图标 + 橙色装饰线），ICO 为 32bpp BMP-DIB 格式；修改基准图标后需重新生成这些资源。`public/clipboard_flat_1024.png` 是基准图标放大版，供 macOS 打包使用（mac 要求图标 ≥512×512）。

## 发布

推送 `v*` 标签会触发 `.github/workflows/release.yml`：在 Windows / macOS / Linux 三个 runner 上分别构建安装包，产物统一上传到该标签的 GitHub Release。

```bash
git tag v1.0.0
git push origin v1.0.0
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
├── site/               # 宣传页（单文件静态页，Vercel 发布）
├── .github/workflows/  # 打 tag 自动打包并发布 Release
├── installer/          # NSIS 安装向导品牌图标资源（buildResources）
├── public/             # 静态资源
├── package.json        # 项目配置
├── SPEC.md            # 规格文档
└── README.md
```

## 许可证

MIT
