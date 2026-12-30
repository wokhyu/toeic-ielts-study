import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../lib/auth-context.ts';
import { AuthProvider } from './AuthProvider.tsx';

const fake = vi.hoisted(() => {
  const session = { user: { id: 'u1' } };
  const rows: Record<string, unknown> = {
    profiles: { id: 'u1', display_name: 'Minh Anh', role: 'learner', created_at: '' },
    courses: [{ id: 'toeic', title: 'TOEIC', description: '', kind: 'roadmap', sort: 1 }],
    enrollments: [{ user_id: 'u1', course_id: 'toeic', status: 'approved' }],
  };
  const state = {
    offline: false,
    session,
    onChange: (_event: string, _session: unknown): void => {},
  };
  const answer = (table: string) =>
    Promise.resolve(
      state.offline
        ? { data: null, error: { message: 'TypeError: Failed to fetch' } }
        : { data: rows[table], error: null },
    );
  const query = (table: string) => ({
    select: () => ({
      eq: () => Object.assign(answer(table), { maybeSingle: () => answer(table) }),
      order: () => answer(table),
    }),
  });
  const client = {
    from: query,
    auth: {
      getSession: () => Promise.resolve({ data: { session } }),
      onAuthStateChange: (fn: typeof state.onChange) => {
        state.onChange = fn;
        return { data: { subscription: { unsubscribe() {} } } };
      },
    },
  };
  return { state, client };
});

vi.mock('../lib/supabase.ts', async (original) => ({
  ...(await original<typeof import('../lib/supabase.ts')>()),
  supabase: fake.client,
}));

function Status() {
  const { loading, error, enrollmentFor, profile } = useAuth();
  if (loading) return <p>đang tải</p>;
  return (
    <p>
      {profile?.display_name ?? 'chưa có hồ sơ'}: {enrollmentFor('toeic')?.status ?? 'chưa vào khóa'}
      {error && ` (${error})`}
    </p>
  );
}

beforeEach(() => {
  fake.state.offline = false;
});

describe('AuthProvider', () => {
  it('keeps the learner in the course when a reload fails', async () => {
    render(
      <AuthProvider>
        <Status />
      </AuthProvider>,
    );
    expect(await screen.findByText('Minh Anh: approved')).toBeInTheDocument();

    // Supabase reports the session again when the tab gets focus; this time there is no network.
    fake.state.offline = true;
    act(() => fake.state.onChange('SIGNED_IN', fake.state.session));
    await waitFor(() => expect(screen.getByText(/Không kết nối được máy chủ/)).toBeInTheDocument());
    expect(screen.getByText(/Minh Anh: approved/)).toBeInTheDocument();

    fake.state.offline = false;
    act(() => fake.state.onChange('SIGNED_IN', fake.state.session));
    expect(await screen.findByText('Minh Anh: approved')).toBeInTheDocument();
  });

  it('reports a first load that fails, so the page can offer a retry', async () => {
    fake.state.offline = true;
    render(
      <AuthProvider>
        <Status />
      </AuthProvider>,
    );
    expect(await screen.findByText(/chưa có hồ sơ.*Không kết nối được máy chủ/)).toBeInTheDocument();
  });
});
