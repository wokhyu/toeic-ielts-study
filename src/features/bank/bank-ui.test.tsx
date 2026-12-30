import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { OtQuestion, Response, Reveal } from './data.ts';
import { QuestionView } from './QuestionView.tsx';
import { optionForKey, useAnswerKeys } from './useAnswerKeys.ts';

const question: OtQuestion = {
  id: 1,
  ext_id: 'toeic-p5-001',
  type: 'mcq',
  stem_html: '<p>She ___ to work by bus.</p>',
  options: [
    { label: 'A', html: 'go' },
    { label: 'B', html: 'goes' },
    { label: 'C', html: 'going' },
  ],
  stimulus_id: null,
} as unknown as OtQuestion;

function Practice({ reveal = null }: { reveal?: Reveal | null }) {
  const [response, setResponse] = useState<Response>(null);
  return <QuestionView q={question} index={3} response={response} onChange={setResponse} reveal={reveal} />;
}

describe('QuestionView', () => {
  it('offers the options as one group of radio buttons', async () => {
    const user = userEvent.setup();
    render(<Practice />);
    expect(screen.getByRole('radiogroup', { name: 'She ___ to work by bus.' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /goes/ }));
    expect(screen.getByRole('radio', { name: /goes/ })).toBeChecked();
    expect(screen.getAllByRole('radio', { checked: true })).toHaveLength(1);
  });

  it('locks the options and marks the right one once the key is known', () => {
    render(
      <QuestionView
        q={question}
        response="A"
        onChange={() => {}}
        reveal={{ answer_key: 'B', solution_html: '<p>Ngôi thứ ba số ít.</p>', is_correct: false }}
      />,
    );
    expect(screen.getByRole('radio', { name: /goes\s*\(đáp án đúng\)/ })).toBeDisabled();
    expect(screen.getByRole('radio', { name: /go\s*\(bạn chọn\)/ })).toBeDisabled();
    expect(screen.getByText('Chưa đúng')).toBeInTheDocument();
    expect(screen.getByText('Ngôi thứ ba số ít.')).toBeInTheDocument();
  });
});

describe('answering with the keyboard', () => {
  it('finds an option by its place or its letter', () => {
    expect(optionForKey('2', ['A', 'B', 'C'])).toBe(1);
    expect(optionForKey('c', ['A', 'B', 'C'])).toBe(2);
    expect(optionForKey('5', ['A', 'B', 'C'])).toBe(-1);
    expect(optionForKey('x', ['A', 'B', 'C'])).toBe(-1);
  });

  it('picks and checks from anywhere on the page, but leaves typing alone', () => {
    const pick = vi.fn();
    const enter = vi.fn();
    function Page() {
      useAnswerKeys({ labels: ['A', 'B'], onPick: pick, onEnter: enter });
      return (
        <>
          <input aria-label="Đáp số" />
          <button type="button">Nghe</button>
        </>
      );
    }
    render(<Page />);
    fireEvent.keyDown(document.body, { key: '2' });
    expect(pick).toHaveBeenLastCalledWith('B');
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(enter).toHaveBeenCalledOnce();

    fireEvent.keyDown(screen.getByLabelText('Đáp số'), { key: '1' });
    expect(pick).toHaveBeenCalledOnce();
    fireEvent.keyDown(screen.getByLabelText('Đáp số'), { key: 'Enter' });
    expect(enter).toHaveBeenCalledTimes(2);
    // Enter on a button presses that button.
    fireEvent.keyDown(screen.getByRole('button', { name: 'Nghe' }), { key: 'Enter' });
    expect(enter).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(document.body, { key: 'a', ctrlKey: true });
    expect(pick).toHaveBeenCalledOnce();
  });
});
