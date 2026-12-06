import { describe, expect, it, vi } from 'vitest';
import type { Env } from '../../env';
import { KEEPALIVE_TABLES, pingSupabase } from '../keepalive';

const env = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role',
} as Env;

describe('pingSupabase', () => {
  it('対象テーブルをそれぞれ 1 件だけ取得する', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response('[]', { status: 200 }));
    await pingSupabase(env, fetchMock as unknown as typeof fetch);

    expect(fetchMock).toHaveBeenCalledTimes(KEEPALIVE_TABLES.length);
    const paths = fetchMock.mock.calls.map(([url]) => new URL(url as string).pathname);
    expect(paths).toEqual(KEEPALIVE_TABLES.map((t) => `/rest/v1/${t}`));
    for (const [url, init] of fetchMock.mock.calls) {
      expect(new URL(url as string).searchParams.get('limit')).toBe('1');
      expect((init as RequestInit).headers).toMatchObject({ apikey: 'service-role' });
    }
  });

  it('1 つでも失敗したら残りも投げたうえで例外を投げる', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(async () => new Response('paused', { status: 540 }))
      .mockImplementation(async () => new Response('[]', { status: 200 }));
    await expect(pingSupabase(env, fetchMock as unknown as typeof fetch)).rejects.toThrow('540');
    expect(fetchMock).toHaveBeenCalledTimes(KEEPALIVE_TABLES.length);
  });
});
