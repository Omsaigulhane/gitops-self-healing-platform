async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(path, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    });
  } catch {
    const error = new Error('Cannot reach the Task API. Check that the backend is running.');
    error.code = 'NETWORK_ERROR';
    throw error;
  }

  if (response.status === 204) return null;

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(payload?.error?.message ?? `Request failed (${response.status}).`);
    error.code = payload?.error?.code ?? 'REQUEST_FAILED';
    error.status = response.status;
    throw error;
  }

  return payload;
}

export const getTasks = () => request('/api/tasks');
export const getTask = (id) => request(`/api/tasks/${id}`);
export const createTask = (task) => request('/api/tasks', {
  method: 'POST',
  body: JSON.stringify(task),
});
export const updateTask = (id, fields) => request(`/api/tasks/${id}`, {
  method: 'PATCH',
  body: JSON.stringify(fields),
});
export const deleteTask = (id) => request(`/api/tasks/${id}`, { method: 'DELETE' });
export const getHealth = () => request('/health');
export const getReadiness = () => request('/ready');
