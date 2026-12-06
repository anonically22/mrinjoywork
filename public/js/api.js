let handlers = {
  onUnauthorized: null,
  onPasswordChangeRequired: null,
  onErrorToast: null
};

export function configureApiHandlers(nextHandlers) {
  handlers = { ...handlers, ...nextHandlers };
}

export async function api(path, options = {}) {
  const { method = 'GET', body, headers = {}, suppressErrorToast = false } = options;

  const init = {
    method,
    credentials: 'same-origin',
    headers: {
      ...headers
    }
  };

  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(path, init);
  } catch (err) {
    const message = 'Network error. Please check your connection.';
    if (!suppressErrorToast && handlers.onErrorToast) {
      handlers.onErrorToast(message);
    }
    throw new Error(message, { cause: err });
  }

  let data = null;
  const contentType = res.headers.get('Content-Type') || '';
  if (contentType.includes('application/json')) {
    data = await res.json().catch(() => null);
  }

  if (res.status === 401) {
    if (handlers.onUnauthorized && path !== '/api/auth/login') {
      handlers.onUnauthorized();
    }
    const err = new Error(data?.message || 'Authentication required.');
    err.status = 401;
    err.code = data?.error || 'unauthorized';
    err.data = data;
    throw err;
  }

  if (res.status === 403 && data?.error === 'password_change_required') {
    if (handlers.onPasswordChangeRequired) {
      handlers.onPasswordChangeRequired();
    }
    const err = new Error(data.message || 'Password change required.');
    err.status = 403;
    err.code = 'password_change_required';
    err.data = data;
    throw err;
  }

  if (!res.ok) {
    const message = data?.message || `Request failed (${res.status})`;
    if (!suppressErrorToast && handlers.onErrorToast) {
      handlers.onErrorToast(message);
    }
    const err = new Error(message);
    err.status = res.status;
    err.code = data?.error || 'error';
    err.data = data;
    throw err;
  }

  return data;
}
