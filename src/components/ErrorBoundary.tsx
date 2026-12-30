import { Component, type ReactNode } from 'react';
import { Mascot } from './art/Mascot.tsx';
import { Button } from './ui.tsx';

interface Props {
  /** The page being shown; a crash on one page does not follow the learner to the next. */
  page: string;
  children: ReactNode;
}
interface State {
  page: string;
  failed: boolean;
}

/**
 * Shows a way out when a page crashes, instead of a blank screen. The usual cause
 * is a tab left open across a deploy: its page files are gone, and a reload
 * fetches the new ones.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { page: this.props.page, failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: Props, state: State) {
    return props.page === state.page ? null : { page: props.page, failed: false };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="flex flex-col items-center gap-2 px-6 py-12 text-center">
        <Mascot mood="oops" size={96} decorative />
        <h1 className="mt-2 text-lg font-semibold text-ink">Trang này chưa mở được</h1>
        <p className="max-w-md text-sm text-ink-soft">
          Có thể web vừa có bản mới. Tải lại trang để dùng bản mới nhất; bài đã nộp và tiến độ vẫn còn nguyên.
        </p>
        <Button className="mt-3" onClick={() => window.location.reload()}>
          Tải lại trang
        </Button>
      </div>
    );
  }
}
