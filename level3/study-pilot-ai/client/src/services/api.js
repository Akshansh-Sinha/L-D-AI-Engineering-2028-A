const base = import.meta.env.VITE_API_URL || "/api";

export async function api(path, method = "GET", body) {
  const res = await fetch(base + path, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json", "X-StudyPilot": "1" },
    body: JSON.stringify(body),
  });
  if (res.status === 204) return null;
  if (res.status === 401 && !path.startsWith("/auth/")) {
    window.dispatchEvent(new Event("session-ended"));
  }
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.error || "Request failed"), { status: res.status });
  return data;
}
