import { describe, expect, it } from 'vitest';
import { documentTitle, isFocusPath, pageName, sectionKey } from './routes.ts';

describe('page names', () => {
  it('names the pages of a course, its question bank and the admin area', () => {
    expect(pageName('/c/toeic/lo-trinh')).toBe('Lộ trình');
    expect(pageName('/xem-truoc/ielts/viet-noi')).toBe('Viết & Nói');
    expect(pageName('/c/toeic/luyen')).toBe('Luyện đề');
    expect(pageName('/c/toeic/luyen/on-lai')).toBe('Ôn lại');
    expect(pageName('/c/on-tap-11')).toBe('Luyện tập');
    expect(pageName('/c/on-tap-11/tien-bo')).toBe('Tiến bộ');
    expect(pageName('/admin/cau-hoi')).toBe('Chất lượng câu hỏi');
    expect(pageName('/khong-co')).toBeUndefined();
  });

  it('puts the page and the course in the browser tab', () => {
    expect(documentTitle('/c/french/hom-nay')).toBe('Hôm nay Tiếng Pháp A1 | Học nhóm');
    expect(documentTitle('/dang-nhap')).toBe('Đăng nhập | Học nhóm');
    expect(documentTitle('/')).toBe('Học nhóm');
  });
});

describe('isFocusPath', () => {
  it('gives the whole screen to pages with one thing to work on', () => {
    for (const path of [
      '/c/toeic/luyen/the/passive',
      '/c/toeic/luyen/nv/toeic-w1d1t1',
      '/c/on-tap-11/chu-de/5',
      '/c/on-tap-11/thi-thu/12',
      '/c/ielts/viet/w01-a',
      '/c/ielts/noi/s01',
      '/c/ielts/bai/7',
    ])
      expect(isFocusPath(path), path).toBe(true);
  });

  it('keeps the navigation everywhere else', () => {
    for (const path of [
      '/c/toeic/luyen',
      '/c/toeic/luyen/thi-thu',
      '/c/toeic/luyen/ket-qua/12',
      '/c/on-tap-11/on-lai',
      '/c/ielts/viet-noi',
      '/admin/nguoi-dung/abc',
    ])
      expect(isFocusPath(path), path).toBe(false);
  });
});

describe('sectionKey', () => {
  it('stays the same inside a course and changes between sections', () => {
    expect(sectionKey('/c/toeic/hom-nay')).toBe(sectionKey('/c/toeic/luyen/the/passive'));
    expect(sectionKey('/c/toeic/hom-nay')).not.toBe(sectionKey('/c/ielts/hom-nay'));
    expect(sectionKey('/admin/hoc-vien')).toBe(sectionKey('/admin'));
    expect(sectionKey('/')).toBe('');
  });
});
