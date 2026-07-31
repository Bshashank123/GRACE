const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

async function fetchJSON(url, options = {}) {
  const { headers: customHeaders, ...restOptions } = options;
  const targetUrl = url.startsWith('http') ? url : `${BASE_URL}${url}`;
  
  try {
    const res = await fetch(targetUrl, {
      ...restOptions,
      headers: {
        'Content-Type': 'application/json',
        ...customHeaders,
      },
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(errorData.detail || `HTTP Error ${res.status}`);
    }
    return res.json();
  } catch (err) {
    // Fallback attempt to http://127.0.0.1:8000 directly if relative URL proxy fails
    if (!url.startsWith('http') && BASE_URL === '') {
      const fallbackRes = await fetch(`http://127.0.0.1:8000${url}`, {
        ...restOptions,
        headers: {
          'Content-Type': 'application/json',
          ...customHeaders,
        },
      });
      if (!fallbackRes.ok) {
        const errorData = await fallbackRes.json().catch(() => ({ detail: fallbackRes.statusText }));
        throw new Error(errorData.detail || `HTTP Error ${fallbackRes.status}`);
      }
      return fallbackRes.json();
    }
    throw err;
  }
}

export const api = {
  getSummary: () => fetchJSON('/dashboard/summary'),
  getItems: () => fetchJSON('/items'),
  getItemHistory: (id) => fetchJSON(`/inventory/${id}/history`),
  getVendors: () => fetchJSON('/vendors'),
  createLog: (data) => fetchJSON('/logs', { method: 'POST', body: JSON.stringify(data) }),
  getForecast: (id) => fetchJSON(`/forecast/${id}`, { method: 'POST' }),
  scoreLogistics: (data) => fetchJSON('/logistics/score', { method: 'POST', body: JSON.stringify(data) }),
  triggerProcurement: (itemId) => fetchJSON('/procurement/trigger', { method: 'POST', body: JSON.stringify({ item_id: itemId }) }),
  sendDiscordReply: (channelId, content) => fetchJSON('/webhook/discord', { method: 'POST', body: JSON.stringify({ channel_id: channelId, author: 'Vendor Rep', content }) }),
  getOrders: () => fetchJSON('/orders'),
  getOrderDetail: (id) => fetchJSON(`/orders/${id}`),
  createItem: (data) => fetchJSON('/items', { method: 'POST', body: JSON.stringify(data) }),
  updateThreshold: (itemId, minThreshold) => fetchJSON(`/items/${itemId}/threshold`, { method: 'PUT', body: JSON.stringify({ min_threshold: minThreshold }) }),
  updateItem: (itemId, data) => fetchJSON(`/items/${itemId}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteItem: (itemId) => fetchJSON(`/items/${itemId}`, { method: 'DELETE' }),
  updateVendor: (vendorId, data) => fetchJSON(`/vendors/${vendorId}`, { method: 'PUT', body: JSON.stringify(data) }),
  scanExpiringStock: () => fetchJSON('/rescue/scan'),
  executeRescueAction: (data) => fetchJSON('/rescue/action', { method: 'POST', body: JSON.stringify(data) }),
  getRescueActions: () => fetchJSON('/rescue/actions'),
  getRescueStats: () => fetchJSON('/rescue/stats'),
};

