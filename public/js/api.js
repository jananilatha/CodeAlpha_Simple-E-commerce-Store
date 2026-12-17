// Reusable Fetch API helper for CodeAlpha_EcommerceStore
// Handles base URL, JSON headers, HTTP-only cookies, CSRF header, and error extraction.

const API_BASE = window.CODEALPHA_API_BASE || '';

async function request(endpoint, options = {}) {
  const { method = 'GET', body = null, headers = {} } = options;

  const config = {
    method,
    credentials: 'include', // Sends HTTP-only JWT cookie automatically
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest', // CSRF protection header for cookie-auth mutations
      ...headers,
    },
  };

  if (body !== null && method !== 'GET') {
    config.body = JSON.stringify(body);
  }

  const response = await fetch(`${API_BASE}${endpoint}`, config);

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const error = new Error(data?.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const api = {
  get: (endpoint) => request(endpoint, { method: 'GET' }),
  post: (endpoint, body) => request(endpoint, { method: 'POST', body }),
  put: (endpoint, body) => request(endpoint, { method: 'PUT', body }),
  delete: (endpoint) => request(endpoint, { method: 'DELETE' }),
};
