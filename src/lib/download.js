/**
 * HMCL 稳定版下载链接加载器（客户端逻辑）
 *
 * 数据来源：同源 /api/download_link
 *   - 开发环境：由 Vite dev server 的 server.proxy 转发到官方接口
 *   - 生产环境：由 Cloudflare Worker 在同源反代官方接口
 *
 * 客户端只取 stable 字段并对返回结构做严格校验——
 * 即便上游或缓存被污染，也只会展示稳定版通道。
 */

const API_PATH = "/api/download_link";
const FALLBACK_URL = "https://hmcl.huangyuhui.net";

/** @typedef {{ url: string, sha256: string }} DownloadFile */
/** @typedef {{ version: string, jar: DownloadFile, exe: DownloadFile, sh: DownloadFile }} StableChannel */
/** @typedef {{ stable?: StableChannel, dev?: unknown, old?: unknown }} DownloadLinkResponse */

/**
 * @param {unknown} s
 * @returns {s is StableChannel}
 */
function isValidStable(s) {
  if (!s || typeof s !== "object") return false;
  const v = /** @type {Record<string, any>} */ (s);
  return (
    typeof v.version === "string" &&
    ["jar", "exe", "sh"].every((k) => {
      const f = v[k];
      return f && typeof f.url === "string" && typeof f.sha256 === "string";
    })
  );
}

/**
 * 仅取 stable 字段。校验失败时抛错，由调用方处理。
 * @returns {Promise<StableChannel>}
 */
export async function fetchStableDownloadLink() {
  const res = await fetch(API_PATH, {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }
  /** @type {DownloadLinkResponse} */
  const data = await res.json();
  if (!isValidStable(data.stable)) {
    throw new Error("stable 字段缺失或结构不完整");
  }
  return data.stable;
}

/**
 * 把下载链接与版本号写入页面 DOM：
 *   1. 顶部数据条与下载区徽章显示版本号
 *   2. 所有 a.download-placeholder 按钮按 data-hmcl-prefer（jar/exe/sh）设置 href
 *   3. 每张平台卡 [data-hmcl-platform] 填入对应文件版本、SHA、下载链接
 * @param {StableChannel} stable
 */
export function applyDownloadLinks(stable) {
  const versionText = `v${stable.version}`;
  setText("#hmcl-stable-version", versionText);
  setText("#hmcl-stable-version-badge", versionText);

  document.querySelectorAll("a.download-placeholder").forEach((a) => {
    const prefer = whitelistedPrefer(a.getAttribute("data-hmcl-prefer"));
    const file = stable[prefer];
    if (!file) return;
    a.href = withTrackQuery(file.url, stable.version, prefer);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.removeAttribute("aria-busy");
    const tag = a.querySelector("[data-hmcl-version-tag]");
    if (tag) tag.textContent = `稳定版 v${stable.version}`;
  });

  document.querySelectorAll("[data-hmcl-platform]").forEach((node) => {
    const plat = whitelistedPrefer(node.getAttribute("data-hmcl-platform"));
    if (!plat) return;
    const info = stable[plat];
    if (!info) return;
    const verTag = node.querySelector("[data-hmcl-file-version]");
    if (verTag) verTag.textContent = stable.version;
    const shaTag = node.querySelector("[data-hmcl-file-sha]");
    if (shaTag) {
      const shaShort = info.sha256.length > 24
        ? info.sha256.slice(0, 24) + "…"
        : info.sha256;
      shaTag.textContent = `SHA-256：${shaShort}`;
    }
    const fileLink = node.querySelector("a[data-hmcl-file-link]");
    if (fileLink) {
      fileLink.href = withTrackQuery(info.url, stable.version, plat);
      fileLink.target = "_blank";
      fileLink.rel = "noopener noreferrer";
    }
  });
}

/**
 * 失败回退：把所有下载按钮指向官方网站，避免无链接可点。
 * @param {Error | string} err
 */
export function showDownloadError(err) {
  const message = err instanceof Error ? err.message : String(err);
  setText("#hmcl-stable-version", "获取失败");
  setText("#hmcl-stable-version-badge", "获取失败");

  const vault = document.getElementById("hmcl-card-vault");
  if (vault) {
    vault.innerHTML =
      '<div class="mx-auto max-w-2xl rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-100">'
      + `无法获取下载链接：${message}。请稍后重试，或直接前往 `
      + `<a class="font-bold text-amber-300 hover:underline" target="_blank" rel="noopener" href="${FALLBACK_URL}">${FALLBACK_URL.replace(/^https?:\/\//, "")}</a>。`
      + "</div>";
  }

  document.querySelectorAll("a.download-placeholder").forEach((a) => {
    a.href = FALLBACK_URL;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.removeAttribute("aria-busy");
  });
}

const VALID_PLATFORMS = ["jar", "exe", "sh"];

/** @param {string | null} value @returns {"jar" | "exe" | "sh"} */
function whitelistedPrefer(value) {
  return VALID_PLATFORMS.includes(/** @type {any} */ (value)) ? /** @type {"jar" | "exe" | "sh"} */ (value) : "jar";
}

/** @param {string} fileUrl @param {string} version @param {"jar" | "exe" | "sh"} from */
function withTrackQuery(fileUrl, version, from) {
  return `${fileUrl}?v=${encodeURIComponent(version)}&from=${from}`;
}

/** @param {string} sel @param {string} text */
function setText(sel, text) {
  const el = document.querySelector(sel);
  if (el) el.textContent = text;
}