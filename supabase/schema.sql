-- ASTRO GEO X: Supabase PostgreSQL + Storage + Row Level Security (RLS) Schema
-- Idempotent migration script for dynamic learning content, student evaluations,
-- role-based access control (Admin Utama, Admin, Guru, Siswa), and media storage.

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. PROFILES & ROLE-BASED ACCESS CONTROL
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  legacy_sqlite_id integer unique,
  username text not null unique,
  email text unique,
  display_name text not null,
  role text not null default 'siswa'
    check (role in ('admin_utama', 'admin', 'guru', 'siswa')),
  requested_role text not null default 'siswa'
    check (requested_role in ('admin', 'guru', 'siswa')),
  approval_status text not null default 'approved'
    check (approval_status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  approval_notified boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Helper RBAC functions (SECURITY DEFINER so RLS rules never recurse on profiles)
create or replace function public.current_profile()
returns public.profiles
language sql
stable
security definer
set search_path = public
as $$
  select p.* from public.profiles p where p.id = auth.uid();
$$;

create or replace function public.is_admin_utama()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'admin_utama'
      and approval_status = 'approved'
  );
$$;

create or replace function public.is_admin_or_utama()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('admin_utama', 'admin')
      and approval_status = 'approved'
  );
$$;

create or replace function public.is_approved_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('admin_utama', 'admin', 'guru')
      and approval_status = 'approved'
  );
$$;

-- Safe auth signup trigger: public signups ALWAYS start as 'siswa' and pending if requesting Guru/Admin
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req text;
  v_username text;
  v_display text;
begin
  v_req := coalesce(new.raw_user_meta_data ->> 'requested_role', 'siswa');
  if v_req not in ('admin', 'guru', 'siswa') then
    v_req := 'siswa';
  end if;

  v_username := lower(trim(coalesce(
    new.raw_user_meta_data ->> 'username',
    split_part(coalesce(new.email, new.id::text), '@', 1)
  )));
  v_display := trim(coalesce(
    new.raw_user_meta_data ->> 'display_name',
    v_username
  ));

  insert into public.profiles (
    id,
    username,
    email,
    display_name,
    role,
    requested_role,
    approval_status,
    approval_notified
  )
  values (
    new.id,
    v_username,
    lower(new.email),
    v_display,
    'siswa',
    v_req,
    case when v_req in ('guru', 'admin') then 'pending' else 'approved' end,
    case when v_req in ('guru', 'admin') then false else true end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_self_or_staff" on public.profiles;
create policy "profiles_select_self_or_staff"
  on public.profiles for select
  using (
    id = auth.uid()
    or public.is_admin_or_utama()
    or (public.is_approved_staff() and role = 'siswa')
  );

drop policy if exists "profiles_update_own_display_only" on public.profiles;
create policy "profiles_update_own_display_only"
  on public.profiles for update
  using (id = auth.uid() or public.is_admin_utama())
  with check (
    public.is_admin_utama()
    or (
      id = auth.uid()
      and role = (select p.role from public.profiles p where p.id = auth.uid())
      and requested_role = (select p.requested_role from public.profiles p where p.id = auth.uid())
      and approval_status = (select p.approval_status from public.profiles p where p.id = auth.uid())
    )
  );

-- ============================================================================
-- 2. BERANDA & PENGUMUMAN
-- ============================================================================
create table if not exists public.home_announcements (
  id text primary key,
  title text not null,
  content text not null,
  badge_label text not null default 'Pengumuman',
  is_published boolean not null default true,
  sort_order integer not null default 0,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.home_announcements enable row level security;

drop policy if exists "home_announcements_public_read" on public.home_announcements;
create policy "home_announcements_public_read"
  on public.home_announcements for select
  using (is_published = true or public.is_approved_staff());

drop policy if exists "home_announcements_staff_write" on public.home_announcements;
create policy "home_announcements_staff_write"
  on public.home_announcements for all
  using (public.is_approved_staff())
  with check (public.is_approved_staff());

-- ============================================================================
-- 3. PENGATURAN LINK MEDIA (STRICTLY STAFF-ONLY WRITE)
-- ============================================================================
create table if not exists public.media_links (
  id text primary key,
  label text not null,
  url text not null check (url ~* '^https?://'),
  category text not null check (category in ('apersepsi', 'video', 'simulasi', 'evaluasi', 'tambahan')),
  is_core boolean not null default false,
  sort_order integer not null default 0,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.media_links enable row level security;

drop policy if exists "media_links_public_read" on public.media_links;
create policy "media_links_public_read"
  on public.media_links for select
  using (true);

drop policy if exists "media_links_staff_insert" on public.media_links;
create policy "media_links_staff_insert"
  on public.media_links for insert
  with check (public.is_approved_staff());

drop policy if exists "media_links_staff_update" on public.media_links;
create policy "media_links_staff_update"
  on public.media_links for update
  using (public.is_approved_staff())
  with check (public.is_approved_staff());

drop policy if exists "media_links_staff_delete" on public.media_links;
create policy "media_links_staff_delete"
  on public.media_links for delete
  using (public.is_approved_staff() and is_core = false);

-- ============================================================================
-- 4. APERSEPSI & PERTANYAAN PEMANTIK
-- ============================================================================
create table if not exists public.apersepsi_items (
  id text primary key,
  item_type text not null check (item_type in ('prompt', 'poll_option', 'word_tag')),
  title text not null,
  description text,
  accent_color text default 'cyan',
  vote_count integer not null default 0,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.apersepsi_items enable row level security;

drop policy if exists "apersepsi_items_public_read" on public.apersepsi_items;
create policy "apersepsi_items_public_read"
  on public.apersepsi_items for select
  using (is_active = true or public.is_approved_staff());

drop policy if exists "apersepsi_items_staff_write" on public.apersepsi_items;
create policy "apersepsi_items_staff_write"
  on public.apersepsi_items for all
  using (public.is_approved_staff())
  with check (public.is_approved_staff());

create or replace function public.vote_apersepsi_option(p_item_id text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_count integer;
begin
  update public.apersepsi_items
  set vote_count = vote_count + 1
  where id = p_item_id and item_type = 'poll_option' and is_active = true
  returning vote_count into v_new_count;
  return coalesce(v_new_count, 0);
end;
$$;

-- ============================================================================
-- 5. VIDEO PEMBELAJARAN
-- ============================================================================
create table if not exists public.video_chapters (
  id text primary key,
  code text not null,
  duration text not null,
  title text not null,
  subtitle text not null,
  embed_url text not null check (embed_url ~* '^https?://'),
  watch_url text not null check (watch_url ~* '^https?://'),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.video_checklist_items (
  id text primary key,
  text text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.video_chapters enable row level security;
alter table public.video_checklist_items enable row level security;

drop policy if exists "video_chapters_public_read" on public.video_chapters;
create policy "video_chapters_public_read"
  on public.video_chapters for select
  using (is_active = true or public.is_approved_staff());

drop policy if exists "video_chapters_staff_write" on public.video_chapters;
create policy "video_chapters_staff_write"
  on public.video_chapters for all
  using (public.is_approved_staff())
  with check (public.is_approved_staff());

drop policy if exists "video_checklist_public_read" on public.video_checklist_items;
create policy "video_checklist_public_read"
  on public.video_checklist_items for select
  using (is_active = true or public.is_approved_staff());

drop policy if exists "video_checklist_staff_write" on public.video_checklist_items;
create policy "video_checklist_staff_write"
  on public.video_checklist_items for all
  using (public.is_approved_staff())
  with check (public.is_approved_staff());

-- ============================================================================
-- 6. MATERI & GAMBAR/BERKAS PENDUKUNG (STORAGE BACKED)
-- ============================================================================
create table if not exists public.materi_subchapters (
  id text primary key,
  number_label text not null,
  title text not null,
  subtitle text not null,
  read_time text not null,
  image_url text not null,
  image_caption text not null,
  intro text not null,
  points jsonb not null default '[]'::jsonb,
  additional_info_title text not null,
  additional_info_text text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.materi_media_assets (
  id uuid primary key default gen_random_uuid(),
  subchapter_id text references public.materi_subchapters(id) on delete set null,
  title text not null,
  file_type text not null check (file_type in ('image', 'document')),
  storage_path text not null,
  public_url text not null,
  caption text,
  sort_order integer not null default 0,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.materi_subchapters enable row level security;
alter table public.materi_media_assets enable row level security;

drop policy if exists "materi_subchapters_public_read" on public.materi_subchapters;
create policy "materi_subchapters_public_read"
  on public.materi_subchapters for select
  using (is_active = true or public.is_approved_staff());

drop policy if exists "materi_subchapters_staff_write" on public.materi_subchapters;
create policy "materi_subchapters_staff_write"
  on public.materi_subchapters for all
  using (public.is_approved_staff())
  with check (public.is_approved_staff());

drop policy if exists "materi_assets_public_read" on public.materi_media_assets;
create policy "materi_assets_public_read"
  on public.materi_media_assets for select
  using (true);

drop policy if exists "materi_assets_staff_write" on public.materi_media_assets;
create policy "materi_assets_staff_write"
  on public.materi_media_assets for all
  using (public.is_approved_staff())
  with check (public.is_approved_staff());

-- ============================================================================
-- 7. SIMULASI TATA SURYA
-- ============================================================================
create table if not exists public.simulation_bodies (
  id text primary key,
  name text not null,
  category text not null,
  distance_label text not null,
  rotation_period text not null,
  revolution_period text not null,
  color text not null,
  dist_ratio double precision not null default 0,
  radius double precision not null default 8,
  speed double precision not null default 0.01,
  initial_angle double precision not null default 0,
  has_ring boolean not null default false,
  is_sun boolean not null default false,
  info text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.simulation_bodies enable row level security;

drop policy if exists "simulation_bodies_public_read" on public.simulation_bodies;
create policy "simulation_bodies_public_read"
  on public.simulation_bodies for select
  using (is_active = true or public.is_approved_staff());

drop policy if exists "simulation_bodies_staff_write" on public.simulation_bodies;
create policy "simulation_bodies_staff_write"
  on public.simulation_bodies for all
  using (public.is_approved_staff())
  with check (public.is_approved_staff());

-- ============================================================================
-- 8. EVALUASI, SOAL, KUNCI JAWABAN & HASIL SISWA (SERVER-GRADED RPC)
-- ============================================================================
create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  legacy_question_no integer unique,
  question_text text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) >= 2),
  correct_index integer not null check (correct_index >= 0),
  explanation text not null,
  points integer not null default 100 check (points > 0),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.profiles(id) on delete set null,
  student_name text not null,
  score integer not null default 0,
  max_score integer not null default 0,
  correct_count integer not null default 0,
  total_questions integer not null default 0,
  predicate text not null,
  submitted_at timestamptz not null default now()
);

create table if not exists public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.quiz_attempts(id) on delete cascade,
  question_id uuid not null references public.quiz_questions(id) on delete cascade,
  selected_index integer not null,
  is_correct boolean not null,
  points_earned integer not null default 0
);

create table if not exists public.student_reflections (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.profiles(id) on delete set null,
  student_name text not null,
  mastered_topic text not null,
  question_text text,
  rating integer not null check (rating between 1 and 5),
  created_at timestamptz not null default now()
);

alter table public.quiz_questions enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.quiz_answers enable row level security;
alter table public.student_reflections enable row level security;

-- Answer keys & explanations inside quiz_questions are restricted to approved staff only!
drop policy if exists "quiz_questions_staff_only" on public.quiz_questions;
create policy "quiz_questions_staff_only"
  on public.quiz_questions for all
  using (public.is_approved_staff())
  with check (public.is_approved_staff());

-- Safe student reader RPC (never exposes correct_index or explanation before submission)
create or replace function public.get_student_quiz_questions()
returns table (
  id uuid,
  question_text text,
  options jsonb,
  points integer,
  sort_order integer
)
language sql
stable
security definer
set search_path = public
as $$
  select q.id, q.question_text, q.options, q.points, q.sort_order
  from public.quiz_questions q
  where q.is_active = true
  order by q.sort_order asc, q.updated_at asc;
$$;

-- Automatic server-side grading RPC
create or replace function public.submit_quiz_attempt(
  p_student_name text,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_attempt_id uuid;
  v_score integer := 0;
  v_max_score integer := 0;
  v_correct integer := 0;
  v_total integer := 0;
  v_pct numeric := 0;
  v_predicate text;
  v_breakdown jsonb := '[]'::jsonb;
  q_rec record;
  v_selected integer;
  v_is_correct boolean;
  v_earned integer;
begin
  for q_rec in
    select id, question_text, options, correct_index, explanation, points
    from public.quiz_questions
    where is_active = true
    order by sort_order asc, updated_at asc
  loop
    v_total := v_total + 1;
    v_max_score := v_max_score + q_rec.points;
    v_selected := nullif(p_answers ->> q_rec.id::text, '')::integer;
    v_is_correct := (v_selected is not null and v_selected = q_rec.correct_index);
    v_earned := case when v_is_correct then q_rec.points else 0 end;

    if v_is_correct then
      v_correct := v_correct + 1;
      v_score := v_score + v_earned;
    end if;

    v_breakdown := v_breakdown || jsonb_build_object(
      'questionId', q_rec.id,
      'selectedIndex', v_selected,
      'correctIndex', q_rec.correct_index,
      'isCorrect', v_is_correct,
      'pointsEarned', v_earned,
      'explanation', q_rec.explanation
    );
  end loop;

  if v_max_score > 0 then
    v_pct := (v_score::numeric / v_max_score::numeric) * 100;
  end if;
  v_predicate := case
    when v_pct >= 80 then 'Sangat Baik'
    when v_pct >= 60 then 'Baik'
    else 'Perlu Penguatan'
  end;

  insert into public.quiz_attempts (
    student_id, student_name, score, max_score, correct_count, total_questions, predicate
  )
  values (
    v_uid,
    coalesce(nullif(trim(p_student_name), ''), 'Siswa'),
    v_score,
    v_max_score,
    v_correct,
    v_total,
    v_predicate
  )
  returning id into v_attempt_id;

  insert into public.quiz_answers (attempt_id, question_id, selected_index, is_correct, points_earned)
  select
    v_attempt_id,
    (elem ->> 'questionId')::uuid,
    coalesce((elem ->> 'selectedIndex')::integer, -1),
    (elem ->> 'isCorrect')::boolean,
    (elem ->> 'pointsEarned')::integer
  from jsonb_array_elements(v_breakdown) as elem;

  return jsonb_build_object(
    'attemptId', v_attempt_id,
    'score', v_score,
    'maxScore', v_max_score,
    'correctCount', v_correct,
    'totalQuestions', v_total,
    'predicate', v_predicate,
    'breakdown', v_breakdown
  );
end;
$$;

drop policy if exists "quiz_attempts_select_own_or_staff" on public.quiz_attempts;
create policy "quiz_attempts_select_own_or_staff"
  on public.quiz_attempts for select
  using (student_id = auth.uid() or public.is_approved_staff());

drop policy if exists "quiz_answers_select_own_or_staff" on public.quiz_answers;
create policy "quiz_answers_select_own_or_staff"
  on public.quiz_answers for select
  using (
    public.is_approved_staff()
    or exists (
      select 1 from public.quiz_attempts a
      where a.id = quiz_answers.attempt_id and a.student_id = auth.uid()
    )
  );

drop policy if exists "reflections_select_own_or_staff" on public.student_reflections;
create policy "reflections_select_own_or_staff"
  on public.student_reflections for select
  using (student_id = auth.uid() or public.is_approved_staff());

drop policy if exists "reflections_insert_own" on public.student_reflections;
create policy "reflections_insert_own"
  on public.student_reflections for insert
  with check (student_id is null or student_id = auth.uid());

-- ============================================================================
-- 9. SUPABASE STORAGE BUCKET & RLS POLICIES ('astrogeo-media')
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'astrogeo-media',
  'astrogeo-media',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']
)
on conflict (id) do nothing;

drop policy if exists "astrogeo_media_public_read" on storage.objects;
create policy "astrogeo_media_public_read"
  on storage.objects for select
  using (bucket_id = 'astrogeo-media');

drop policy if exists "astrogeo_media_staff_insert" on storage.objects;
create policy "astrogeo_media_staff_insert"
  on storage.objects for insert
  with check (bucket_id = 'astrogeo-media' and public.is_approved_staff());

drop policy if exists "astrogeo_media_staff_update" on storage.objects;
create policy "astrogeo_media_staff_update"
  on storage.objects for update
  using (bucket_id = 'astrogeo-media' and public.is_approved_staff())
  with check (bucket_id = 'astrogeo-media' and public.is_approved_staff());

drop policy if exists "astrogeo_media_staff_delete" on storage.objects;
create policy "astrogeo_media_staff_delete"
  on storage.objects for delete
  using (bucket_id = 'astrogeo-media' and public.is_approved_staff());

-- ============================================================================
-- 10. SCHEMA & TABLE PRIVILEGES (ALIGNED WITH RLS & LEAST PRIVILEGE)
-- ============================================================================
grant usage on schema public to anon, authenticated, service_role;

-- Reset akses khusus untuk 13 tabel ASTRO GEO X saja (tidak menyentuh tabel lain di schema public)
revoke all on table
  public.profiles,
  public.home_announcements,
  public.media_links,
  public.apersepsi_items,
  public.video_chapters,
  public.video_checklist_items,
  public.materi_subchapters,
  public.materi_media_assets,
  public.simulation_bodies,
  public.quiz_questions,
  public.quiz_attempts,
  public.quiz_answers,
  public.student_reflections
  from anon, authenticated;

-- Akses penuh service_role untuk proses migrasi & operasi server-side
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all routines in schema public to service_role;

-- 1) Data pembelajaran publik: hanya SELECT untuk anon & authenticated
--    (baris non-aktif tetap disaring oleh kebijakan RLS masing-masing)
grant select on
  public.home_announcements,
  public.media_links,
  public.apersepsi_items,
  public.video_chapters,
  public.video_checklist_items,
  public.materi_subchapters,
  public.materi_media_assets,
  public.simulation_bodies
  to anon, authenticated;

-- 2) Pengelolaan konten & soal oleh staf:
--    Izin tabel diberikan ke authenticated, namun RLS (is_approved_staff)
--    hanya mengizinkan Admin Utama, Admin, dan Guru yang disetujui
grant insert, update, delete on
  public.home_announcements,
  public.media_links,
  public.apersepsi_items,
  public.video_chapters,
  public.video_checklist_items,
  public.materi_subchapters,
  public.materi_media_assets,
  public.simulation_bodies,
  public.quiz_questions
  to authenticated;

grant select on public.quiz_questions to authenticated;

-- 3) Profil pengguna:
--    anon tidak memiliki akses; authenticated dibatasi RLS (profil sendiri / Admin Utama,
--    serta non-Admin Utama tidak dapat mengubah role, requested_role, atau approval_status)
grant select, update on public.profiles to authenticated;

-- 4) Hasil evaluasi & refleksi siswa:
--    anon tidak dapat membaca quiz_questions, quiz_attempts, quiz_answers, maupun student_reflections
grant select on public.quiz_attempts, public.quiz_answers to authenticated;
grant insert on public.student_reflections to anon;
grant select, insert on public.student_reflections to authenticated;

-- 5) Fungsi RPC publik/siswa yang aman
revoke all on function
  public.vote_apersepsi_option(text),
  public.get_student_quiz_questions(),
  public.submit_quiz_attempt(text, jsonb)
  from public;

grant execute on function public.vote_apersepsi_option(text) to anon, authenticated;
grant execute on function public.get_student_quiz_questions() to anon, authenticated;
grant execute on function public.submit_quiz_attempt(text, jsonb) to anon, authenticated;
