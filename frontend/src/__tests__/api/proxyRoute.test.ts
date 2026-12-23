/* eslint-disable @typescript-eslint/no-explicit-any */
jest.mock('next/server', () => {
  class MockNextResponse {
    status: number;
    body: any;
    headers: Map<string, string>;

    constructor(body: any, init?: { status?: number; headers?: Record<string, string> }) {
      const status = init?.status ?? 200;
      if ((status === 204 || status === 205 || status === 304) && body !== null && body !== undefined) {
        throw new TypeError(`Response constructor: Invalid response status code ${status} with non-null body`);
      }
      this.status = status;
      this.body = body;
      this.headers = new Map(Object.entries(init?.headers || {}));
    }

    static json(data: any, init?: { status?: number }) {
      return new MockNextResponse(JSON.stringify(data), {
        status: init?.status ?? 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    async text() {
      if (this.body == null) return '';
      if (typeof this.body === 'string') return this.body;
      return Buffer.from(this.body).toString('utf8');
    }

    async json() {
      return JSON.parse(await this.text());
    }
  }

  return {
    NextRequest: class MockNextRequest {},
    NextResponse: MockNextResponse,
  };
});

import { DELETE, GET } from '@/app/api/[...path]/route';

function makeRequest(urlStr: string, method: string) {
  const parsed = new URL(urlStr);
  return {
    method,
    nextUrl: parsed,
    headers: new Headers(),
    cookies: { get: () => undefined },
    arrayBuffer: async () => new ArrayBuffer(0),
  } as any;
}

describe('Catch-all API proxy route (/api/[...path])', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test('returns 204 No Content without throwing 502 Gateway Error when backend returns 204', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 204,
      headers: new Headers(),
      arrayBuffer: async () => new ArrayBuffer(0),
    }) as any;

    const req = makeRequest('http://localhost:3000/api/students/me/subjects/sub-1', 'DELETE');
    const res = await DELETE(req, {
      params: Promise.resolve({ path: ['students', 'me', 'subjects', 'sub-1'] }),
    });

    expect(res.status).toBe(204);
    expect(await res.text()).toBe('');
  });

  test('forwards JSON payload and status on 200 GET', async () => {
    const buf = Buffer.from(JSON.stringify({ success: true }), 'utf8');
    const payload = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    global.fetch = jest.fn().mockResolvedValue({
      status: 200,
      headers: new Headers({ 'Content-Type': 'application/json' }),
      arrayBuffer: async () => payload,
    }) as any;

    const req = makeRequest('http://localhost:3000/api/students/me/subjects', 'GET');
    const res = await GET(req, {
      params: Promise.resolve({ path: ['students', 'me', 'subjects'] }),
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
  });
});
