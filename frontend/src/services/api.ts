
const API_URL = (
  import.meta.env.VITE_API_URL || 'https://shrihari-q74s.onrender.com/api'
).replace(/\/+$/, '');

export async function api<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);

  if (
    init.body &&
    !(init.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(
    `${API_URL}${path.startsWith('/') ? path : `/${path}`}`,
    {
      ...init,
      headers,
    }
  );

  if (!response.ok) {
    const data = await response.json().catch(() => ({
      message: 'Request failed',
    }));

    throw new Error(
      data.message || `Request failed (${response.status})`
    );
  }

  return response.json() as Promise<T>;
}
