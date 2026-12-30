import { errorMessage } from './supabase.ts';

/** Supabase Auth error codes, said as what happened and what to do next. */
const BY_CODE: Record<string, string> = {
  invalid_credentials: 'Email hoặc mật khẩu chưa đúng.',
  email_not_confirmed: 'Email này chưa được xác nhận. Mở thư xác nhận trong hộp thư rồi bấm vào link.',
  user_already_exists: 'Email này đã có tài khoản. Hãy đăng nhập.',
  email_exists: 'Email này đã có tài khoản. Hãy đăng nhập.',
  weak_password: 'Mật khẩu này dễ đoán. Hãy chọn mật khẩu dài hơn hoặc thêm chữ số.',
  same_password: 'Mật khẩu mới phải khác mật khẩu cũ.',
  email_address_invalid: 'Địa chỉ email này không dùng được. Kiểm tra lại cách viết.',
  over_email_send_rate_limit: 'Vừa gửi nhiều thư quá. Đợi vài phút rồi thử lại.',
  over_request_rate_limit: 'Bạn thử nhiều lần quá. Đợi vài phút rồi thử lại.',
  signup_disabled: 'Trang này đang tạm dừng nhận tài khoản mới.',
  user_banned: 'Tài khoản này đang bị khóa. Hãy liên hệ quản trị viên.',
  session_expired: 'Phiên đăng nhập đã hết hạn. Đăng nhập lại để học tiếp.',
  session_not_found: 'Phiên đăng nhập đã hết hạn. Đăng nhập lại để học tiếp.',
  request_timeout: 'Máy chủ trả lời quá lâu. Đợi một lát rồi thử lại.',
};

export function authErrorMessage(e: unknown): string {
  const code = e && typeof e === 'object' && 'code' in e ? String(e.code) : '';
  return BY_CODE[code] ?? errorMessage(e);
}
