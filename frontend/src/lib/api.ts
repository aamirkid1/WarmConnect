
const API_URL = process.env.NEXT_PUBLIC_API_URL;

export async function apiRequest<T>(
  endpoint: string,
  options?: RequestInit,
  authenticated = false
): Promise<T> {
  if (!API_URL) {
    throw new Error("Backend API URL is not configured.");
  }

  const headers = new Headers(options?.headers);

  headers.set("Content-Type", "application/json");

  if (authenticated && typeof window !== "undefined") {
    const token = localStorage.getItem("warmconnect_token");

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.message ||
        data?.error ||
        `API request failed: ${response.status}`
    );
  }

  return data as T;
}
