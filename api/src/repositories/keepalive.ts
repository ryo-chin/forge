import type { Env } from '../env';

/**
 * Supabase の Free プランは「直近 7 日間に十分なデータベースアクティビティがない」と
 * プロジェクトを一時停止する。公式の目安は「1 日に数回のリクエスト」で、1 日 1 回の
 * 読み取りでは停止予告が来た（2026-12-05）。Cron Trigger から数時間おきに、
 * 複数テーブルへの軽い読み取りを投げる。
 */
export const KEEPALIVE_TABLES = [
  'time_tracker_sessions',
  'time_tracker_budgets',
  'daily_metric_entries',
] as const;

export const pingSupabase = async (env: Env, fetchImpl: typeof fetch = fetch): Promise<void> => {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Supabase REST configuration is missing');
  }
  const failures: string[] = [];
  for (const table of KEEPALIVE_TABLES) {
    const url = new URL(`/rest/v1/${table}`, env.SUPABASE_URL);
    url.searchParams.set('select', 'id');
    url.searchParams.set('limit', '1');
    const response = await fetchImpl(url.toString(), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      },
    });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      failures.push(`${table}: ${response.status} ${body}`);
    }
  }
  if (failures.length > 0) {
    throw new Error(`Supabase keepalive failed: ${failures.join(' / ')}`);
  }
};
