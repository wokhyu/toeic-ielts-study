import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFeedback } from '../../components/feedback-context.ts';
import { Button, Card, ErrorBox, PasswordField } from '../../components/ui.tsx';
import { useAuth } from '../../lib/auth-context.ts';
import { authErrorMessage } from '../../lib/auth-errors.ts';
import { db } from '../../lib/supabase.ts';
import { AuthHeader } from './AuthHeader.tsx';

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const { toast } = useFeedback();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await db().auth.updateUser({ password });
    setBusy(false);
    if (err) {
      setError(authErrorMessage(err));
      return;
    }
    toast('Đã đổi mật khẩu');
    navigate('/khoa-hoc', { replace: true });
  };

  return (
    <Card className="mx-auto max-w-sm">
      <AuthHeader mood="thinking" title="Đặt mật khẩu mới" subtitle={session?.user.email} />
      <form className="space-y-3" onSubmit={(e) => void submit(e)}>
        {/* Lets password managers store the new password under the right account. */}
        <input
          type="text"
          name="email"
          autoComplete="username"
          value={session?.user.email ?? ''}
          readOnly
          hidden
        />
        <PasswordField
          label="Mật khẩu mới"
          hint="Ít nhất 8 ký tự."
          name="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && <ErrorBox message={error} />}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? 'Đang lưu…' : 'Lưu mật khẩu'}
        </Button>
      </form>
    </Card>
  );
}
