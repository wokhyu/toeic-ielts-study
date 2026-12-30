import { describe, expect, it } from 'vitest';
import { authErrorMessage } from './auth-errors.ts';
import { errorMessage } from './supabase.ts';

describe('errorMessage', () => {
  it('says technical failures in plain words', () => {
    expect(errorMessage(new TypeError('Failed to fetch'))).toMatch(/^Không kết nối được máy chủ/);
    expect(errorMessage({ message: 'JWT expired' })).toMatch(/Đăng nhập lại/);
    expect(errorMessage({ message: 'new row violates row-level security policy' })).toMatch(/chưa có quyền/);
  });

  it('keeps a message it has no better words for', () => {
    expect(errorMessage(new Error('Bài thi đã hết giờ hoặc đã nộp.'))).toBe(
      'Bài thi đã hết giờ hoặc đã nộp.',
    );
    expect(errorMessage('lỗi lạ')).toBe('lỗi lạ');
  });
});

describe('authErrorMessage', () => {
  it('translates by error code, not by the English text', () => {
    expect(authErrorMessage({ code: 'invalid_credentials', message: 'Invalid login credentials' })).toBe(
      'Email hoặc mật khẩu chưa đúng.',
    );
    expect(authErrorMessage({ code: 'same_password', message: 'x' })).toMatch(/phải khác mật khẩu cũ/);
  });

  it('falls back to the general messages', () => {
    expect(authErrorMessage(new TypeError('Failed to fetch'))).toMatch(/^Không kết nối được máy chủ/);
    expect(authErrorMessage({ code: 'brand_new_code', message: 'Something else' })).toBe('Something else');
  });
});
