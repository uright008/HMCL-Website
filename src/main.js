// HMCL 官网交互入口
import "/src/styles/hmcl-theme.css";

import { applyDownloadLinks, fetchStableDownloadLink, showDownloadError } from "./lib/download.js";

document.addEventListener("DOMContentLoaded", () => {
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  wireLightbox();
  wireMobileNav();
  spawnParticles();
  wireBadgeSync();

  // 拉取稳定版下载链接（同源 /api/download_link）
  fetchStableDownloadLink()
    .then(applyDownloadLinks)
    .catch(showDownloadError);
});

function wireLightbox() {
  const lb = document.getElementById("img-lightbox");
  const lbImg = document.getElementById("img-lightbox-img");
  const lbClose = document.getElementById("img-lightbox-close");
  if (!lb || !lbImg || !lbClose) return;

  function openLightbox(src, alt) {
    lbImg.src = src;
    lbImg.alt = alt || "";
    lb.classList.remove("hidden");
    lb.classList.add("flex");
    document.body.style.overflow = "hidden";
  }
  function closeLightbox() {
    lb.classList.add("hidden");
    lb.classList.remove("flex");
    document.body.style.overflow = "";
    lbImg.src = "";
  }

  document.querySelectorAll("[data-lightbox]").forEach((img) => {
    img.addEventListener("click", () => {
      const src = img.getAttribute("data-lightbox");
      const alt = img.getAttribute("data-lightbox-alt") || img.getAttribute("alt") || "";
      openLightbox(src, alt);
    });
  });

  lb.addEventListener("click", (e) => {
    if (e.target === lb) closeLightbox();
  });
  lbClose.addEventListener("click", closeLightbox);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeLightbox();
  });
}

function wireMobileNav() {
  const btn = document.getElementById("mobile-nav-btn");
  const mn = document.getElementById("mobile-nav");
  if (!btn || !mn) return;
  btn.addEventListener("click", () => {
    const open = mn.classList.toggle("hidden") === false;
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  });
}

function spawnParticles() {
  const particles = document.getElementById("particles");
  if (!particles || typeof CSSAnimationEvent === "undefined") return;
  const n = 18;
  for (let i = 0; i < n; i++) {
    const p = document.createElement("span");
    p.className = "hmcl-particle";
    p.style.left = `${Math.random() * 100}%`;
    p.style.animationDuration = `${10 + Math.random() * 18}s`;
    p.style.animationDelay = `${Math.random() * -20}s`;
    particles.appendChild(p);
  }
}

function wireBadgeSync() {
  const src = document.getElementById("hmcl-stable-version");
  const dst = document.getElementById("hmcl-stable-version-badge");
  if (!src || !dst || !("MutationObserver" in window)) return;
  new MutationObserver(() => {
    dst.textContent = src.textContent;
  }).observe(src, { childList: true, characterData: true, subtree: true });
}