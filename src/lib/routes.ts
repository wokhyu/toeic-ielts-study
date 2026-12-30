/** What a path is about: names for the browser tab and page headings, and pages that need quiet. */

const COURSE_NAME: Record<string, string> = {
  toeic: 'TOEIC',
  ielts: 'IELTS',
  french: 'Tiếng Pháp A1',
  'on-tap-11': 'Ôn tập 11',
};

/** Pages of a course by the first part of the path below it. */
const ROADMAP_PAGE: Record<string, string> = {
  'hom-nay': 'Hôm nay',
  'lo-trinh': 'Lộ trình',
  'bai-test': 'Bài test đầu vào',
  flashcard: 'Flashcard',
  'diem-thi-thu': 'Điểm thi thử',
  'xep-hang': 'Xếp hạng',
  'tien-bo': 'Tiến bộ',
  luyen: 'Luyện đề',
  'viet-noi': 'Viết & Nói',
  viet: 'Viết bài',
  noi: 'Ghi âm bài nói',
  bai: 'Bài đã nộp',
};

/** Pages of a question bank, below "luyen" or directly below on-tap-11. */
const BANK_PAGE: Record<string, string> = {
  'chu-de': 'Luyện tập',
  the: 'Luyện tập',
  nv: 'Làm việc trong ngày',
  'thi-thu': 'Thi thử',
  'ket-qua': 'Kết quả',
  'on-lai': 'Ôn lại',
  'tien-bo': 'Tiến bộ',
};

const SITE_PAGE: Record<string, string> = {
  'khoa-hoc': 'Khóa học',
  'dang-nhap': 'Đăng nhập',
  'dang-ky': 'Đăng ký',
  'doi-mat-khau': 'Đổi mật khẩu',
};

const ADMIN_PAGE: Record<string, string> = {
  'hoc-vien': 'Học viên',
  'cau-hoi': 'Chất lượng câu hỏi',
  'tai-khoan': 'Tài khoản',
  'duyet-dap-an': 'Đáp án Ôn tập 11',
  'nguoi-dung': 'Học viên',
};

/** The page's own name, e.g. "Lộ trình"; undefined for a path the site does not have. */
export function pageName(pathname: string): string | undefined {
  const [root, second, third, fourth] = pathname.split('/').filter(Boolean);
  if (root === 'admin') return second ? ADMIN_PAGE[second] : 'Quản trị';
  if (root !== 'c' && root !== 'xem-truoc') return root ? SITE_PAGE[root] : undefined;
  if (second === 'on-tap-11') return third ? BANK_PAGE[third] : 'Luyện tập';
  if (third === 'luyen' && fourth) return BANK_PAGE[fourth];
  return third ? ROADMAP_PAGE[third] : undefined;
}

/** Text of the browser tab, e.g. "Lộ trình TOEIC | Học nhóm". */
export function documentTitle(pathname: string): string {
  const [root, second] = pathname.split('/').filter(Boolean);
  const course = root === 'c' || root === 'xem-truoc' ? COURSE_NAME[second ?? ''] : undefined;
  const page = [pageName(pathname), course].filter(Boolean).join(' ');
  return page ? `${page} | Học nhóm` : 'Học nhóm';
}

/**
 * Pages where the learner works through one thing: answering questions, an exam
 * in progress, writing, recording or reading a classmate's work. There the course
 * header and the bottom bar step aside, so the work gets the whole screen and one
 * tap cannot leave it.
 */
export function isFocusPath(pathname: string): boolean {
  return (
    /^\/c\/(?:[a-z]+\/luyen|on-tap-11)\/(?:chu-de|the|nv|thi-thu)\/[^/]+$/.test(pathname) ||
    /^\/c\/ielts\/(?:viet|noi|bai)\/[^/]+$/.test(pathname)
  );
}

/** One course, the admin area or a single page: moving between these starts from a clean slate. */
export function sectionKey(pathname: string): string {
  const [root = '', second = ''] = pathname.split('/').filter(Boolean);
  return root === 'c' || root === 'xem-truoc' ? `${root}/${second}` : root;
}
