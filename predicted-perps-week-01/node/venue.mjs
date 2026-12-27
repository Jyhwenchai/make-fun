// Only the live clients use this authenticated predicted.gg connection.
export function createVenue(env, fetchFn) {
  const baseUrl = (env.PREDICTED_API_URL || env.CT_API_URL || 'https://api.predicted.gg').trim().replace(/\/+$/, '');
  const apiKey = env.CT_API_KEY?.trim();
  if (!apiKey) throw new Error('Missing required environment variable: CT_API_KEY');

  async function request(path, order) {
    let response;
    let body;
    try {
      response = await fetchFn(baseUrl + path, {
        method: order ? 'POST' : 'GET',
        redirect: 'error',
        signal: AbortSignal.timeout(30_000),
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          authorization: `Bearer ${apiKey}`,
        },
        body: order ? JSON.stringify(order) : undefined,
      });
      body = await response.text();
    } catch (err) {
      const failure = err?.name === 'TimeoutError' ? 'timed out' : 'failed';
      throw new Error(`Request to ${path} ${failure}`);
    }
    // Error pages, JSON parse errors and transport exceptions can echo
    // credentials. Only surface the endpoint and status to the CLI.
    if (!response.ok) throw new Error(`HTTP ${response.status} ${path}`);
    try {
      return JSON.parse(body);
    } catch {
      throw new Error(`Invalid JSON from ${path}`);
    }
  }

  return {
    baseUrl,
    account: () => request('/v1/account'),
    positions: () => request('/v1/positions'),
    order: (order) => request('/v1/orders', order),
  };
}
