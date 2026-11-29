
const API_URL = (
  import.meta.env.VITE_API_URL ||
  'https://shrihari-q74s.onrender.com/api'
).replace(/\/+$/, '');

const ADMIN_TOKEN_KEY = 'qrDineAdminToken';

function isAdminRequest(path: string, method: string): boolean {
  const normalizedPath = path.split('?')[0].replace(/\/+$/, '') || '/';
  const upperMethod = method.toUpperCase();

  // All reports and table endpoints require admin authentication.
  if (
    normalizedPath.startsWith('/reports') ||
    normalizedPath.startsWith('/tables')
  ) {
    return true;
  }

  // Admin order listing and management.
  if (normalizedPath === '/orders') {
    return upperMethod === 'GET';
  }

  if (
    /^\/orders\/[^/]+\/(status|payment)$/.test(normalizedPath)
  ) {
    return upperMethod === 'PATCH';
  }

  // Menu GET requests remain public.
  if (normalizedPath === '/menu') {
    return ['POST'].includes(upperMethod);
  }

  if (/^\/menu\/[^/]+$/.test(normalizedPath)) {
    return ['PATCH', 'DELETE'].includes(upperMethod);
  }

  // Settings GET remains public; updates require admin.
  if (normalizedPath === '/settings') {
    return upperMethod === 'PUT';
  }

  return false;
}

export async function api<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  const method = init.method || 'GET';

  if (
    init.body &&
    !(init.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  const adminRequest = isAdminRequest(path, method);

  if (adminRequest) {
    const token = localStorage.getItem(ADMIN_TOKEN_KEY);

    if (!token) {
      throw new Error('Admin authentication required. Please login again.');
    }

    headers.set('X-Admin-Token', token);
  }

  const response = await fetch(
    `${API_URL}${path.startsWith('/') ? path : `/${path}`}`,
    {
      ...init,
      headers,
    }
  );

  if (
    adminRequest &&
    (response.status === 401 || response.status === 403)
  ) {
    localStorage.removeItem(ADMIN_TOKEN_KEY);

    window.dispatchEvent(
      new CustomEvent('qrDineAdminUnauthorized')
    );
  }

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
