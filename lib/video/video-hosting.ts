import jwt from "jsonwebtoken";

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

export function extractYouTubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
      return YOUTUBE_ID_REGEX.test(id) ? id : null;
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      const vParam = parsed.searchParams.get("v");
      if (vParam && YOUTUBE_ID_REGEX.test(vParam)) return vParam;

      const segments = parsed.pathname.split("/").filter(Boolean);
      if (
        segments.length >= 2 &&
        (segments[0] === "embed" ||
          segments[0] === "shorts" ||
          segments[0] === "live")
      ) {
        return YOUTUBE_ID_REGEX.test(segments[1]) ? segments[1] : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function validateAndNormalizeYouTubeUrl(rawUrl: string): {
  valid: boolean;
  videoId: string | null;
  watchUrl: string | null;
  embedUrl: string | null;
} {
  const videoId = extractYouTubeVideoId(rawUrl);
  if (!videoId) {
    return { valid: false, videoId: null, watchUrl: null, embedUrl: null };
  }

  return {
    valid: true,
    videoId,
    watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
    embedUrl: `https://www.youtube.com/embed/${videoId}`,
  };
}

export const YT_COOKIE_NAME = "yt_channel_conn";

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim(),
  );
}

export function isCloudflareStreamConfigured(): boolean {
  return Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID?.trim() &&
      process.env.CLOUDFLARE_API_TOKEN?.trim(),
  );
}

export function isCloudflareSigningConfigured(): boolean {
  return Boolean(
    process.env.CLOUDFLARE_STREAM_SIGNING_KEY_ID?.trim() &&
      process.env.CLOUDFLARE_STREAM_SIGNING_KEY_PEM?.trim(),
  );
}

export async function requestCloudflareDirectUpload(
  maxDurationSeconds = 14400,
): Promise<
  | { configured: true; uid: string; uploadURL: string }
  | { configured: false; message: string }
> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();

  if (!accountId || !apiToken) {
    return {
      configured: false,
      message:
        "تكامل Cloudflare Stream غير مفعّل في متغيرات البيئة (.env) بعد. يمكنك حفظ معرّف الفيديو (UID) أو استكمال مفاتيح Cloudflare لاحقًا.",
    };
  }

  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/stream/direct_upload`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        maxDurationSeconds,
        requireSignedURLs: true,
      }),
    },
  );

  const payload = await response.json();
  if (!response.ok || !payload?.success || !payload?.result?.uploadURL) {
    throw new Error(
      payload?.errors?.[0]?.message ||
        "تعذر إنشاء رابط الرفع المباشر من Cloudflare Stream.",
    );
  }

  return {
    configured: true,
    uid: payload.result.uid as string,
    uploadURL: payload.result.uploadURL as string,
  };
}

export function createCloudflareSignedPlayback(
  videoUid: string,
  expiresInSeconds = 3600,
): {
  signed: boolean;
  playbackUrl: string | null;
  expiresAt: string | null;
  message?: string;
} {
  const keyId = process.env.CLOUDFLARE_STREAM_SIGNING_KEY_ID?.trim();
  const pemRaw = process.env.CLOUDFLARE_STREAM_SIGNING_KEY_PEM?.trim();
  const subdomain =
    process.env.CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN?.trim() ||
    "videodelivery.net";

  if (!keyId || !pemRaw) {
    return {
      signed: false,
      playbackUrl: null,
      expiresAt: null,
      message:
        "مفاتيح توقيع روابط التشغيل (CLOUDFLARE_STREAM_SIGNING_KEY_ID / PEM) غير مضبوطة بعد.",
    };
  }

  const pem = pemRaw.replace(/\\n/g, "\n");
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + expiresInSeconds;

  const token = jwt.sign(
    {
      sub: videoUid,
      kid: keyId,
      exp: expSec,
      nbf: nowSec - 10,
      downloadable: false,
    },
    pem,
    { algorithm: "RS256" },
  );

  return {
    signed: true,
    playbackUrl: `https://${subdomain}/${token}/iframe`,
    expiresAt: new Date(expSec * 1000).toISOString(),
  };
}
