# HMCL 官网（Vite + Cloudflare Worker ）

仿 [hmcl.io](https://hmcl.io) 的视觉风格做出来的中文介绍站，**只展示 HMCL 稳定版通道**。下载链接实时取自官方接口 `https://hmcl.huangyuhui.net/api/download_link`。

## 工作原理

| 环境 | 同源 `/api/download_link` 由谁处理 |
|---|---|
| `npm run dev` | Vite dev server 通过 `server.proxy` 转发到官方接口 |
| 生产 | Cloudflare Worker 在同源反代官方接口，**并在后端裁掉 dev/old 字段，只下传 `stable`** |

这样：

- 浏览器端永远只走同源请求，**不会出现跨域报错**
- Worker 端做一层防御性裁剪，客户端拿到的 JSON 形如 `{ "stable": { version, jar, exe, sh } }`
- 客户端再校验一次 `stable` 字段结构，做一次冗余防御

## 目录结构

```
.
├─ index.html              # Vite 入口（项目根目录约定）
├─ vite.config.js          # dev server proxy 配置
├─ wrangler.toml           # CF Worker 部署配置（Static Assets binding）
├─ package.json            # dev / build / deploy 脚本
├─ public/                 # 静态资源（favicon、截图等，免打包）
│  └─ media/               # 品牌 + 12 张界面截图（.webp）
├─ src/
│  ├─ main.js              # ES module 入口：灯箱、移动端菜单、粒子、下载链接拉取
│  ├─ lib/download.js      # 稳定版下载链接 fetcher + applyDownloadLinks
│  └─ styles/
│     └─ hmcl-theme.css    # 仿 hmcl.io 主题（玻璃面板、按钮、卡片、粒子）
├─ worker/
│  └─ index.js             # CF Worker：/api/download_link 反代 + 静态资源托管
└─ dist/                   # Vite build 产出（git 忽略）
```

## 本地开发

```bash
npm install
npm run dev
# → http://127.0.0.1:8889/
# → /api/download_link 由 Vite proxy 转发到 hmcl.huangyuhui.net
```

## 本地预览生产产物

```bash
npm run build
npm run preview
# → http://127.0.0.1:8889/
# 此模式不带 /api 反代，dev proxy 仅在 dev server 启用。
# 若要本地验证生产 + Worker，请用 `wrangler dev`。
```

## 部署到 Cloudflare

```bash
npm install -g wrangler   # 一次性
npx wrangler login        # 一次性

npm run build             # 输出 dist/
npm run deploy            # 等价于 wrangler deploy
```

部署后：

- 例: `https://hmcl-website.<你的子域>.workers.dev/`
- `/api/download_link` → Worker 反代到官方接口（裁剪 + CORS）
- 其它路径 → 由 Workers Static Assets（`./dist`）托管

## 说明

- 上游接口 `hmcl.huangyuhui.net/api/download_link` **本身不返回 CORS 头**，浏览器同源直接 fetch 会被拦截——所以走 Worker 在同源反代。
- Worker 主动剥离 `dev` 和 `old` 字段，只保留 `stable`，符合「只展示稳定版」的需求。
- 客户端再做一次 stable 字段校验，做防御性冗余。
- 若 Worker 反代失败，客户端 `showDownloadError()` 会回退到 `https://hmcl.huangyuhui.net` 主站链接。