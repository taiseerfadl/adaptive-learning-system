let inFlightRefresh: Promise<boolean> | null = null;

export async function refreshSessionOnce(): Promise<boolean> {
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    try {
      const res = await fetch("/api/auth/refresh", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

export async function instructorFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const firstRes = await fetch(input, {
    ...init,
    credentials: "include",
    cache: "no-store",
  });

  if (firstRes.status !== 401) {
    return firstRes;
  }

  const refreshed = await refreshSessionOnce();
  if (!refreshed) {
    return firstRes;
  }

  return fetch(input, {
    ...init,
    credentials: "include",
    cache: "no-store",
  });
}
