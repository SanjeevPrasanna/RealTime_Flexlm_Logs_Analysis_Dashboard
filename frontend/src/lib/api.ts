// Single source for backend base URL. Override with VITE_API_URL in prod.
export const API_BASE =
  (import.meta as any).env?.VITE_API_URL || "http://localhost:3000";

export const apiUrl = (path: string) =>
  `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;

export async function getJSON<T = any>(path: string): Promise<T> {
  const res = await fetch(apiUrl(path));
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}
