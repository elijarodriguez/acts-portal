-- Run after supabase/schema.sql.
-- Replace placeholder administrator values before production use.

insert into groups(name)
select 'Group ' || number
from generate_series(1, 15) as number
on conflict (name) do nothing;

insert into course_sessions(session_number, title)
values
  (1, 'Welcome and Orientation'),
  (2, 'Understanding the Mission'),
  (3, 'Faith and Service'),
  (4, 'Christian Leadership'),
  (5, 'Teamwork and Unity'),
  (6, 'Demo Session 6'),
  (7, 'Demo Session 7'),
  (8, 'Demo Session 8'),
  (9, 'Demo Session 9'),
  (10, 'Demo Session 10'),
  (11, 'Demo Session 11'),
  (12, 'Demo Session 12'),
  (13, 'Demo Session 13'),
  (14, 'Demo Session 14'),
  (15, 'Demo Session 15'),
  (16, 'Demo Session 16'),
  (17, 'Demo Session 17'),
  (18, 'Demo Session 18'),
  (19, 'Demo Session 19'),
  (20, 'Demo Session 20'),
  (21, 'Demo Session 21'),
  (22, 'Demo Session 22')
on conflict (session_number) do nothing;
