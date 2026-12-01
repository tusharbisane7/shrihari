
const API_URL = (
  import.meta.env.VITE_API_URL || 'https://shrihari-q74s.onrender.com/api'
).replace(/\/+$/, '');

const ADMIN_TOKEN_KEY = 'qrDineAdminToken';

// =====================================================
// ADMIN REQUEST DETECTION
// =====================================================

function isAdminRequest(path: string, method: string): boolean {
  const normalizedPath =
    path.split('?')[0].replace(/\/+$/, '') || '/';

  const upperMethod = method.toUpperCase();

  // Reports and Tables: Admin only
  if (
    normalizedPath.startsWith('/reports') ||
    normalizedPath.startsWith('/tables')
  ) {
    return true;
  }

  // Customer Sessions: Admin only
  // GET /orders/sessions/admin
  if (normalizedPath === '/orders/sessions/admin') {
    return upperMethod === 'GET';
  }

  // Orders
  if (normalizedPath === '/orders') {
    return upperMethod === 'GET';
  }

  if (/^\/orders\/[^/]+\/(status|payment)$/.test(normalizedPath)) {
    return upperMethod === 'PATCH';
  }

  // Menu management
  if (normalizedPath === '/menu') {
    return upperMethod === 'POST';
  }

  if (/^\/menu\/[^/]+$/.test(normalizedPath)) {
    return ['PATCH', 'DELETE'].includes(upperMethod);
  }

  // Settings management
  if (normalizedPath === '/settings') {
    return upperMethod === 'PUT';
  }

  // Coupon management
  // Includes:
  // GET    /coupons/admin
  // POST   /coupons/admin
  // POST   /coupons/admin/generate-code
  // PATCH  /coupons/admin/:id
  // DELETE /coupons/admin/:id
  //
  // Does NOT include customer endpoint:
  // POST /coupons/validate
  if (
    normalizedPath === '/coupons/admin' ||
    normalizedPath.startsWith('/coupons/admin/')
  ) {
    return true;
  }

  return false;
}

// =====================================================
// API REQUEST
// =====================================================

export async function api<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);

  const method = init.method || 'GET';

  // Automatically set JSON content type
  if (
    init.body &&
    !(init.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  const adminRequest = isAdminRequest(path, method);

  // Attach admin authentication token
  if (adminRequest) {
    const token = localStorage.getItem(ADMIN_TOKEN_KEY);

    if (!token) {
      throw new Error(
        'Admin authentication required. Please login again.'
      );
    }

    headers.set('X-Admin-Token', token);
  }

  // Build API URL
  const url = `${API_URL}${
    path.startsWith('/') ? path : `/${path}`
  }`;

  const response = await fetch(url, {
    ...init,
    headers,
  });

  // Handle expired or invalid admin authentication
  if (
    adminRequest &&
    (response.status === 401 || response.status === 403)
  ) {
    localStorage.removeItem(ADMIN_TOKEN_KEY);

    window.dispatchEvent(
      new CustomEvent('qrDineAdminUnauthorized')
    );
  }

  // Handle API errors
  if (!response.ok) {
    const data = await response.json().catch(() => ({
      message: 'Request failed',
    }));

    throw new Error(
      data.message || `Request failed (${response.status})`
    );
  }

  // Handle empty responses
  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}
