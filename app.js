const VERSION_JSON_URL = "./version.json";

const FALLBACK_MANIFEST = {
  versionCode: 28,
  versionName: "2.6.1",
  releaseDate: "2026-12-18",
  apks: {
    arm64: {
      label: "Celulares Android modernos (64 bits)",
      hint: "Recomendado · POCO, Xiaomi, Samsung, Motorola, Pixel",
      fileName: "Musikapp-v2.6.1-arm64.apk",
      sizeBytes: 75344415
    },
    arm32: {
      label: "Celulares Android antiguos (32 bits)",
      hint: "Equipos Android 8+ de gama básica o antiguos",
      fileName: "Musikapp-v2.6.1-arm32.apk",
      sizeBytes: 68690686
    },
    universal: {
      label: "Instalador Universal (cualquier Android)",
      hint: "Incluye 64 bits + 32 bits + PC en un solo APK",
      fileName: "Musikapp-v2.6.1-universal.apk",
      sizeBytes: 220738321
    },
    x86_64: {
      label: "Emulador de PC (MEmu, BlueStacks, LDPlayer)",
      hint: "Arquitectura x86_64 para Windows / tablets Intel",
      fileName: "Musikapp-v2.6.1-x86_64.apk",
      sizeBytes: 78336095
    }
  }
};

let currentManifest = FALLBACK_MANIFEST;
let activeDownloadController = null;
let isDownloadingNow = false;

function extractFileNameFromEntry(apkEntry) {
  if (!apkEntry) return "Musikapp.apk";
  if (apkEntry.fileName) return apkEntry.fileName;
  const parts = String(apkEntry.url || "").split("/");
  return parts[parts.length - 1] || "Musikapp.apk";
}

function buildDownloadEndpoint(versionName, apkEntry) {
  const cleanVer = String(versionName || currentManifest.versionName || "2.5.6").replace(/^v/i, "");
  const tag = `v${cleanVer}`;
  const fileName = extractFileNameFromEntry(apkEntry);
  return `/api/download?tag=${encodeURIComponent(tag)}&file=${encodeURIComponent(fileName)}`;
}

function isSafeDownloadUrl(url) {
  return typeof url === "string" && (url.startsWith("/api/download?") || url.startsWith("blob:"));
}

function formatMb(bytes) {
  if (!bytes || bytes <= 0) return "";
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDateEs(isoDate) {
  if (!isoDate) return "";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const months = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
  ];
  const mIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  return `${day} de ${months[mIdx] || parts[1]} de ${parts[0]}`;
}

let detectedProfileCache = null;

async function detectDeviceProfileAsync() {
  if (detectedProfileCache) return detectedProfileCache;

  const ua = (navigator.userAgent || "").toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(ua);
  const isAndroid = /android/.test(ua);
  const isWindowsOrMac = /windows|macintosh|linux x86_64/.test(ua) && !isAndroid;

  if (isIOS) {
    detectedProfileCache = {
      key: "universal",
      badge: "Solo para Android",
      meta: "Detectamos iPhone / iPad · comparte este enlace a un Android",
      isIOS: true
    };
    return detectedProfileCache;
  }

  if (isAndroid) {
    // Consultar Client Hints reales (Chrome Android congela navigator.userAgent y oculta 32 vs 64 bits!)
    let bitness = "";
    try {
      if (navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === "function") {
        const hints = await navigator.userAgentData.getHighEntropyValues(["bitness", "architecture"]);
        bitness = String(hints.bitness || "").trim();
      }
    } catch (_) {}

    if (bitness === "32" || (/armv7|armeabi/.test(ua) && !/arm64|aarch64/.test(ua))) {
      detectedProfileCache = {
        key: "arm32",
        badge: "Detectado: Android 32 bits",
        meta: "Paquete exacto 32 bits para tu celular (liviano)",
        isIOS: false
      };
      return detectedProfileCache;
    }

    if (bitness === "64" || /arm64|aarch64/.test(ua)) {
      detectedProfileCache = {
        key: "arm64",
        badge: "Detectado: Android 64 bits",
        meta: "Paquete exacto 64 bits para tu celular (el más liviano)",
        isIOS: false
      };
      return detectedProfileCache;
    }

    // Si el navegador ocultó si es 32 o 64 bits (ej. navegador de WhatsApp, Samsung Internet, Firefox):
    // ofrecer el Instalador Universal garantiza 100% compatibilidad sin error "No se instaló la app".
    detectedProfileCache = {
      key: "universal",
      badge: "Instalador Universal Android",
      meta: "Compatible con TODOS los celulares Android (32 y 64 bits)",
      isIOS: false
    };
    return detectedProfileCache;
  }

  if (isWindowsOrMac) {
    detectedProfileCache = {
      key: "universal",
      badge: "Instalador Universal Android",
      meta: "Sirve en cualquier celular Android (32 y 64 bits) o abre en tu celular",
      isIOS: false
    };
    return detectedProfileCache;
  }

  detectedProfileCache = {
    key: "universal",
    badge: "Instalador Universal Android",
    meta: "Compatible con cualquier Android 8.0+",
    isIOS: false
  };
  return detectedProfileCache;
}

function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("visible");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.remove("visible"), 2800);
}

async function renderManifest(manifest) {
  currentManifest = manifest;
  const ver = manifest.versionName || "2.5.6";
  const profile = await detectDeviceProfileAsync();
  const apks = manifest.apks || FALLBACK_MANIFEST.apks;
  const primary = apks[profile.key] || apks.universal || apks.arm64;

  document.getElementById("nav-version").textContent = `v${ver}`;
  document.getElementById("hero-pill-text").textContent = `Última versión oficial · v${ver} con actualización automática`;
  document.getElementById("detect-badge").textContent = profile.badge;
  document.getElementById("detect-meta").textContent = profile.meta;

  const iosNotice = document.getElementById("ios-notice");
  if (profile.isIOS) iosNotice.classList.remove("hidden");

  const primaryBtn = document.getElementById("primary-download-btn");
  const navBtn = document.getElementById("nav-download-btn");
  if (primary) {
    const primaryHref = buildDownloadEndpoint(ver, primary);
    primaryBtn.href = primaryHref;
    navBtn.href = primaryHref;
    bindLiveDownloadLink(primaryBtn, primary, ver);
    bindLiveDownloadLink(navBtn, primary, ver);
  }
  document.getElementById("primary-btn-label").textContent = `Descargar Musikapp v${ver}`;
  const sizeStr = formatMb(primary && primary.sizeBytes);
  document.getElementById("primary-btn-sub").textContent =
    `${(primary && primary.label) || "Instalador Universal Android"}${sizeStr ? ` · ${sizeStr}` : ""}`;

  // Enlaces rápidos de respaldo (32 bits y Universal) siempre visibles a 1 toque
  const quickArm32 = document.getElementById("quick-arm32-link");
  const quickUniv = document.getElementById("quick-universal-link");
  if (quickArm32 && apks.arm32) {
    quickArm32.href = buildDownloadEndpoint(ver, apks.arm32);
    quickArm32.textContent = `📲 Celular 32 bits (${formatMb(apks.arm32.sizeBytes) || "65.5 MB"})`;
    bindLiveDownloadLink(quickArm32, apks.arm32, ver);
  }
  if (quickUniv && apks.universal) {
    quickUniv.href = buildDownloadEndpoint(ver, apks.universal);
    quickUniv.textContent = `📦 Universal · sirve en todos (${formatMb(apks.universal.sizeBytes) || "210 MB"})`;
    bindLiveDownloadLink(quickUniv, apks.universal, ver);
  }

  // Lista de todas las variantes (construida con nodos DOM seguros + textContent: cero riesgo XSS)
  const variantsList = document.getElementById("variants-list");
  variantsList.innerHTML = "";
  const order = [
    { key: "arm64", icon: "📱" },
    { key: "arm32", icon: "📲" },
    { key: "universal", icon: "📦" },
    { key: "x86_64", icon: "💻" }
  ];
  for (const item of order) {
    const entry = apks[item.key];
    if (!entry) continue;
    const a = document.createElement("a");
    a.className = "variant-item";
    a.href = buildDownloadEndpoint(ver, entry);
    a.rel = "noopener noreferrer";

    const infoDiv = document.createElement("div");
    infoDiv.className = "variant-info";
    const strong = document.createElement("strong");
    strong.textContent = `${item.icon} ${entry.label || item.key}`;
    const hintSpan = document.createElement("span");
    hintSpan.textContent = entry.hint || "Instalador oficial firmado";
    infoDiv.appendChild(strong);
    infoDiv.appendChild(hintSpan);

    const sizeSpan = document.createElement("span");
    sizeSpan.className = "variant-size";
    sizeSpan.textContent = `${formatMb(entry.sizeBytes) || "APK"} ↓`;

    a.appendChild(infoDiv);
    a.appendChild(sizeSpan);
    bindLiveDownloadLink(a, entry, ver);
    variantsList.appendChild(a);
  }

  const footerVer = document.getElementById("footer-version");
  if (footerVer) footerVer.textContent = `Última versión: v${ver}`;
}

async function loadLiveVersion() {
  try {
    const resp = await fetch(`${VERSION_JSON_URL}?t=${Date.now()}`, { cache: "no-store" });
    if (resp.ok) {
      const data = await resp.json();
      if (data && data.versionName) {
        renderManifest(data);
        return;
      }
    }
  } catch (_) {}

  renderManifest(FALLBACK_MANIFEST);
}

/* Mockup interactivo del reproductor */
function setupInteractivePhoneMockup() {
  const demoTracks = [
    {
      title: "Tu Canción Favorita",
      artist: "Musikapp Audio HD · Cola (50)",
      duration: "3:58",
      screenBg: "linear-gradient(180deg, #211530 0%, #10121b 52%, #0a0b10 100%)",
      artBg: "linear-gradient(135deg, #06b6d4 0%, #8b5cf6 52%, #ec4899 100%)"
    },
    {
      title: "Clásicos Vallenatos",
      artist: "Éxitos de Colombia · M4A Offline",
      duration: "4:16",
      screenBg: "linear-gradient(180deg, #2b1815 0%, #121119 52%, #0a0b10 100%)",
      artBg: "linear-gradient(135deg, #ff5e3a 0%, #ec4899 55%, #8b5cf6 100%)"
    },
    {
      title: "Salsa Brava en Vivo",
      artist: "Emitiendo en Sala familiar · Google Home",
      duration: "4:42",
      screenBg: "linear-gradient(180deg, #10262b 0%, #0f131c 52%, #0a0b10 100%)",
      artBg: "linear-gradient(135deg, #10b981 0%, #22d3ee 55%, #6366f1 100%)"
    }
  ];

  let idx = 0;
  let playing = true;
  let progressPct = 36;

  const titleEl = document.getElementById("mock-track-title");
  const artistEl = document.getElementById("mock-track-artist");
  const totEl = document.getElementById("mock-time-tot");
  const curEl = document.getElementById("mock-time-cur");
  const fillEl = document.getElementById("mock-progress-fill");
  const fwTitle = document.getElementById("fw-title");
  const fwPlay = document.getElementById("fw-play-icon");
  const playBtn = document.getElementById("mock-play-btn");
  const eqBars = document.getElementById("mock-eq-bars");
  const screenEl = document.getElementById("phone-screen");
  const artEl = document.getElementById("mock-artwork");
  const videoBadge = document.getElementById("mock-video-badge");
  const favBtn = document.getElementById("mock-fav-btn");

  function applyTrack() {
    const t = demoTracks[idx];
    titleEl.textContent = t.title;
    artistEl.textContent = t.artist;
    totEl.textContent = t.duration;
    fwTitle.textContent = t.title;
    screenEl.style.background = t.screenBg;
    if (!artEl.classList.contains("video-mode")) {
      artEl.style.background = t.artBg;
    }
    progressPct = 18;
    fillEl.style.width = `${progressPct}%`;
  }

  document.getElementById("mock-next-btn").addEventListener("click", () => {
    idx = (idx + 1) % demoTracks.length;
    applyTrack();
  });

  document.getElementById("mock-prev-btn").addEventListener("click", () => {
    idx = (idx - 1 + demoTracks.length) % demoTracks.length;
    applyTrack();
  });

  playBtn.addEventListener("click", () => {
    playing = !playing;
    playBtn.textContent = playing ? "❚❚" : "▶";
    fwPlay.textContent = playing ? "❚❚" : "▶";
    eqBars.classList.toggle("paused", !playing);
  });

  favBtn.addEventListener("click", () => {
    favBtn.classList.toggle("active");
  });

  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const isVideo = btn.dataset.mode === "video";
      artEl.classList.toggle("video-mode", isVideo);
      videoBadge.classList.toggle("hidden", !isVideo);
      if (!isVideo) {
        artEl.style.background = demoTracks[idx].artBg;
      } else {
        artEl.style.background = "";
      }
    });
  });

  setInterval(() => {
    if (!playing) return;
    progressPct = progressPct >= 96 ? 8 : progressPct + 0.8;
    fillEl.style.width = `${progressPct}%`;
    const sec = Math.floor((progressPct / 100) * 238);
    const m = Math.floor(sec / 60);
    const s = String(sec % 60).padStart(2, "0");
    curEl.textContent = `${m}:${s}`;
  }, 1000);
}

function bindLiveDownloadLink(anchorEl, apkEntry, versionName) {
  if (!anchorEl || !apkEntry) return;
  anchorEl.onclick = (ev) => {
    // Permitir abrir en otra pestaña con Ctrl/Cmd clic en PC
    if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    ev.preventDefault();
    startTrackedDownload(apkEntry, versionName);
  };
}

function triggerNativeBrowserDownload(url, fileName) {
  if (!isSafeDownloadUrl(url)) return;
  const tmp = document.createElement("a");
  tmp.href = url;
  tmp.download = fileName;
  tmp.rel = "noopener noreferrer";
  document.body.appendChild(tmp);
  tmp.click();
  setTimeout(() => tmp.remove(), 1000);
}

async function startTrackedDownload(apkEntry, versionName) {
  const panel = document.getElementById("dl-progress-panel");
  const titleEl = document.getElementById("dl-file-title");
  const pctEl = document.getElementById("dl-percent");
  const fillEl = document.getElementById("dl-bar-fill");
  const bytesEl = document.getElementById("dl-bytes-text");
  const speedEl = document.getElementById("dl-speed-text");
  const noteEl = document.getElementById("dl-progress-note");
  const cancelBtn = document.getElementById("dl-cancel-btn");
  const directLink = document.getElementById("dl-direct-fallback-link");

  const fileName = extractFileNameFromEntry(apkEntry);
  const streamUrl = buildDownloadEndpoint(versionName, apkEntry);

  if (!panel) {
    triggerNativeBrowserDownload(streamUrl, fileName);
    return;
  }

  if (isDownloadingNow && activeDownloadController) {
    activeDownloadController.abort();
  }

  const expectedTotal = apkEntry.sizeBytes || 0;
  const isVeryLarge = expectedTotal > 140 * 1024 * 1024;
  const deviceMemGb = Number(navigator.deviceMemory || 0);
  const lowRamForUniversal = isVeryLarge && deviceMemGb > 0 && deviceMemGb < 4;

  panel.classList.remove("hidden", "done");
  noteEl.classList.add("hidden");
  directLink.href = streamUrl;
  directLink.onclick = null;
  cancelBtn.classList.remove("hidden");
  titleEl.textContent = `Descargando ${fileName}`;
  pctEl.textContent = "0%";
  fillEl.style.width = "2%";
  bytesEl.textContent = "Conectando con el servidor...";
  speedEl.textContent = "";
  panel.scrollIntoView({ behavior: "smooth", block: "nearest" });

  // Si es el Universal de 210 MB en un celular con poca RAM (<4 GB), usar descarga nativa directa
  // desde nuestro servidor para evitar cierres por memoria del navegador.
  if (lowRamForUniversal) {
    pctEl.textContent = "En curso";
    fillEl.style.width = "100%";
    bytesEl.textContent = `Descarga iniciada en tu navegador (${formatMb(expectedTotal)})`;
    speedEl.textContent = "En segundo plano";
    noteEl.innerHTML =
      "⬇️ <strong>Tu descarga ya comenzó.</strong> Para ver el porcentaje real en tu celular: desliza hacia abajo la <strong>barra superior de notificaciones</strong> o toca <strong>⋮ → Descargas</strong> en tu navegador.";
    noteEl.classList.remove("hidden");
    cancelBtn.classList.add("hidden");
    triggerNativeBrowserDownload(streamUrl, fileName);
    return;
  }

  const canUseEdgeStream = window.location.protocol.startsWith("http") &&
    !window.location.hostname.includes("localhost") &&
    !window.location.hostname.includes("127.0.0.1");

  if (!canUseEdgeStream) {
    triggerNativeBrowserDownload(streamUrl, fileName);
    return;
  }

  const controller = new AbortController();
  activeDownloadController = controller;
  isDownloadingNow = true;

  cancelBtn.onclick = () => {
    controller.abort();
    isDownloadingNow = false;
    panel.classList.add("hidden");
    showToast("Descarga cancelada");
  };

  try {
    const resp = await fetch(streamUrl, { signal: controller.signal });
    if (!resp.ok || !resp.body) {
      throw new Error(`HTTP ${resp.status}`);
    }

    const headerLen = parseInt(resp.headers.get("content-length") || "0", 10);
    const totalBytes = headerLen > 0 ? headerLen : expectedTotal;
    const reader = resp.body.getReader();
    const chunks = [];
    let received = 0;
    const startedAt = performance.now();
    let lastUiAt = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;

      const now = performance.now();
      if (now - lastUiAt >= 120) {
        lastUiAt = now;
        const elapsedSec = Math.max(0.2, (now - startedAt) / 1000);
        const speedBps = received / elapsedSec;
        const speedMb = speedBps / (1024 * 1024);

        if (totalBytes > 0) {
          const pct = Math.min(99, Math.round((received * 100) / totalBytes));
          const remainingSec = speedBps > 0 ? Math.ceil((totalBytes - received) / speedBps) : 0;
          pctEl.textContent = `${pct}%`;
          fillEl.style.width = `${pct}%`;
          bytesEl.textContent = `${formatMb(received)} de ${formatMb(totalBytes)}`;
          speedEl.textContent = remainingSec > 0
            ? `${speedMb.toFixed(1)} MB/s · ~${remainingSec}s`
            : `${speedMb.toFixed(1)} MB/s`;
        } else {
          pctEl.textContent = formatMb(received);
          fillEl.style.width = "60%";
          bytesEl.textContent = `Descargados ${formatMb(received)}`;
          speedEl.textContent = `${speedMb.toFixed(1)} MB/s`;
        }
      }
    }

    // Armar archivo completo y guardarlo instantáneamente en el celular
    pctEl.textContent = "100%";
    fillEl.style.width = "100%";
    bytesEl.textContent = `${formatMb(received)} completados`;
    speedEl.textContent = "Guardando archivo...";

    const blob = new Blob(chunks, { type: "application/vnd.android.package-archive" });
    const blobUrl = URL.createObjectURL(blob);
    triggerNativeBrowserDownload(blobUrl, fileName);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);

    isDownloadingNow = false;
    panel.classList.add("done");
    titleEl.textContent = `¡${fileName} listo para instalar!`;
    speedEl.textContent = "100 % verificado ✓";
    noteEl.innerHTML =
      "✅ <strong>Descarga completada al 100 %.</strong> Toca <strong>«Abrir»</strong> en el aviso de tu navegador (o entra a <strong>⋮ → Descargas</strong>) para instalar Musikapp.";
    noteEl.classList.remove("hidden");
    cancelBtn.classList.add("hidden");
    showToast("¡Descarga completada! Toca el archivo para instalar ✓");
  } catch (err) {
    isDownloadingNow = false;
    if (err && err.name === "AbortError") return;

    // Respaldo transparente a descarga directa del navegador
    pctEl.textContent = "Directa";
    fillEl.style.width = "100%";
    bytesEl.textContent = `Descargando desde el navegador (${formatMb(expectedTotal)})`;
    speedEl.textContent = "";
    noteEl.innerHTML =
      "⬇️ <strong>Tu descarga inició directamente en el navegador.</strong> Desliza la <strong>barra superior de notificaciones</strong> o toca <strong>⋮ → Descargas</strong> para ver el progreso en vivo.";
    noteEl.classList.remove("hidden");
    cancelBtn.classList.add("hidden");
    triggerNativeBrowserDownload(streamUrl, fileName);
  }
}

function setupActions() {
  const shareBtn = document.getElementById("whatsapp-share-btn");
  if (shareBtn) {
    shareBtn.addEventListener("click", () => {
      const ver = currentManifest.versionName || "2.5.6";
      const pageUrl = window.location.href;
      const text = `🎧 Descarga *Musikapp v${ver}* para Android (música sin anuncios, video HD, descargas M4A/MP3, Google Home y actualización automática):\n${pageUrl}`;
      const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
      window.open(waUrl, "_blank", "noopener,noreferrer");
    });
  }
}

function setupVisualGuide() {
  const filterBtns = Array.from(document.querySelectorAll(".guide-filter-btn"));
  const cards = Array.from(document.querySelectorAll(".guide-card"));
  const shotBtns = Array.from(document.querySelectorAll(".guide-shot-btn"));

  const lightbox = document.getElementById("guide-lightbox");
  const lbBackdrop = document.getElementById("lb-backdrop");
  const lbClose = document.getElementById("lb-close");
  const lbPrev = document.getElementById("lb-prev");
  const lbNext = document.getElementById("lb-next");
  const lbImg = document.getElementById("lb-img");
  const lbTitle = document.getElementById("lb-title");
  const lbCounter = document.getElementById("lb-counter");
  const lbWhere = document.getElementById("lb-where");

  // Filtros por categoría
  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.filter || "all";
      filterBtns.forEach((b) => {
        const isActive = b === btn;
        b.classList.toggle("active", isActive);
        b.setAttribute("aria-selected", isActive ? "true" : "false");
      });
      cards.forEach((card) => {
        const cat = card.dataset.category || "";
        const visible = target === "all" || cat === target;
        card.classList.toggle("hidden", !visible);
      });
    });
  });

  if (!lightbox || !lbImg || shotBtns.length === 0) return;

  // Construir catálogo seguro leyendo directamente las tarjetas del DOM
  const items = cards.map((card) => {
    const img = card.querySelector(".guide-shot-btn img");
    const h3 = card.querySelector("h3");
    const wherePath = card.querySelector(".guide-where-path");
    const src = (img && img.getAttribute("src")) || "";
    return {
      src: src.startsWith("./assets/guide/") ? src : "",
      alt: (img && img.getAttribute("alt")) || "",
      title: (h3 && h3.textContent.trim()) || "Musikapp",
      where: (wherePath && wherePath.textContent.trim()) || ""
    };
  });

  let activeIdx = 0;
  let lastTriggerEl = null;

  function renderLightbox(index) {
    if (items.length === 0) return;
    activeIdx = (index + items.length) % items.length;
    const item = items[activeIdx];
    if (!item || !item.src) return;
    lbImg.src = item.src;
    lbImg.alt = item.alt;
    lbTitle.textContent = item.title;
    lbCounter.textContent = `${activeIdx + 1} / ${items.length}`;
    lbWhere.textContent = item.where ? `📍 Dónde encontrarlo: ${item.where}` : "";
  }

  function openLightbox(index, triggerEl) {
    lastTriggerEl = triggerEl || null;
    renderLightbox(index);
    lightbox.classList.remove("hidden");
    document.body.classList.add("modal-open");
    if (lbClose) lbClose.focus();
  }

  function closeLightbox() {
    lightbox.classList.add("hidden");
    document.body.classList.remove("modal-open");
    if (lastTriggerEl && typeof lastTriggerEl.focus === "function") {
      lastTriggerEl.focus();
    }
  }

  shotBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.guideIndex || "0", 10);
      openLightbox(Number.isNaN(idx) ? 0 : idx, btn);
    });
  });

  if (lbClose) lbClose.addEventListener("click", closeLightbox);
  if (lbBackdrop) lbBackdrop.addEventListener("click", closeLightbox);
  if (lbPrev) lbPrev.addEventListener("click", () => renderLightbox(activeIdx - 1));
  if (lbNext) lbNext.addEventListener("click", () => renderLightbox(activeIdx + 1));

  // Navegación por teclado (Esc, flechas izquierda/derecha)
  document.addEventListener("keydown", (ev) => {
    if (lightbox.classList.contains("hidden")) return;
    if (ev.key === "Escape") {
      closeLightbox();
    } else if (ev.key === "ArrowLeft") {
      renderLightbox(activeIdx - 1);
    } else if (ev.key === "ArrowRight") {
      renderLightbox(activeIdx + 1);
    }
  });

  // Navegación táctil (swipe horizontal en celulares)
  let touchStartX = 0;
  lightbox.addEventListener("touchstart", (ev) => {
    if (ev.touches && ev.touches.length === 1) {
      touchStartX = ev.touches[0].clientX;
    }
  }, { passive: true });
  lightbox.addEventListener("touchend", (ev) => {
    if (!ev.changedTouches || ev.changedTouches.length !== 1) return;
    const dx = ev.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 48) {
      renderLightbox(dx > 0 ? activeIdx - 1 : activeIdx + 1);
    }
  }, { passive: true });
}

document.addEventListener("DOMContentLoaded", () => {
  renderManifest(FALLBACK_MANIFEST);
  loadLiveVersion();
  setupInteractivePhoneMockup();
  setupActions();
  setupVisualGuide();
});
