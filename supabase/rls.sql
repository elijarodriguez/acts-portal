-- Run after schema.sql in the Supabase SQL editor. Do not run automatically.
do $$
declare t text;
begin
  foreach t in array array['groups','users','sessions','audit','news','services','attendance','qr_tokens','course_sessions','member_course_progress']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
  end loop;
end $$;
