/**
 * HMCL 官网 Cloudflare Worker
 * —— 生产环境入口
 *
 * 职责：
 * 1. 把同源 `/api/download_link` 反代到 https://hmcl.huangyuhui.net/api/download_link
 *    并注入 CORS 头，让浏览器端 fetch 同源访问不会触发 CORS。
 * 2. 对其它所有路径，把请求交给 Vite build 产出的静态资源（`dist/`），
 *    通过 Workers Static Assets binding（ASSETS）托管。
 *
 * 部署：`wrangler deploy`（见项目根目录 wrangler.toml）
 */

const UPSTREAM_API = "https://hmcl.huangyuhui.net/api/download_link";

/**
 * @typedef {Object} Env
 * @property {Fetch} ASSETS - Workers Static Assets binding（由 wrangler 注入）
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Accept, Content-Type",
  "Access-Control-Max-Age": "86400",
  Vary: "Origin",
};

export default {
  /** @param {Request} request @param {Env} env */
  async fetch(request, env) {
    const url = new URL(request.url);

    // CORS 预检
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // 下载接口反代：同源路径 -> 官方接口
    if (url.pathname === "/api/download_link") {
      return proxyDownloadLink(request);
    }

    // 其余请求交给静态资源 binding
    if (env.ASSETS) {
      // ASSETS.fetch 会按 not_found_handling 配置处理 404
      return env.ASSETS.fetch(request);
    }
    return new Response("Not Found", { status: 404 });
  },
};

/**
 * 反代到 hmcl.huangyuhui.net 并加上 CORS 头。
 * 这里再做一层防御：即便上游返回了 dev/old，Worker 也主动剥离，
 * 只把 stable 字段回给浏览器。这样客户端拿到的永远是干净的稳定版数据。
 */
async function proxyDownloadLink(/** @type {Request} */ request) {
  // 上游只接受 GET、HEAD
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
      status: 405,
      headers: {
        "Content-Type": "application/json",
        Allow: "GET, HEAD, OPTIONS",
        ...CORS_HEADERS,
      },
    });
  }

  const upstream = new Request(UPSTREAM_API, {
    method: request.method,
    redirect: "follow",
    headers: {
      Accept: "application/json",
      "User-Agent": "HMCL-Website-Worker/1.0 (+https://github.com/HMCL-dev/HMCL)",
    },
  });

  let upstreamRes;
  try {
    upstreamRes = await fetch(upstream);
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "upstream_fetch_failed", message: String(err) }),
      {
        status: 502,
        headers: { "Content-Type": "application/json", ...CORS_HEADERS },
      }
    );
  }

  if (!upstreamRes.ok) {
    return new Response(
      JSON.stringify({ error: "upstream_status", status: upstreamRes.status }),
      {
        status: upstreamRes.status,
        headers: { "Content-Type": "application/json", ...CORS_HEADERS },
      }
    );
  }

  /** @type {any} */
  let body;
  try {
    body = await upstreamRes.json();
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "upstream_invalid_json", message: String(err) }),
      {
        status: 502,
        headers: { "Content-Type": "application/json", ...CORS_HEADERS },
      }
    );
  }

  // 防御性裁剪：只把 stable 字段往下放
  const safeBody = {
    stable: body && typeof body === "object" && "stable" in body ? body.stable : undefined,
  };

  return new Response(JSON.stringify(safeBody), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
      // CORS：允许任意源访问（站点本身会部署到 cf 上，同源；其它源也允许）
      ...CORS_HEADERS,
    },
  });
}