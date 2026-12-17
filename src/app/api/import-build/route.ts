const DBK_HOSTS = new Set(["d-bk.net", "www.d-bk.net"]);
const DB_HOSTS = new Set(["dofusbook.net", "www.dofusbook.net"]);
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

interface DofusBookResponse {
  stuff?: {
    short_url?: unknown;
    [key: string]: unknown;
  };
  user?: {
    name?: unknown;
  };
  items?: unknown;
}

function extractBuildId(urlObj: URL): string | null {
  const m = urlObj.pathname.match(/\/equipement\/(\d+)(?:[-/]|$)/);
  return m ? m[1] : null;
}

async function resolveBuildId(
  rawUrl: string,
  signal: AbortSignal
): Promise<string | null> {
  let parsed: URL;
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
    void r.body?.cancel();
    if (!loc) return null;
    const next = new URL(loc, parsed);
    if (next.protocol !== "https:" || !DB_HOSTS.has(next.hostname)) {
      return null;
    }
    return extractBuildId(next);
  }

  return null;
}

export async function GET(request: Request): Promise<Response> {
  const rawUrl = new URL(request.url).searchParams.get("url");
  if (!rawUrl) {
    return Response.json({ error: "missing_url" }, { status: 400 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);

  try {
    const buildId = await resolveBuildId(rawUrl.trim(), controller.signal);
    if (!buildId || !/^\d{1,12}$/.test(buildId)) {
      return Response.json(
        { error: "invalid_dofusbook_url" },
        { status: 400 }
      );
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

    const ctype = upstream.headers.get("content-type") ?? "";
    if (!upstream.ok || !ctype.includes("application/json")) {
      return Response.json(
        {
          error: "upstream_blocked_or_failed",
          upstreamStatus: upstream.status,
          contentType: ctype.split(";")[0] || null,
        },
        { status: 502 }
      );
    }

    const data = (await upstream.json()) as DofusBookResponse;
    const shortUrl =
      typeof data.stuff?.short_url === "string" &&
      /^[A-Za-z0-9]+$/.test(data.stuff.short_url)
        ? `https://d-bk.net/fr/d/${data.stuff.short_url}`
        : `https://www.dofusbook.net/desktop/fr/equipement/${buildId}-db/objets`;

    return Response.json(
      {
        sourceUrl: shortUrl,
        author: typeof data.user?.name === "string" ? data.user.name : null,
        stuff: data.stuff ?? null,
        items: Array.isArray(data.items) ? data.items : [],
      },
      {
        status: 200,
        headers: {
          "Cache-Control":
            "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch (err: unknown) {
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return Response.json(
      { error: isTimeout ? "upstream_timeout" : "fetch_failed" },
      { status: isTimeout ? 504 : 502 }
    );
  } finally {
    clearTimeout(timer);
  }
}