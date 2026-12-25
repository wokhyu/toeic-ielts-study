/**
 * Source of truth for the 26-week French roadmap (zero to A1, about 45 minutes a day).
 * Expanded by `npm run generate:roadmap`, like roadmap-specs.ts.
 *
 * The coursebook sets the pace: Cosmopolite 1 has one opening dossier and eight
 * dossiers of six lessons, so a dossier takes three weeks and week 26 is left for
 * revision. Books are named by dossier, lesson or topic, never by page, because
 * page numbers differ between editions.
 */

import { all, type DraftDay, type DraftTask } from './roadmap-specs.ts';

export const FRENCH_WEEKS = 26;

export interface FrenchWeekSpec {
  /** Theme of the week's 15 flashcards; must match content/vocab/french.json. */
  vocab: string;
  grammar: string;
  /** What the learner can say or write by the end of the week. */
  goal: string;
  /** Sound to work on. */
  sound: string;
}

export const frenchWeeks: FrenchWeekSpec[] = [
  {
    vocab: 'Chào hỏi và lớp học',
    grammar: 'Đại từ nhân xưng và động từ être',
    goal: 'chào hỏi, nói tên mình, đánh vần tên',
    sound: 'bảng chữ cái và các dấu é, è, ê, ç',
  },
  {
    vocab: 'Quốc tịch và ngôn ngữ',
    grammar: 'Động từ đuôi -er; giống đực và giống cái của tính từ quốc tịch',
    goal: 'nói quốc tịch, nơi ở và ngôn ngữ bạn biết',
    sound: 'phụ âm cuối câm (français và française)',
  },
  {
    vocab: 'Số và thông tin cá nhân',
    grammar: 'Động từ avoir; số từ 0 đến 69',
    goal: 'nói tuổi, số điện thoại, địa chỉ',
    sound: 'nối âm (liaison): deux amis, trois ans',
  },
  {
    vocab: 'Nghề nghiệp',
    grammar: 'Mạo từ un, une, des và le, la, les',
    goal: 'giới thiệu nghề nghiệp của mình và của một người khác',
    sound: 'phân biệt un và une',
  },
  {
    vocab: 'Gia đình',
    grammar: 'Tính từ sở hữu: mon, ma, mes, son, sa, ses',
    goal: 'giới thiệu gia đình qua một tấm ảnh',
    sound: 'âm /ʁ/: père, frère, mari',
  },
  {
    vocab: 'Thành phố và địa điểm',
    grammar: 'Il y a; mạo từ rút gọn au, aux, du, des',
    goal: 'mô tả khu phố bạn đang sống',
    sound: 'phân biệt /y/ và /u/: rue và roue',
  },
  {
    vocab: 'Đi lại và chỉ đường',
    grammar: 'Động từ aller và prendre; câu mệnh lệnh',
    goal: 'hỏi đường và chỉ đường',
    sound: 'phân biệt /ø/ và /œ/: deux và heure',
  },
  {
    vocab: 'Sở thích',
    grammar: 'Aimer + động từ nguyên mẫu; phủ định ne … pas',
    goal: 'nói điều bạn thích và không thích',
    sound: 'nguyên âm mũi /ɑ̃/: danser, chanter',
  },
  {
    vocab: 'Giờ giấc và thói quen',
    grammar: 'Động từ phản thân: se lever, se coucher; cách nói giờ',
    goal: 'kể một ngày bình thường của bạn',
    sound: 'âm e câm: je me lève',
  },
  {
    vocab: 'Ngày tháng và thời tiết',
    grammar: 'Cách nói ngày tháng; il fait + thời tiết',
    goal: 'nói ngày sinh và mô tả thời tiết hôm nay',
    sound: 'nguyên âm mũi /ɛ̃/ và /œ̃/: printemps, lundi',
  },
  {
    vocab: 'Món ăn',
    grammar: 'Mạo từ chỉ phần: du, de la, de l’, pas de',
    goal: 'kể bạn ăn gì trong ngày',
    sound: 'phân biệt un œuf và des œufs',
  },
  {
    vocab: 'Đồ uống và nhà hàng',
    grammar: 'Je voudrais; từ chỉ số lượng: beaucoup de, un verre de',
    goal: 'gọi món và xin hóa đơn ở nhà hàng',
    sound: 'ngữ điệu câu hỏi: lên giọng cuối câu',
  },
  {
    vocab: 'Mua sắm và giá tiền',
    grammar: 'Combien; ce, cet, cette, ces; số từ 70 đến 1000',
    goal: 'hỏi giá và mua một món đồ',
    sound: 'số đi với euros: deux euros, dix euros',
  },
  {
    vocab: 'Quần áo và màu sắc',
    grammar: 'Hợp giống, hợp số và vị trí của tính từ',
    goal: 'tả quần áo bạn đang mặc',
    sound: 'tính từ đổi âm: vert và verte, blanc và blanche',
  },
  {
    vocab: 'Miêu tả người',
    grammar: 'C’est và il est / elle est',
    goal: 'tả ngoại hình và tính cách một người bạn',
    sound: 'phân biệt beau và belle, vieux và vieille',
  },
  {
    vocab: 'Nhà ở',
    grammar: 'Động từ đuôi -ir và -re thường gặp; so sánh plus … que, moins … que',
    goal: 'tả căn nhà của bạn và hỏi thông tin thuê nhà',
    sound: 'nối âm sau les và des: les étages, des appartements',
  },
  {
    vocab: 'Đồ đạc và việc nhà',
    grammar: 'Giới từ vị trí: sur, sous, devant, derrière; động từ devoir',
    goal: 'nói đồ vật nằm ở đâu và việc bạn phải làm',
    sound: 'phân biệt sur và sous',
  },
  {
    vocab: 'Sức khỏe và cơ thể',
    grammar: 'Avoir mal à; il faut + động từ nguyên mẫu',
    goal: 'nói bạn đau ở đâu và đặt lịch khám',
    sound: 'phân biệt /ɑ̃/ và /ɔ̃/: dent và dont',
  },
  {
    vocab: 'Động từ thường dùng',
    grammar: 'Tương lai gần: aller + động từ nguyên mẫu; vouloir, pouvoir, savoir',
    goal: 'nói kế hoạch cuối tuần và rủ bạn đi chơi',
    sound: 'je veux, je peux, je sais trong câu nói nhanh',
  },
  {
    vocab: 'Học tập',
    grammar: 'Ba cách đặt câu hỏi; quel, est-ce que, pourquoi',
    goal: 'phỏng vấn một người về việc học của họ',
    sound: 'nhịp câu dài: nghỉ sau từng cụm từ',
  },
  {
    vocab: 'Công việc văn phòng',
    grammar: 'Đại từ bổ ngữ trực tiếp: le, la, les',
    goal: 'viết một email ngắn cho đồng nghiệp',
    sound: 'phân biệt le, la, les khi nói nhanh',
  },
  {
    vocab: 'Du lịch',
    grammar: 'Quá khứ kép (passé composé) với avoir',
    goal: 'kể một chuyến đi bạn đã đi',
    sound: 'phân biệt je visite và j’ai visité',
  },
  {
    vocab: 'Kỳ nghỉ và thiên nhiên',
    grammar: 'Quá khứ kép với être; hợp giống và số của phân từ',
    goal: 'viết bưu thiếp kể về kỳ nghỉ',
    sound: 'nối âm với être: je suis allé',
  },
  {
    vocab: 'Liên lạc và công nghệ',
    grammar: 'Quá khứ gần (venir de); ôn quá khứ kép',
    goal: 'để lại lời nhắn và trả lời tin nhắn',
    sound: 'nghe và chép số điện thoại, địa chỉ email',
  },
  {
    vocab: 'Cảm xúc và lễ hội',
    grammar: 'C’était, il y avait; ôn các thì đã học',
    goal: 'viết lời mời sinh nhật và trả lời lời mời',
    sound: 'ngữ điệu câu cảm thán',
  },
  {
    vocab: 'Ôn toàn bộ',
    grammar: 'Ôn chủ điểm còn sai nhiều nhất',
    goal: 'nói 2 phút về bản thân, gia đình và sở thích',
    sound: 'đọc to một đoạn hội thoại đã học',
  },
];

export function frenchPhaseOf(week: number): string {
  if (week <= 7) return 'Giai đoạn 1: Âm và câu cơ bản';
  if (week <= 16) return 'Giai đoạn 2: Giao tiếp hằng ngày';
  return 'Giai đoạn 3: Hoàn thiện A1';
}

/** The week's part of Cosmopolite 1: dossier k covers weeks 3k−1 to 3k+1. */
export function frenchLessons(week: number): { dossier: number; lessons: [number, number] } | null {
  if (week === 1 || week === FRENCH_WEEKS) return null;
  const n = week - 2;
  const first = (n % 3) * 2 + 1;
  return { dossier: Math.floor(n / 3) + 1, lessons: [first, first + 1] };
}

export function frenchFocus(week: number): Record<string, string> {
  const s = frenchWeeks[week - 1];
  const part = frenchLessons(week);
  const book = part
    ? `Dossier ${part.dossier}, Leçon ${part.lessons[0]} và ${part.lessons[1]}`
    : week === 1
      ? 'Dossier mở đầu (Découverte)'
      : 'Ôn lại 8 dossier';
  return {
    book,
    grammar: s.grammar,
    vocab: s.vocab,
    goal: s.goal[0].toUpperCase() + s.goal.slice(1),
    sound: s.sound[0].toUpperCase() + s.sound.slice(1),
    ...(week === 13 ? { milestone: 'MỐC 1: đề mẫu DELF A1, phần Nghe và Đọc.' } : {}),
    ...(week === FRENCH_WEEKS
      ? { milestone: 'MỐC 2: thi thử DELF A1 đủ 4 kỹ năng. Cần từ 50/100, mỗi phần từ 5/25.' }
      : {}),
  };
}

const TV5 = {
  label: 'Première classe (TV5MONDE)',
  url: 'https://apprendre.tv5monde.com/fr/exercices/premiere-classe',
};
const DELF = {
  label: 'Đề mẫu DELF A1 (France Éducation international)',
  url: 'https://www.france-education-international.fr/diplome/delf-tout-public/niveau-a1/exemples-sujets',
};

const withLink = (task: DraftTask, link: DraftTask['link']): DraftTask => ({ ...task, link });

export function frenchDays(week: number): DraftDay[] {
  const s = frenchWeeks[week - 1];
  const part = frenchLessons(week);
  const last = week === FRENCH_WEEKS;

  // Two halves of the week's coursebook work: Mon–Tue and Wed–Thu.
  const [first, second] = part
    ? part.lessons.map((n) => `Cosmopolite 1, Dossier ${part.dossier}, Leçon ${n}`)
    : last
      ? ['Cosmopolite 1, ôn Dossier 1 đến 4', 'Cosmopolite 1, ôn Dossier 5 đến 8']
      : ['Cosmopolite 1, dossier mở đầu, nửa đầu', 'Cosmopolite 1, dossier mở đầu, nửa sau'];
  // The third week of a dossier ends with its DELF page.
  const dossierEnd = part !== null && part.lessons[1] === 6;

  const cards = () => all('vocab', 'Ôn thẻ đến hạn trên Flashcard, đọc to từng từ', 10);
  const days: DraftTask[][] = [
    [
      last
        ? all('vocab', 'Ôn toàn bộ thẻ đến hạn trên Flashcard, đọc to từng từ', 15)
        : all('vocab', `Học 15 từ mới chủ đề "${s.vocab}" trên Flashcard, đọc to theo giọng Pháp`, 15),
      all(
        'reading',
        `${first}: ${last ? 'đọc lại phần tóm tắt' : 'nghe hội thoại, đọc bài và gạch chân từ mới'}`,
        30,
      ),
    ],
    [cards(), all('grammar', `${first}: làm hết bài tập, tự chấm bằng đáp án và ghi lỗi vào sổ`, 35)],
    [
      cards(),
      all(
        'listening',
        `${second}: ${last ? 'nghe lại các hội thoại' : 'nghe hội thoại 2 lần không nhìn chữ, rồi đọc lời thoại'}`,
        35,
      ),
    ],
    [
      cards(),
      all('grammar', `${second}: làm hết bài tập, tự chấm bằng đáp án và ghi lỗi vào sổ`, 25),
      all('speaking', `Phát âm: ${s.sound}. Nói theo audio 5 lần, ghi âm lần cuối`, 10),
    ],
    [
      cards(),
      all(
        'grammar',
        last
          ? 'Grammaire essentielle: làm lại bài của 2 chủ điểm sai nhiều nhất'
          : `Grammaire essentielle: mở mục về "${s.grammar}", đọc lý thuyết và làm bài`,
        35,
      ),
    ],
  ];

  const produce = all('speaking', `Tự nói rồi viết 5 đến 8 câu: ${s.goal}. Ghi âm và nghe lại`, 20);
  let saturday: DraftTask[];
  if (last) {
    saturday = [
      withLink(
        all(
          'mock',
          'MỐC 2: thi thử DELF A1, đề mẫu 2: Nghe, Đọc, Viết, Nói (bấm giờ theo đề). Nhập điểm vào trang Điểm thi thử',
          90,
        ),
        DELF,
      ),
    ];
  } else if (week === 13) {
    saturday = [
      produce,
      withLink(
        all('mock', 'MỐC 1: đề mẫu DELF A1 số 1, chỉ làm phần Nghe và Đọc, rồi chấm bằng đáp án', 55),
        DELF,
      ),
    ];
  } else {
    saturday = [
      produce,
      dossierEnd
        ? all(
            'mock',
            `Cosmopolite 1, Dossier ${part.dossier}: làm trang luyện DELF cuối dossier, tự chấm`,
            25,
          )
        : withLink(all('listening', 'Xem 1 bài video ngắn và làm bài tập kèm theo', 25), TV5),
    ];
  }

  return [
    ...days.map((tasks) => ({ mock_test: false, tasks })),
    { mock_test: week === 13 || last, tasks: saturday },
  ];
}
