export const config = {
  runtime: "edge",
  maxDuration: 300
};

const REPO = "Dragon-07/musikapp-releases";
const ALLOWED_TAG = /^v\d+\.\d+\.\d+$/;
const ALLOWED_FILE = /^Musikapp-v\d+\.\d+\.\d+-(arm64|arm32|universal|x86_64)\.apk$/;

export default async function handler(request) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
        "Access-Control-Allow-Headers": "*"
      }
    });
  }

  const { searchParams } = new URL(request.url);
  const tag = (searchParams.get("tag") || "").trim();
  const file = (searchParams.get("file") || "").trim();

  if (!ALLOWED_TAG.test(tag) || !ALLOWED_FILE.test(file)) {
    return new Response("Parámetros de descarga inválidos", { status: 400 });
  }

  const targetUrl = `https://github.com/${REPO}/releases/download/${tag}/${file}`;

  const upstream = await fetch(targetUrl, {
    method: request.method === "HEAD" ? "HEAD" : "GET",
    redirect: "follow",
    headers: {
      "User-Agent": "Musikapp-Web-Downloader/2.5"
    }
  });

  if (!upstream.ok) {
    return new Response(`No se pudo obtener el instalador (HTTP ${upstream.status})`, {
      status: upstream.status
    });
  }

  const headers = new Headers();
  headers.set("Content-Type", "application/vnd.android.package-archive");
  headers.set("Content-Disposition", `attachment; filename="${file}"`);
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Expose-Headers", "Content-Length, Content-Disposition");
  headers.set("Cache-Control", "public, max-age=3600");

  const contentLength = upstream.headers.get("content-length");
  if (contentLength) {
    headers.set("Content-Length", contentLength);
  }

  return new Response(request.method === "HEAD" ? null : upstream.body, {
    status: 200,
    headers
  });
}
