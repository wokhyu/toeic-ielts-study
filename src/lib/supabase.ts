import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(url && anonKey);

/** Null when the site is built without Supabase settings (course previews still work). */
// PKCE keeps the auth redirect in the query string (?code=...), so it does not clash with the hash router.
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!, { auth: { flowType: 'pkce' } })
  : null;

export function db(): SupabaseClient {
  if (!supabase) throw new Error('Supabase chưa được cấu hình');
  return supabase;
}

/** Base URL of the public bucket holding on-tap-11 formula images. */
export const otMediaBase = url ? `${url.replace(/\/$/, '')}/storage/v1/object/public/ot-media/` : '/media/';

/** Technical failures, said as what happened and what to do next. */
const PLAIN_WORDS: [RegExp, string][] = [
  [
    /failed to fetch|networkerror|network request failed|load failed/i,
    'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.',
  ],
  [/\bjwt\b|not signed in|refresh token/i, 'Phiên đăng nhập đã hết hạn. Đăng nhập lại để học tiếp.'],
  [/statement timeout/i, 'Máy chủ trả lời quá lâu. Đợi một lát rồi thử lại.'],
  [
    /not enrolled|row-level security|permission denied|admin only/i,
    'Tài khoản của bạn chưa có quyền làm việc này.',
  ],
  [/admins cannot remove their own admin role/i, 'Bạn không tự bỏ quyền quản trị của mình được.'],
  [/attempt not found/i, 'Không tìm thấy bài thi này.'],
];

export function errorMessage(e: unknown): string {
  const raw = e && typeof e === 'object' && 'message' in e ? String(e.message) : String(e);
  return PLAIN_WORDS.find(([pattern]) => pattern.test(raw))?.[1] ?? raw;
}
