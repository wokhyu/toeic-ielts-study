import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Button, Card, ErrorBox, Field, inputClass, PasswordField } from '../../components/ui.tsx';
import { useAuth } from '../../lib/auth-context.ts';
import { authErrorMessage } from '../../lib/auth-errors.ts';
import { db, isSupabaseConfigured } from '../../lib/supabase.ts';
import { AuthHeader } from './AuthHeader.tsx';

type Step = 'sign-in' | 'forgot' | 'sent';

export function LoginPage() {
  const { session } = useAuth();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/khoa-hoc';
  const [step, setStep] = useState<Step>('sign-in');
  // Shared by both forms, so an address typed once is still there on the other one.
  const [email, setEmail] = useState('');

  if (session) return <Navigate to={from} replace />;

  return (
    <Card className="mx-auto max-w-sm">
      {step === 'sign-in' && (
        <SignIn from={from} email={email} onEmail={setEmail} onForgot={() => setStep('forgot')} />
      )}
      {step === 'forgot' && (
        <Forgot
          email={email}
          onEmail={setEmail}
          onSent={() => setStep('sent')}
          onBack={() => setStep('sign-in')}
        />
      )}
      {step === 'sent' && (
        <>
          <AuthHeader mood="cheer" title="Kiểm tra email nhé" />
          <p className="text-sm text-ink-soft">
            Nếu <b className="break-words text-ink">{email}</b> đã có tài khoản, link đặt lại mật khẩu đang
            trên đường tới. Vài phút mà chưa thấy thì tìm trong thư rác.
          </p>
          <Button variant="secondary" className="mt-4 w-full" onClick={() => setStep('sign-in')}>
            Về trang đăng nhập
          </Button>
        </>
      )}
    </Card>
  );
}

function EmailField({ value, onChange }: { value: string; onChange(value: string): void }) {
  return (
    <Field label="Email">
      <input
        className={inputClass}
        type="email"
        name="email"
        autoComplete="username"
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

const passwordOf = (form: HTMLFormElement) => form.querySelector<HTMLInputElement>('input[name="password"]');

function SignIn({
  from,
  email,
  onEmail,
  onForgot,
}: {
  from: string;
  email: string;
  onEmail(email: string): void;
  onForgot(): void;
}) {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError(null);
    const { error: err } = await db().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) {
      setError(authErrorMessage(err));
      passwordOf(form)?.select();
      return;
    }
    navigate(from, { replace: true });
  };

  return (
    <>
      <AuthHeader mood="happy" title="Chào mừng quay lại!" subtitle="Đăng nhập để học tiếp cùng nhóm." />
      <form className="space-y-3" onSubmit={(e) => void submit(e)}>
        <EmailField value={email} onChange={onEmail} />
        <PasswordField
          label="Mật khẩu"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && <ErrorBox message={error} />}
        <Button type="submit" className="w-full" disabled={busy || !isSupabaseConfigured}>
          {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </Button>
      </form>
      <Button variant="ghost" className="mt-2 w-full" onClick={onForgot}>
        Quên mật khẩu?
      </Button>
      <p className="mt-3 border-t border-line pt-4 text-center text-sm text-ink-soft">
        Chưa có tài khoản?{' '}
        <Link to="/dang-ky" className="font-medium text-brand-ink underline underline-offset-2">
          Tạo tài khoản
        </Link>
      </p>
    </>
  );
}

function Forgot({
  email,
  onEmail,
  onSent,
  onBack,
}: {
  email: string;
  onEmail(email: string): void;
  onSent(): void;
  onBack(): void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}#/doi-mat-khau`;
    const { error: err } = await db().auth.resetPasswordForEmail(email.trim(), { redirectTo });
    setBusy(false);
    if (err) setError(authErrorMessage(err));
    else onSent();
  };

  return (
    <>
      <AuthHeader
        mood="thinking"
        title="Quên mật khẩu"
        subtitle="Nhập email của tài khoản để nhận link đặt mật khẩu mới."
      />
      <form className="space-y-3" onSubmit={(e) => void submit(e)}>
        <EmailField value={email} onChange={onEmail} />
        {error && <ErrorBox message={error} />}
        <Button type="submit" className="w-full" disabled={busy || !isSupabaseConfigured}>
          {busy ? 'Đang gửi…' : 'Gửi link'}
        </Button>
      </form>
      <Button variant="ghost" className="mt-2 w-full" onClick={onBack}>
        Quay lại đăng nhập
      </Button>
    </>
  );
}
