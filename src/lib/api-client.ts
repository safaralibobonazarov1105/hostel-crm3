export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T = any>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    credentials: "include",
  });

  let body: any = null;
  try {
    body = await res.json();
  } catch {
    // тело может быть пустым
  }

  if (!res.ok) {
    throw new ApiError(body?.message || body?.error || "Ошибка сети", res.status);
  }
  return body as T;
}
