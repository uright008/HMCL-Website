import { defineConfig } from "vite";

// 开发环境：Vite dev server 通过 proxy 把同源 /api/download_link 转发到官方接口
// 生产环境：Cloudflare Worker 在同源 /api/download_link 反代官方接口
const HMCL_API_TARGET = "https://hmcl.huangyuhui.net";

export default defineConfig({
  // 静态资源 / 公共文件目录（Vite 默认即 public/，favicon 等放在这里）
  publicDir: "public",

  build: {
    outDir: "dist",
    assetsDir: "assets",
    emptyOutDir: true,
  },

  server: {
    host: "127.0.0.1",
    port: 8889,
    strictPort: true,
    proxy: {
      "/api/download_link": {
        target: HMCL_API_TARGET,
        changeOrigin: true,
        secure: true,
      },
    },
  },

  preview: {
    host: "127.0.0.1",
    port: 8889,
    strictPort: true,
  },
});