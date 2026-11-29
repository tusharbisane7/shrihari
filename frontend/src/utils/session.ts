const SESSION_KEY = 'qrDineSession';
const TOKEN_KEY = 'qrDineSessionToken';

const API_URL = (
  import.meta.env.VITE_API_URL || 'https://shrihari-q74s.onrender.com/api'
).replace(/\/$/, '');

export type CustomerSession = {
  sessionId: string;
  name: string;
  table: string;
  expiresAt: number;
};

export async function createSession(name: string, table: string) {
  const response = await fetch(`${API_URL}/orders/session`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name, table }),
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Unable to create customer session.');
  }

  localStorage.setItem(SESSION_KEY, JSON.stringify(data.session));
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem('qrTable', table);

  return data.session as CustomerSession;
}

export function getSession(): CustomerSession | null {
  try {
    const session = JSON.parse(
      localStorage.getItem(SESSION_KEY) || 'null'
    ) as CustomerSession | null;

    const token = localStorage.getItem(TOKEN_KEY);

    if (
      !session ||
      !token ||
      !session.sessionId ||
      session.expiresAt <= Date.now()
    ) {
      endSession();
      return null;
    }

    return session;
  } catch {
    endSession();
    return null;
  }
}

export function getSessionToken(): string | null {
  if (!getSession()) return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function endSession() {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem('qrDineOrders');
}

export async function customerRequest(
  path: string,
  options: RequestInit = {}
) {
  const token = getSessionToken();

  if (!token) {
    endSession();
    throw new Error('Your session has expired. Please scan the table QR again.');
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
      Authorization: `Bearer ${token}`,
    },
  });

  if (response.status === 401) {
    endSession();
    throw new Error('Your session has expired. Please scan the table QR again.');
  }

  return response;
}