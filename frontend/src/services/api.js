const runtimeApiUrl = typeof window === "undefined" ? undefined : window.__WATCHTOWER_CONFIG__?.apiUrl;
const apiUrl = (runtimeApiUrl ?? import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export async function api(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers || {}),
  };

  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    credentials: "include",
    headers,
  });

  let body = null;
  try {
    body = await response.json();
  } catch {
    /* empty response */
  }

  if (!response.ok || body?.ok === false || body?.error) {
    const detail = Array.isArray(body?.detail) ? body.detail.map((error) => error.msg).join(" ") : body?.detail;
    throw new Error(detail || body?.error || body?.message || `Request failed (${response.status})`);
  }
  return body;
}

export { apiUrl };
