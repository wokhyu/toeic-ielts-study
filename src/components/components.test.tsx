import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { Choice } from './Choice.tsx';
import { Dialog } from './Dialog.tsx';
import { useFeedback } from './feedback-context.ts';
import { FeedbackProvider } from './FeedbackProvider.tsx';
import { IconBook, IconCalendar, IconCards, IconChart, IconPencil, IconTrophy } from './icons.tsx';
import { SectionBar, type NavItem } from './SectionNav.tsx';
import { Segmented } from './Segmented.tsx';
import { ErrorBox, PasswordField } from './ui.tsx';

describe('Dialog', () => {
  function Opener({ onClose = () => {} }: { onClose?(): void }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Mở
        </button>
        <Dialog
          open={open}
          onClose={() => {
            setOpen(false);
            onClose();
          }}
          title="Nhập điểm"
        >
          <input aria-label="Điểm nghe" />
        </Dialog>
      </>
    );
  }

  it('has a name, and its content is only there while it is open', async () => {
    const user = userEvent.setup();
    const closed = vi.fn();
    render(<Opener onClose={closed} />);
    expect(screen.queryByLabelText('Điểm nghe')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Mở' }));
    expect(screen.getByRole('dialog', { name: 'Nhập điểm' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Đóng' }));
    expect(closed).toHaveBeenCalledOnce();
    expect(screen.queryByLabelText('Điểm nghe')).toBeNull();
  });
});

describe('FeedbackProvider', () => {
  function Page({ onAnswer }: { onAnswer(ok: boolean): void }) {
    const { confirm, toast } = useFeedback();
    return (
      <>
        <button
          type="button"
          onClick={() =>
            void confirm({ title: 'Nộp bài?', confirmLabel: 'Nộp bài', cancelLabel: 'Làm tiếp' }).then(
              onAnswer,
            )
          }
        >
          Nộp
        </button>
        <button
          type="button"
          onClick={() =>
            toast('Đã xóa điểm', { action: { label: 'Hoàn tác', onClick: () => onAnswer(true) } })
          }
        >
          Xóa
        </button>
      </>
    );
  }

  it('asks first and passes the answer on', async () => {
    const user = userEvent.setup();
    const answer = vi.fn();
    render(
      <FeedbackProvider>
        <Page onAnswer={answer} />
      </FeedbackProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Nộp' }));
    await user.click(screen.getByRole('button', { name: 'Làm tiếp' }));
    await waitFor(() => expect(answer).toHaveBeenLastCalledWith(false));
    await user.click(screen.getByRole('button', { name: 'Nộp' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Nộp bài' }));
    await waitFor(() => expect(answer).toHaveBeenLastCalledWith(true));
  });

  it('shows a message with an undo button, then takes it away', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const undo = vi.fn();
      render(
        <FeedbackProvider>
          <Page onAnswer={undo} />
        </FeedbackProvider>,
      );
      await user.click(screen.getByRole('button', { name: 'Xóa' }));
      expect(screen.getByText('Đã xóa điểm')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Hoàn tác' }));
      expect(undo).toHaveBeenCalledOnce();
      expect(screen.queryByText('Đã xóa điểm')).toBeNull();

      await user.click(screen.getByRole('button', { name: 'Xóa' }));
      await user.unhover(screen.getByText('Đã xóa điểm'));
      act(() => {
        vi.advanceTimersByTime(8000);
      });
      expect(screen.queryByText('Đã xóa điểm')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('SectionBar', () => {
  const items: NavItem[] = [
    { to: '/c/toeic/hom-nay', label: 'Hôm nay', icon: IconCalendar },
    { to: '/c/toeic/lo-trinh', label: 'Lộ trình', icon: IconBook },
    { to: '/c/toeic/luyen', label: 'Luyện đề', icon: IconPencil },
    { to: '/c/toeic/flashcard', label: 'Flashcard', icon: IconCards },
    { to: '/c/toeic/tien-bo', label: 'Tiến bộ', icon: IconChart },
    { to: '/c/toeic/xep-hang', label: 'Xếp hạng', icon: IconTrophy },
  ];
  const at = (path: string, list = items) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <SectionBar label="Các trang TOEIC" items={list} />
      </MemoryRouter>,
    );

  it('never shows more than five places and keeps the rest behind "Thêm"', async () => {
    const user = userEvent.setup();
    at('/c/toeic/luyen/the/passive');
    const bar = screen.getByRole('navigation', { name: 'Các trang TOEIC' });
    expect(within(bar).getAllByRole('link')).toHaveLength(4);
    expect(within(bar).getByRole('link', { name: 'Luyện đề' })).toHaveAttribute('aria-current', 'page');
    await user.click(within(bar).getByRole('button', { name: 'Thêm' }));
    const more = screen.getByRole('dialog', { name: 'Thêm' });
    expect(
      within(more)
        .getAllByRole('link')
        .map((l) => l.textContent?.trim()),
    ).toEqual(['Tiến bộ', 'Xếp hạng']);
    await user.click(within(more).getByRole('link', { name: 'Xếp hạng' }));
    // The page it led to now has its name in the bar.
    expect(within(bar).getByRole('button', { name: 'Xếp hạng' })).toBeInTheDocument();
  });

  it('shows five places without a "Thêm" button', () => {
    at('/c/toeic/hom-nay', items.slice(0, 5));
    expect(screen.getAllByRole('link')).toHaveLength(5);
    expect(screen.queryByRole('button', { name: 'Thêm' })).toBeNull();
  });
});

describe('small controls', () => {
  it('Segmented marks the chosen option and reports another one', async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    render(
      <Segmented
        label="Khoảng thời gian"
        value="7"
        onChange={(v) => change(v)}
        options={[
          { value: '7', label: '7 ngày' },
          { value: '30', label: '30 ngày' },
        ]}
      />,
    );
    expect(screen.getByRole('button', { name: '7 ngày' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: '30 ngày' }));
    expect(change).toHaveBeenCalledWith('30');
  });

  it('Choice is a radio button that says when it is right or wrong', async () => {
    const user = userEvent.setup();
    const pick = vi.fn();
    const { rerender } = render(
      <Choice name="q1" label="A" picked={false} onPick={pick}>
        went
      </Choice>,
    );
    await user.click(screen.getByRole('radio', { name: /went/ }));
    expect(pick).toHaveBeenCalledOnce();
    rerender(
      <Choice name="q1" label="A" picked onPick={pick} disabled tone="wrong">
        went
      </Choice>,
    );
    expect(screen.getByRole('radio', { name: /went\s*\(bạn chọn\)/ })).toBeDisabled();
  });

  it('PasswordField can show what was typed', async () => {
    const user = userEvent.setup();
    render(<PasswordField label="Mật khẩu" hint="Ít nhất 6 ký tự" />);
    const field = screen.getByLabelText('Mật khẩu');
    expect(field).toHaveAttribute('type', 'password');
    expect(field).toHaveAccessibleDescription('Ít nhất 6 ký tự');
    await user.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }));
    expect(field).toHaveAttribute('type', 'text');
  });

  it('ErrorBox offers a retry only when there is something to retry', async () => {
    const user = userEvent.setup();
    const retry = vi.fn();
    const { rerender } = render(<ErrorBox message="Mất mạng" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Mất mạng');
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<ErrorBox message="Mất mạng" onRetry={retry} />);
    await user.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
