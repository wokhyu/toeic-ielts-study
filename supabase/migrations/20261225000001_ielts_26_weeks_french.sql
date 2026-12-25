-- IELTS grows from 12 to 26 weeks, and a French course (zero to A1) is added.
--
-- In the new IELTS roadmap each topic lasts two weeks: old week k is now week
-- 2k-1 (learn) followed by week 2k (repeat). The mock Saturdays of old weeks 4,
-- 8 and 12 are now in weeks 8, 16 and 24. This migration moves what learners
-- already have to the matching place: ticks, answers, attempts, submissions and
-- reviews made for a task, mock scores, and the start date, so everyone goes on
-- from the topic they had reached. scripts/roadmap-specs.ts keeps the task order
-- of the "learn" weeks for this reason.
--
-- The task rows themselves become stubs (null week) until the content sync,
-- which runs after every migration, loads the new roadmap. Stubs left over from
-- the old one stay out of every count.

------------------------------------------------------------------ courses
insert into public.courses (id, title, description, kind, sort) values
  ('french', 'Tiếng Pháp A1',
   'Lộ trình 26 tuần từ số 0 đến DELF A1, khoảng 45 phút mỗi ngày, có flashcard đọc giọng Pháp.', 'roadmap', 3);
update public.courses set sort = 4 where id = 'on-tap-11';
update public.courses
   set description = 'Lộ trình 26 tuần luyện 4 kỹ năng, chấm chéo Writing và luyện Speaking theo cặp.'
 where id = 'ielts';
comment on table public.courses is
  'Courses offered on the site. kind: roadmap (TOEIC: 12 weeks; IELTS, French: 26 weeks) or question_bank (on-tap-11).';

------------------------------------------------------------------ week numbers up to 26, DELF scores
alter table public.roadmap_tasks
  drop constraint roadmap_tasks_week_check,
  add constraint roadmap_tasks_week_check check (week between 1 and 26);
alter table public.ot_mock_tests
  drop constraint ot_mock_tests_week_check,
  add constraint ot_mock_tests_week_check check (week between 1 and 26);
alter table public.mock_scores
  drop constraint mock_scores_week_check,
  add constraint mock_scores_week_check check (week between 1 and 26),
  drop constraint mock_scores_range,
  add constraint mock_scores_range check (
    case course_id
      when 'toeic' then total between 0 and 990
        and coalesce(listening, 0) between 0 and 495 and coalesce(reading, 0) between 0 and 495
      when 'ielts' then total between 0 and 9
        and coalesce(listening, 0) between 0 and 9 and coalesce(reading, 0) between 0 and 9
        and coalesce(writing, 0) between 0 and 9 and coalesce(speaking, 0) between 0 and 9
      -- DELF: four parts out of 25.
      when 'french' then total between 0 and 100
        and coalesce(listening, 0) between 0 and 25 and coalesce(reading, 0) between 0 and 25
        and coalesce(writing, 0) between 0 and 25 and coalesce(speaking, 0) between 0 and 25
      else total >= 0
    end
  );

------------------------------------------------------------------ move IELTS work to the new weeks
do $$
declare
  k int;
  v_old text;
  v_mock text;
begin
  -- From the last week down, so a week is always emptied before older work moves in.
  for k in reverse 12..2 loop
    v_old := 'ielts-w' || k || 'd';
    v_mock := case when k in (4, 8, 12) then v_old || '6t' end;

    create temporary table task_move on commit drop as
      select rt.id as old_id,
             'ielts-w' || case when starts_with(rt.id, v_mock) then 2 * k else 2 * k - 1 end
               || substr(rt.id, length(v_old)) as new_id
        from public.roadmap_tasks rt
       where rt.course_id = 'ielts' and starts_with(rt.id, v_old);

    insert into public.roadmap_tasks (id, course_id)
      select new_id, 'ielts' from task_move on conflict (id) do nothing;
    update public.task_progress x set task_id = m.new_id from task_move m where x.task_id = m.old_id;
    update public.ot_responses x set task_id = m.new_id from task_move m where x.task_id = m.old_id;
    update public.ot_attempts x
       set task_id = m.new_id,
           config = case when x.config ? 'task_id'
             then jsonb_set(x.config, '{task_id}', to_jsonb(m.new_id)) else x.config end
      from task_move m where x.task_id = m.old_id;
    update public.submissions x set task_id = m.new_id from task_move m where x.task_id = m.old_id;
    update public.peer_reviews x set task_id = m.new_id from task_move m where x.task_id = m.old_id;

    drop table task_move;
  end loop;
end;
$$;

update public.roadmap_tasks set week = null, practice = null where course_id = 'ielts';

-- Tests sat in week k belong to the end of its two new weeks.
update public.mock_scores set week = 2 * week where course_id = 'ielts';
update public.ot_mock_tests set week = 2 * week where course_id = 'ielts';

-- A learner in old week k continues in week 2k-1, on the same weekday.
update public.enrollments
   set start_date = start_date - 7 * least((public.vn_today() - start_date) / 7, 12)
 where course_id = 'ielts' and start_date <= public.vn_today();
