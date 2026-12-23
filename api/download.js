export const config = {
  runtime: "edge",
  maxDuration: 300
};

const REPO = "Dragon-07/musikapp-releases";
const PRIMARY_ORIGIN = "https://musikapp07.vercel.app";
const ALLOWED_ORIGINS = new Set([
  "https://musikapp07.vercel.app",
  "https://musikapp-releases.vercel.app"
]);
const ALLOWED_TAG = /^v\d+\.\d+\.\d+$/;
const ALLOWED_FILE = /^Musikapp-v\d+\.\d+\.\d+-(arm64|arm32|universal|x86_64)\.apk$/;

export default async function handler(request) {
  const method = (request.method || "GET").toUpperCase();
  const origin = request.headers.get("origin") || "";
  const secFetchSite = (request.headers.get("sec-fetch-site") || "").toLowerCase();

  // Protección anti-leeching / hotlinking: solo permitir peticiones desde nuestros portales oficiales
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return new Response("Origen no autorizado", { status: 403 });
  }
  const allowedOriginHeader = origin && ALLOWED_ORIGINS.has(origin) ? origin : PRIMARY_ORIGIN;
  if (secFetchSite === "cross-site") {
    return new Response("Acceso directo externo no permitido", { status: 403 });
  }

  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": allowedOriginHeader,
        "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Vary": "Origin"
      }
    });
  }

  if (method !== "GET" && method !== "HEAD") {
    return new Response("Método no permitido", {
      status: 405,
      headers: { Allow: "GET, HEAD, OPTIONS" }
    });
  }

  const { searchParams } = new URL(request.url);
  const tag = (searchParams.get("tag") || "").trim();
  const file = (searchParams.get("file") || "").trim();

  if (!ALLOWED_TAG.test(tag) || !ALLOWED_FILE.test(file) || !file.startsWith(`Musikapp-${tag}-`)) {
    return new Response("Parámetros de descarga inválidos", { status: 400 });
  }

  const targetUrl = `https://github.com/${REPO}/releases/download/${tag}/${file}`;

  const upstream = await fetch(targetUrl, {
    method: method === "HEAD" ? "HEAD" : "GET",
    redirect: "follow",
    headers: {
      "User-Agent": "Musikapp-Web-Downloader/2.5"
    }
  });

  if (!upstream.ok) {
    return new Response("No se pudo obtener el instalador solicitado", {
      status: upstream.status === 404 ? 404 : 502
    });
  }

  const headers = new Headers();
  headers.set("Content-Type", "application/vnd.android.package-archive");
  headers.set("Content-Disposition", `attachment; filename="${file}"`);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Access-Control-Allow-Origin", allowedOriginHeader);
  headers.set("Access-Control-Expose-Headers", "Content-Length, Content-Disposition");
  headers.set("Vary", "Origin");
  headers.set("Cache-Control", "public, max-age=3600");

  const contentLength = upstream.headers.get("content-length");
  if (contentLength) {
    headers.set("Content-Length", contentLength);
  }

  return new Response(method === "HEAD" ? null : upstream.body, {
    status: 200,
    headers
  });
}
