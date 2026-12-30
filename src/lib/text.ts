/** Text without case or Vietnamese marks, so typing "khanh" also finds "Khánh". */
export const searchKey = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();

/** Course title for a place where it may wrap: the dots of "Toán · Lý · Hóa" stay at the end of a line. */
export const wrapTitle = (title: string): string => title.replaceAll(' · ', '\u00a0· ');

/** Joins the dashes of a blank ("-------") so a line never ends in the middle of it. HTML tags stay as they are. */
export const keepBlanks = (text: string): string =>
  text.replace(/-{4,}(?![^<>]*>)/g, (dashes) => dashes.split('').join('\u2060'));
