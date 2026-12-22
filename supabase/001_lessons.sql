-- «Репетитор» (22.12.2026): уроки и ответы — общий прогресс компьютера и телефона. Строка — один урок.
-- data — урок целиком, с отметками времени правок (поле mt); сливает устройство (docs/js/merge.js).
-- rev — номер изменения: запись проходит, только если с прошлого чтения урок никто не менял.
-- Удаление мягкое (data.deleted), поэтому правила на удаление строк нет.
create table if not exists r_lessons (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  data jsonb not null,
  rev bigint not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table r_lessons enable row level security;
drop policy if exists own_select on r_lessons;
drop policy if exists own_insert on r_lessons;
drop policy if exists own_update on r_lessons;
create policy own_select on r_lessons for select to authenticated using (user_id = auth.uid());
create policy own_insert on r_lessons for insert to authenticated with check (user_id = auth.uid());
create policy own_update on r_lessons for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
