const REPO = "Dragon-07/musikapp-releases";
const VERSION_JSON_URL = "./version.json";
const GITHUB_API_LATEST = `https://api.github.com/repos/${REPO}/releases/latest`;

const FALLBACK_MANIFEST = {
  versionCode: 18,
  versionName: "2.5.0",
  releaseDate: "2026-12-15",
  changelog: [
    "Carpetas de música local guardadas permanentemente y visibles directo en la pestaña Buscar (con botón Play rápido en 1 toque y permiso persistente blindado para HyperOS/Android 15).",
    "Ajustes más limpios: unificamos las actualizaciones en «Actualizaciones de Musikapp» y simplificamos la sección de mantenimiento.",
    "Portal oficial en Vercel conectado (musikapp-releases.vercel.app) para abrir y compartir fácilmente con tu familia.",
    "Incluye todas las mejoras anteriores: exclusividad total Google Home vs. celular, colas largas sin saltos anti-403 y Widget 4×1."
  ],
  apks: {
    arm64: {
      label: "Celulares Android modernos (64 bits)",
      hint: "Recomendado · POCO, Xiaomi, Samsung, Motorola, Pixel",
      url: `https://github.com/${REPO}/releases/latest/download/Musikapp-v2.5.0-arm64.apk`,
      sizeBytes: 75299897,
      sha256: ""
    },
    arm32: {
      label: "Celulares Android antiguos (32 bits)",
      hint: "Equipos Android 8+ de gama básica o antiguos",
      url: `https://github.com/${REPO}/releases/latest/download/Musikapp-v2.5.0-arm32.apk`,
      sizeBytes: 68646172,
      sha256: ""
    },
    universal: {
      label: "Instalador Universal (cualquier Android)",
      hint: "Incluye 64 bits + 32 bits + PC en un solo APK",
      url: `https://github.com/${REPO}/releases/latest/download/Musikapp-v2.5.0-universal.apk`,
      sizeBytes: 220693802,
      sha256: ""
    },
    x86_64: {
      label: "Emulador de PC (MEmu, BlueStacks, LDPlayer)",
      hint: "Arquitectura x86_64 para Windows / tablets Intel",
      url: `https://github.com/${REPO}/releases/latest/download/Musikapp-v2.5.0-x86_64.apk`,
      sizeBytes: 78291586,
      sha256: ""
    }
  }
};

let currentManifest = FALLBACK_MANIFEST;
let activePrimarySha256 = "";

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

function detectDeviceProfile() {
  const ua = (navigator.userAgent || "").toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(ua);
  const isAndroid = /android/.test(ua);
  const isWindowsOrMac = /windows|macintosh|linux x86_64/.test(ua) && !isAndroid;

  if (isIOS) {
    return {
      key: "arm64",
      badge: "Solo para Android",
      meta: "Detectamos iPhone / iPad · comparte este enlace a un Android",
      isIOS: true
    };
  }
  if (isAndroid) {
    const looks32Bit = /armv7|armeabi|android [5678]\./.test(ua) && !/arm64|aarch64/.test(ua);
    return {
      key: looks32Bit ? "arm32" : "arm64",
      badge: "Detectado: Android",
      meta: looks32Bit ? "Paquete optimizado 32 bits" : "Paquete optimizado 64 bits (el más liviano)",
      isIOS: false
    };
  }
  if (isWindowsOrMac) {
    return {
      key: "arm64",
      badge: "Para tu celular Android",
      meta: "Descárgalo aquí o abre esta página directo en tu celular",
      isIOS: false
    };
  }
  return {
    key: "universal",
    badge: "Instalador Android",
    meta: "Compatible con cualquier Android 8.0+",
    isIOS: false
  };
}

function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("visible");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.remove("visible"), 2800);
}

function renderManifest(manifest) {
  currentManifest = manifest;
  const ver = manifest.versionName || "2.4.0";
  const profile = detectDeviceProfile();
  const apks = manifest.apks || FALLBACK_MANIFEST.apks;
  const primary = apks[profile.key] || apks.arm64 || apks.universal;
  activePrimarySha256 = (primary && primary.sha256) || "";

  document.getElementById("nav-version").textContent = `v${ver}`;
  document.getElementById("hero-pill-text").textContent = `Última versión oficial · v${ver} con actualización automática`;
  document.getElementById("detect-badge").textContent = profile.badge;
  document.getElementById("detect-meta").textContent = profile.meta;

  const iosNotice = document.getElementById("ios-notice");
  if (profile.isIOS) iosNotice.classList.remove("hidden");

  const primaryBtn = document.getElementById("primary-download-btn");
  const navBtn = document.getElementById("nav-download-btn");
  if (primary && primary.url) {
    primaryBtn.href = primary.url;
    navBtn.href = primary.url;
  }
  document.getElementById("primary-btn-label").textContent = `Descargar Musikapp v${ver}`;
  const sizeStr = formatMb(primary && primary.sizeBytes);
  document.getElementById("primary-btn-sub").textContent =
    `${(primary && primary.label) || "Celulares Android (64 bits)"}${sizeStr ? ` · ${sizeStr}` : ""}`;

  // Lista de todas las variantes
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
    if (!entry || !entry.url) continue;
    const a = document.createElement("a");
    a.className = "variant-item";
    a.href = entry.url;
    a.innerHTML = `
      <div class="variant-info">
        <strong>${item.icon} ${entry.label || item.key}</strong>
        <span>${entry.hint || "Instalador oficial firmado"}</span>
      </div>
      <span class="variant-size">${formatMb(entry.sizeBytes) || "APK"} ↓</span>
    `;
    variantsList.appendChild(a);
  }

  // Novedades / Changelog
  document.getElementById("changelog-title").textContent = `Musikapp v${ver}`;
  document.getElementById("changelog-date").textContent = manifest.releaseDate
    ? `Publicado el ${formatDateEs(manifest.releaseDate)}`
    : "Última versión estable";
  document.getElementById("footer-version").textContent = `Última versión: v${ver}`;

  const listEl = document.getElementById("changelog-list");
  listEl.innerHTML = "";
  const notes = Array.isArray(manifest.changelog) && manifest.changelog.length > 0
    ? manifest.changelog
    : FALLBACK_MANIFEST.changelog;
  for (const line of notes) {
    const li = document.createElement("li");
    li.textContent = line;
    listEl.appendChild(li);
  }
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
  } catch (_) {
    // Fallback a GitHub Releases API o manifest local
  }

  try {
    const resp = await fetch(GITHUB_API_LATEST, {
      headers: { Accept: "application/vnd.github+json" }
    });
    if (resp.ok) {
      const rel = await resp.json();
      const ver = (rel.tag_name || "").replace(/^v/i, "") || FALLBACK_MANIFEST.versionName;
      const assets = Array.isArray(rel.assets) ? rel.assets : [];
      const findApk = (kw) => assets.find((a) => a.name.toLowerCase().includes(kw) && a.name.endsWith(".apk"));
      const arm64 = findApk("arm64") || findApk("celular");
      const arm32 = findApk("arm32") || findApk("armeabi");
      const universal = findApk("universal");
      const x86 = findApk("x86_64") || findApk("emulador");

      const dynamicManifest = {
        ...FALLBACK_MANIFEST,
        versionName: ver,
        releaseDate: (rel.published_at || "").slice(0, 10),
        apks: {
          arm64: arm64 ? { ...FALLBACK_MANIFEST.apks.arm64, url: arm64.browser_download_url, sizeBytes: arm64.size } : FALLBACK_MANIFEST.apks.arm64,
          arm32: arm32 ? { ...FALLBACK_MANIFEST.apks.arm32, url: arm32.browser_download_url, sizeBytes: arm32.size } : FALLBACK_MANIFEST.apks.arm32,
          universal: universal ? { ...FALLBACK_MANIFEST.apks.universal, url: universal.browser_download_url, sizeBytes: universal.size } : FALLBACK_MANIFEST.apks.universal,
          x86_64: x86 ? { ...FALLBACK_MANIFEST.apks.x86_64, url: x86.browser_download_url, sizeBytes: x86.size } : FALLBACK_MANIFEST.apks.x86_64
        }
      };
      renderManifest(dynamicManifest);
      return;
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

function setupActions() {
  document.getElementById("whatsapp-share-btn").addEventListener("click", () => {
    const ver = currentManifest.versionName || "2.4.0";
    const pageUrl = window.location.href;
    const text = `🎧 Descarga *Musikapp v${ver}* para Android (música sin anuncios, video HD, descargas M4A/MP3, Google Home y actualización automática):\n${pageUrl}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, "_blank", "noopener");
  });

  document.getElementById("copy-sha-btn").addEventListener("click", async () => {
    if (!activePrimarySha256) {
      showToast("SHA-256 verificado automáticamente al actualizar dentro de Musikapp");
      return;
    }
    try {
      await navigator.clipboard.writeText(activePrimarySha256);
      showToast("SHA-256 copiado al portapapeles ✓");
    } catch (_) {
      showToast(`SHA-256: ${activePrimarySha256.slice(0, 20)}...`);
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  renderManifest(FALLBACK_MANIFEST);
  loadLiveVersion();
  setupInteractivePhoneMockup();
  setupActions();
});
