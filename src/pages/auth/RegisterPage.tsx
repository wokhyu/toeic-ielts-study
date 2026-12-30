import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { buttonClass } from '../../components/styles.ts';
import { Button, Card, ErrorBox, Field, inputClass, PasswordField } from '../../components/ui.tsx';
import { useAuth } from '../../lib/auth-context.ts';
import { authErrorMessage } from '../../lib/auth-errors.ts';
import { db, isSupabaseConfigured } from '../../lib/supabase.ts';
import { AuthHeader } from './AuthHeader.tsx';

export function RegisterPage() {
  const { session } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (session) return <Navigate to="/khoa-hoc" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { data, error: err } = await db().auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { display_name: name.trim() },
        emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}`,
      },
    });
    setBusy(false);
    if (err) {
      setError(authErrorMessage(err));
      return;
    }
    // With e-mail confirmation on, there is no session until the link is clicked.
    if (!data.session) setSent(true);
  };

  if (sent) {
    return (
      <Card className="mx-auto max-w-sm">
        <AuthHeader mood="cheer" title="Kiểm tra email nhé" />
        <p className="text-sm text-ink-soft">
          Đã gửi link xác nhận tới <b className="break-words text-ink">{email}</b>. Bấm link đó rồi đăng nhập
          để chọn khóa học. Vài phút mà chưa thấy thì tìm trong thư rác.
        </p>
        <Link to="/dang-nhap" className={buttonClass('primary', 'md', 'mt-4 w-full')}>
          Đến trang đăng nhập
        </Link>
      </Card>
    );
  }

  return (
    <Card className="mx-auto max-w-sm">
      <AuthHeader mood="cheer" title="Tạo tài khoản" subtitle="Xong là gửi được yêu cầu vào khóa học ngay." />
      <form className="space-y-3" onSubmit={(e) => void submit(e)}>
        <Field label="Tên hiển thị" hint="Các bạn cùng khóa thấy tên này trên bảng xếp hạng.">
          <input
            className={inputClass}
            name="name"
            autoComplete="name"
            required
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Email">
          <input
            className={inputClass}
            type="email"
            name="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <PasswordField
          label="Mật khẩu"
          hint="Ít nhất 8 ký tự."
          name="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && <ErrorBox message={error} />}
        <Button type="submit" className="w-full" disabled={busy || !isSupabaseConfigured}>
          {busy ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'}
        </Button>
      </form>
      <p className="mt-4 border-t border-line pt-4 text-center text-sm text-ink-soft">
        Đã có tài khoản?{' '}
        <Link to="/dang-nhap" className="font-medium text-brand-ink underline underline-offset-2">
          Đăng nhập
        </Link>
      </p>
    </Card>
  );
}
