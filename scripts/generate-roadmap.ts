import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bookListSchema, type Program } from '../src/content/schema.ts';
import { weekRanges } from '../src/lib/week-ranges.ts';
import { FRENCH_WEEKS, frenchDays, frenchFocus, frenchPhaseOf } from './french-specs.ts';
import {
  IELTS_RESOURCE,
  TOEIC_RESOURCE,
  ieltsDays,
  ieltsFocus,
  ieltsPhaseOf,
  ieltsPlan,
  toeicDays,
  toeicPhaseOf,
  toeicWeeks,
  type DraftDay,
} from './roadmap-specs.ts';

const root = process.cwd();

interface WeekInfo {
  phase: string;
  /** Content week, when it differs from the roadmap week. */
  unit?: number;
  light?: boolean;
  focus: Record<string, string>;
}

function buildWeek(program: Program, week: number, info: WeekInfo, drafts: DraftDay[]) {
  return {
    program,
    week,
    ...(info.unit !== undefined && info.unit !== week ? { unit: info.unit } : {}),
    ...(info.light ? { light: true } : {}),
    phase: info.phase,
    focus: info.focus,
    days: drafts.map((d, i) => ({
      day: i + 1,
      mock_test: d.mock_test,
      tasks: d.tasks.map((t, j) => ({
        id: `${program}-w${week}d${i + 1}t${j + 1}`,
        skill: t.skill,
        track: t.track,
        title: t.title,
        minutes: t.minutes,
        group_activity: t.group_activity,
        ...(t.practice ? { practice: t.practice } : {}),
        ...(t.link ? { link: t.link } : {}),
      })),
    })),
  };
}
type BuiltWeek = ReturnType<typeof buildWeek>;

const weekNumbers = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

function write(program: Program, weeks: BuiltWeek[]) {
  const dir = join(root, 'content', 'roadmap', program);
  mkdirSync(dir, { recursive: true });
  for (const w of weeks) {
    const file = join(dir, `week-${String(w.week).padStart(2, '0')}.json`);
    writeFileSync(file, JSON.stringify(w, null, 2) + '\n');
  }
}

function minutesFor(week: BuiltWeek, track: 'A' | 'B' | 'C'): string {
  const per = week.days.map((d) =>
    d.tasks.filter((t) => t.track === 'all' || t.track === track).reduce((s, t) => s + t.minutes, 0),
  );
  const study = per.slice(0, 5);
  return `${Math.min(...study)}–${Math.max(...study)}`;
}

const DAY_NAMES = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

interface Overview {
  title: string;
  intro: string;
  resource: string;
  /** Daily minutes and what Saturday is for. */
  schedule: string;
  /** Focus keys shown as columns, with their headings. */
  columns: [string, string][];
  /** TOEIC and IELTS have tracks A/B/C; French has one path. */
  tracks: boolean;
}

function markdown(o: Overview, weeks: BuiltWeek[]): string {
  const lines: string[] = [];
  const testWeeks = weeks.filter((w) => w.days.some((d) => d.mock_test)).map((w) => w.week);
  lines.push(`# ${o.title}`, '');
  lines.push(
    '> File này được sinh tự động bởi `npm run generate:roadmap` từ `scripts/*-specs.ts`. Không sửa tay.',
    '',
  );
  lines.push(o.intro, '');
  lines.push(`**Tài liệu:** ${o.resource}`, '');
  lines.push(
    `**Thời lượng:** ${o.schedule} Chủ nhật nghỉ. Thi thử vào ${DAY_NAMES[5]} của tuần ${weekRanges(testWeeks)}.`,
    '',
  );
  if (weeks.some((w) => w.days.some((d) => d.tasks.some((t) => t.practice)))) {
    lines.push(
      'Nhiệm vụ ghi *làm trên web* có nút **Làm ngay** trên trang Hôm nay: bấm vào là mở đúng phần luyện tập trong ngân hàng câu hỏi, làm đủ số câu (hoặc nộp bài mini test) thì nhiệm vụ tự được tích. Ngày thi thử mở đề thi thử trên web của tuần đó nếu có.',
      '',
    );
  }
  lines.push(`## Tổng quan ${weeks.length} tuần`, '');
  lines.push(`| Tuần | Giai đoạn | ${o.columns.map((c) => c[1]).join(' | ')} | Thi thử |`);
  lines.push(`|---|---|${o.columns.map(() => '---').join('|')}|---|`);
  for (const w of weeks) {
    lines.push(
      `| ${w.week} | ${w.phase.replace(/^Giai đoạn \d: /, '')} | ${o.columns.map((c) => w.focus[c[0]] ?? '').join(' | ')} | ${testWeeks.includes(w.week) ? 'Có' : ''} |`,
    );
  }
  lines.push('');
  lines.push('## Chi tiết từng tuần', '');
  for (const w of weeks) {
    const minutes = o.tracks
      ? `nhánh A ${minutesFor(w, 'A')}, nhánh B ${minutesFor(w, 'B')}, nhánh C ${minutesFor(w, 'C')}`
      : minutesFor(w, 'A');
    lines.push(`### Tuần ${w.week}`, '');
    if (w.focus.milestone) lines.push(`**${w.focus.milestone}**`, '');
    lines.push(`Phút học mỗi ngày (Thứ 2–Thứ 6): ${minutes}.`, '');
    lines.push(
      o.tracks ? '| Ngày | Nhánh | Nhiệm vụ | Phút |' : '| Ngày | Nhiệm vụ | Phút |',
      o.tracks ? '|---|---|---|---|' : '|---|---|---|',
    );
    for (const d of w.days) {
      for (const t of d.tasks) {
        const group = t.group_activity ? ' (nhóm)' : '';
        const web = t.practice && t.practice.kind !== 'mock' ? ' · *làm trên web*' : '';
        const link = t.link ? ` · [${t.link.label}](${t.link.url})` : '';
        const track = o.tracks ? ` ${t.track === 'all' ? 'Tất cả' : t.track} |` : '';
        lines.push(`| ${DAY_NAMES[d.day - 1]} |${track} ${t.title}${group}${web}${link} | ${t.minutes} |`);
      }
    }
    lines.push('');
  }
  return lines.join('\n');
}

const toeic = toeicWeeks.map((s, i) =>
  buildWeek(
    'toeic',
    i + 1,
    {
      phase: toeicPhaseOf(i + 1),
      focus: { grammar: s.grammar, vocab: s.vocab, listening: s.listen, reading: s.read },
    },
    toeicDays(i + 1, s),
  ),
);

const ielts = ieltsPlan.map((plan, i) =>
  buildWeek(
    'ielts',
    i + 1,
    {
      phase: ieltsPhaseOf(i + 1),
      unit: plan.unit,
      light: plan.mode === 'light' || plan.mode === 'exam',
      focus: ieltsFocus(i + 1),
    },
    ieltsDays(i + 1),
  ),
);

const french = weekNumbers(FRENCH_WEEKS).map((week) =>
  buildWeek('french', week, { phase: frenchPhaseOf(week), focus: frenchFocus(week) }, frenchDays(week)),
);

write('toeic', toeic);
write('ielts', ielts);
write('french', french);

mkdirSync(join(root, 'docs'), { recursive: true });
const writeDoc = (program: Program, overview: Overview, weeks: BuiltWeek[]) =>
  writeFileSync(join(root, 'docs', `roadmap-${program}.md`), markdown(overview, weeks) + '\n');

const TESTED_SCHEDULE = `5 ngày học chính mỗi tuần, 120–180 phút/ngày. ${DAY_NAMES[5]} là buổi hoạt động nhóm, có thể bỏ qua nếu không có bài thi thử.`;

writeDoc(
  'toeic',
  {
    title: 'Lộ trình TOEIC Listening & Reading – 12 tuần',
    intro:
      'Ba nhánh dùng chung khung tuần: A (dưới 400, mục tiêu 550), B (400–600, mục tiêu 750), C (trên 600, mục tiêu 850+). Các nhánh chỉ khác nhau ở độ khó và khối lượng bài.',
    resource: TOEIC_RESOURCE,
    schedule: TESTED_SCHEDULE,
    columns: [
      ['listening', 'Listening'],
      ['reading', 'Reading'],
      ['grammar', 'Ngữ pháp'],
      ['vocab', 'Chủ đề từ vựng'],
    ],
    tracks: true,
  },
  toeic,
);
writeDoc(
  'ielts',
  {
    title: 'Lộ trình IELTS Academic – 26 tuần',
    intro:
      'Mỗi chủ đề học trong 2 tuần: tuần đầu học dạng bài, tuần sau luyện lại bằng đề mới. Ba nhánh dùng chung khung tuần: A (dưới 4.5, mục tiêu 5.5), B (4.5–5.5, mục tiêu 6.5), C (6.0+, mục tiêu 7.0+). Mỗi tuần có 1 buổi chấm chéo Writing và 1 buổi luyện Speaking theo cặp, vì nhóm tự học không có giáo viên chấm.',
    resource: IELTS_RESOURCE,
    schedule: `${TESTED_SCHEDULE} Tuần 6 là tuần nhẹ, tuần 26 là tuần thi.`,
    columns: [
      ['listening', 'Listening'],
      ['reading', 'Reading'],
      ['writing', 'Writing'],
      ['writing_load', 'Lượng Writing'],
      ['speaking', 'Speaking'],
      ['vocab', 'Từ vựng'],
    ],
    tracks: true,
  },
  ielts,
);

const books = bookListSchema.parse(
  JSON.parse(readFileSync(join(root, 'content', 'books', 'french.json'), 'utf8')),
);
writeDoc(
  'french',
  {
    title: 'Lộ trình tiếng Pháp A1 – 26 tuần',
    intro:
      'Dành cho người bắt đầu từ số 0, mục tiêu DELF A1. Một nhánh duy nhất, không có bài test đầu vào. Danh sách sách tham khảo từ <https://vfegroup.vn/sach-hoc-tieng-phap-cho-nguoi-moi-bat-dau/>.',
    resource: ['', ...books.map((b) => `- **${b.title}** (${b.publisher}). ${b.role}. ${b.use}`)].join('\n'),
    schedule: `5 ngày học chính mỗi tuần, 45 phút/ngày. ${DAY_NAMES[5]} là buổi nói và ôn tập, khoảng 45 phút.`,
    columns: [
      ['book', 'Cosmopolite 1'],
      ['grammar', 'Ngữ pháp'],
      ['vocab', 'Từ vựng'],
      ['goal', 'Nói và viết được'],
      ['sound', 'Phát âm'],
    ],
    tracks: false,
  },
  french,
);

console.log(`Generated ${toeic.length} TOEIC, ${ielts.length} IELTS and ${french.length} French weeks.`);
