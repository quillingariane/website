const DBK_HOSTS = new Set(["d-bk.net", "www.d-bk.net"]);
const DB_HOSTS = new Set(["dofusbook.net", "www.dofusbook.net"]);
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function extractBuildId(urlObj) {
  const m = urlObj.pathname.match(/\/equipement\/(\d+)(?:[-/]|$)/);
  return m ? m[1] : null;
}

async function resolveBuildId(rawUrl, signal) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;

  if (DB_HOSTS.has(parsed.hostname)) {
    return extractBuildId(parsed);
  }

  if (DBK_HOSTS.has(parsed.hostname)) {
    if (!/^\/(?:[a-z]{2}\/)?d\/[A-Za-z0-9]+\/?$/.test(parsed.pathname)) {
      return null;
    }
    const r = await fetch(parsed.toString(), {
      method: "GET",
      redirect: "manual",
      signal,
    });
    const loc = r.headers.get("location");
    if (!loc) return null;
    const next = new URL(loc, parsed);
    if (next.protocol !== "https:" || !DB_HOSTS.has(next.hostname)) {
      return null;
    }
    return extractBuildId(next);
  }

  return null;
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "method_not_allowed" });
  }

  const rawUrl = Array.isArray(req.query.url) ? req.query.url[0] : req.query.url;
  if (!rawUrl || typeof rawUrl !== "string") {
    return res.status(400).json({ error: "missing_url" });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);

  try {
    const buildId = await resolveBuildId(rawUrl.trim(), controller.signal);
    if (!buildId || !/^\d{1,12}$/.test(buildId)) {
      return res.status(400).json({ error: "invalid_dofusbook_url" });
    }

    const upstream = await fetch(
      `https://www.dofusbook.net/api/stuffs/dofus/public/${buildId}`,
      {
        headers: {
          "User-Agent": UA,
          Accept: "application/json",
          Referer: "https://www.dofusbook.net/",
        },
        signal: controller.signal,
      }
    );

    const ctype = upstream.headers.get("content-type") || "";
    if (!upstream.ok || !ctype.includes("application/json")) {
      return res.status(502).json({
        error: "upstream_blocked_or_failed",
        upstreamStatus: upstream.status,
        contentType: ctype.split(";")[0] || null,
      });
    }

    const data = await upstream.json();
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=3600, stale-while-revalidate=86400"
    );
    return res.status(200).json({
      sourceUrl: data.stuff?.short_url
        ? `https://d-bk.net/fr/d/${data.stuff.short_url}`
        : `https://www.dofusbook.net/desktop/fr/equipement/${buildId}-db/objets`,
      author: data.user?.name || null,
      stuff: data.stuff,
      items: data.items,
    });
  } catch (err) {
    const isTimeout = err?.name === "AbortError";
    return res.status(isTimeout ? 504 : 502).json({
      error: isTimeout ? "upstream_timeout" : "fetch_failed",
    });
  } finally {
    clearTimeout(timer);
  }
}