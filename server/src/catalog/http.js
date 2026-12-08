/* Вежливые запросы к источникам: честное имя сборщика, тайм-аут, ETag («что изменилось»), пауза при 429. */
export class HttpError extends Error {
  constructor(status, url, retryAfter) { super(`HTTP ${status} ${url}`); this.status = status; this.retryAfter = retryAfter; }
}

export function makeHttp({ userAgent, timeoutMs = 20000, fetchImpl = globalThis.fetch } = {}) {
  async function get(url, { headers = {}, etag, json = true, method = 'GET', body } = {}) {
    const h = { 'user-agent': userAgent, accept: json ? 'application/json' : '*/*', ...headers };
    if (etag) h['if-none-match'] = etag;
    if (body && typeof body !== 'string') { h['content-type'] = 'application/json'; body = JSON.stringify(body); }
    const r = await fetchImpl(url, { method, headers: h, body, signal: AbortSignal.timeout(timeoutMs), redirect: 'follow' });
    if (r.status === 304) return { notModified: true, etag };
    if (!r.ok) throw new HttpError(r.status, url, Number(r.headers.get('retry-after')) || null);
    const data = json ? await r.json() : await r.text();
    return { data, etag: r.headers.get('etag') };
  }
  return { get };
}
