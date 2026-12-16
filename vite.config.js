import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import electron from 'vite-plugin-electron';
import renderer from 'vite-plugin-electron-renderer';
import path from 'path';
import { readFileSync } from 'node:fs';
// 版本号唯一来源是 package.json；release.mjs 递增版本后构建会自动带上新版本号。
// 用 cwd 读取而非 import，避免 Vite 把配置打包到临时目录时解析路径出错。
const APP_VERSION = JSON.parse(readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')).version;
export default defineConfig({
    define: {
        __APP_VERSION__: JSON.stringify(APP_VERSION)
    },
    plugins: [
        react(),
        electron([
            {
                entry: 'electron/main.ts',
                vite: {
                    build: {
                        outDir: 'dist-electron',
                        rollupOptions: {
                            external: ['electron', 'electron-log', 'electron-store']
                        }
                    }
                }
            },
            {
                entry: 'electron/preload.ts',
                onstart: function (options) {
                    options.reload();
                },
                vite: {
                    build: {
                        outDir: 'dist-electron',
                        rollupOptions: {
                            external: ['electron']
                        }
                    }
                }
            }
        ]),
        renderer()
    ],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src')
        }
    },
    build: {
        outDir: 'dist',
        emptyOutDir: true,
        rollupOptions: {
            output: {
                manualChunks: function (id) {
                    // 将 highlight.js（含精简语言包）拆分为单独 chunk
                    if (id.includes('highlight.js') || id.includes('highlightCode')) {
                        return 'highlight';
                    }
                    // 将 canvas-confetti 拆分为单独 chunk
                    if (id.includes('canvas-confetti')) {
                        return 'confetti';
                    }
                    // 将 node_modules 中的其他依赖拆分为 vendor chunk
                    if (id.includes('node_modules')) {
                        return 'vendor';
                    }
                }
            }
        }
    }
});
