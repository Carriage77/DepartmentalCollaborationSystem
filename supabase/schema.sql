create extension if not exists "pgcrypto";

create type public.user_role as enum ('admin', 'leader', 'member', 'viewer');
create type public.task_status as enum ('pending', 'in_progress', 'waiting_external', 'waiting_leader', 'risk', 'completed', 'paused', 'cancelled');
create type public.task_priority as enum ('low', 'medium', 'high', 'urgent');
create type public.risk_level as enum ('none', 'low', 'medium', 'high');
create type public.participant_role as enum ('lead', 'responsible', 'collaborator', 'reviewer');
create type public.participant_status as enum ('pending', 'in_progress', 'blocked', 'completed');
create type public.process_node_status as enum ('pending', 'active', 'blocked', 'completed', 'skipped');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  real_name text,
  nickname text,
  email text not null,
  phone text,
  role public.user_role not null default 'member',
  department text not null default '',
  position text not null default '',
  avatar text,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  project_name text not null unique,
  description text,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  category_name text not null unique,
  sort_order integer not null default 0,
  description text
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  task_code text not null unique,
  project_id uuid not null references public.projects(id),
  category_id uuid not null references public.categories(id),
  title text not null,
  description text not null default '',
  owner_id uuid not null references public.profiles(id),
  priority public.task_priority not null default 'medium',
  status public.task_status not null default 'pending',
  deadline date,
  deadline_text text not null default '待确认',
  is_key_task boolean not null default false,
  need_leader_attention boolean not null default false,
  risk_level public.risk_level not null default 'none',
  risk_description text,
  progress_summary text not null default '',
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.task_assignees (
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (task_id, user_id)
);

create table public.task_participants (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.participant_role not null default 'responsible',
  status public.participant_status not null default 'pending',
  progress_percent integer not null default 0 check (progress_percent >= 0 and progress_percent <= 100),
  current_note text,
  due_date date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (task_id, user_id, role)
);

create table public.task_process_nodes (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  title text not null,
  description text not null default '',
  status public.process_node_status not null default 'pending',
  assignee_ids uuid[] not null default '{}',
  sort_order integer not null default 0,
  due_date date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.task_process_edges (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  source_node_id uuid not null references public.task_process_nodes(id) on delete cascade,
  target_node_id uuid not null references public.task_process_nodes(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (task_id, source_node_id, target_node_id)
);

create table public.task_relations (
  id uuid primary key default gen_random_uuid(),
  parent_task_id uuid not null references public.tasks(id) on delete cascade,
  child_task_id uuid not null references public.tasks(id) on delete cascade,
  sort_order integer not null default 0,
  relation_type text not null default 'subtask',
  dependency_type text not null default 'sequential',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (parent_task_id, child_task_id),
  check (parent_task_id <> child_task_id),
  check (relation_type = 'subtask'),
  check (dependency_type = 'sequential')
);

create table public.task_updates (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  process_node_id uuid references public.task_process_nodes(id) on delete set null,
  participant_id uuid references public.task_participants(id) on delete set null,
  update_content text not null,
  update_type text not null default 'progress',
  old_status public.task_status,
  new_status public.task_status,
  old_node_status public.process_node_status,
  new_node_status public.process_node_status,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  parent_comment_id uuid references public.comments(id) on delete cascade,
  content text not null,
  mentioned_user_ids uuid[] not null default '{}',
  liked_by_user_ids uuid[] not null default '{}',
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  file_name text not null,
  file_url text not null,
  file_type text not null,
  file_size bigint,
  storage_path text,
  storage_provider text not null default 'supabase',
  uploaded_by uuid not null references public.profiles(id),
  uploaded_at timestamptz not null default now()
);

create table public.collaboration_requests (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  requester_id uuid not null references public.profiles(id),
  assignee_id uuid not null references public.profiles(id),
  request_content text not null,
  due_date date,
  status text not null default 'open',
  response_content text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.points (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  task_id uuid references public.tasks(id) on delete set null,
  points integer not null,
  reason text not null,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create or replace function public.current_user_role()
returns public.user_role
language sql
security definer
set search_path = public
stable
as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.protect_profile_self_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() = old.id and public.current_user_role() <> 'admin' then
    new.role = old.role;
    new.status = old.status;
  end if;
  return new;
end;
$$;

create trigger protect_profile_self_update
before update on public.profiles
for each row execute function public.protect_profile_self_update();

create or replace function public.can_access_task(task_row public.tasks)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select
    public.current_user_role() in ('admin', 'leader')
    or task_row.owner_id = auth.uid()
    or task_row.created_by = auth.uid()
    or exists (
      select 1 from public.task_assignees ta
      where ta.task_id = task_row.id and ta.user_id = auth.uid()
    )
    or exists (
      select 1 from public.task_participants tp
      where tp.task_id = task_row.id and tp.user_id = auth.uid()
    )
    or exists (
      select 1 from public.task_process_nodes pn
      where pn.task_id = task_row.id and auth.uid() = any(pn.assignee_ids)
    )
    or exists (
      select 1 from public.task_relations tr
      join public.tasks parent_task on parent_task.id = tr.parent_task_id
      where tr.child_task_id = task_row.id
        and (parent_task.owner_id = auth.uid() or parent_task.created_by = auth.uid())
    )
$$;

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.categories enable row level security;
alter table public.tasks enable row level security;
alter table public.task_assignees enable row level security;
alter table public.task_participants enable row level security;
alter table public.task_process_nodes enable row level security;
alter table public.task_process_edges enable row level security;
alter table public.task_relations enable row level security;
alter table public.task_updates enable row level security;
alter table public.comments enable row level security;
alter table public.attachments enable row level security;
alter table public.collaboration_requests enable row level security;
alter table public.points enable row level security;

create policy "profiles readable by authenticated" on public.profiles
for select to authenticated using (true);

create policy "profiles managed by admin" on public.profiles
for all to authenticated
using (public.current_user_role() = 'admin')
with check (public.current_user_role() = 'admin');

create policy "profiles self updated" on public.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create policy "projects readable by authenticated" on public.projects
for select to authenticated using (true);

create policy "projects managed by admin" on public.projects
for all to authenticated
using (public.current_user_role() = 'admin')
with check (public.current_user_role() = 'admin');

create policy "categories readable by authenticated" on public.categories
for select to authenticated using (true);

create policy "categories managed by admin" on public.categories
for all to authenticated
using (public.current_user_role() = 'admin')
with check (public.current_user_role() = 'admin');

create policy "tasks visible by role or relation" on public.tasks
for select to authenticated using (public.can_access_task(tasks));

create policy "tasks create by non viewer" on public.tasks
for insert to authenticated
with check (public.current_user_role() in ('admin', 'leader', 'member'));

create policy "tasks update by owner leader admin" on public.tasks
for update to authenticated
using (public.current_user_role() in ('admin', 'leader') or owner_id = auth.uid() or created_by = auth.uid())
with check (public.current_user_role() in ('admin', 'leader') or owner_id = auth.uid() or created_by = auth.uid());

create policy "tasks delete by admin leader" on public.tasks
for delete to authenticated
using (public.current_user_role() in ('admin', 'leader'));

create policy "assignees visible through task" on public.task_assignees
for select to authenticated
using (exists (select 1 from public.tasks t where t.id = task_id and public.can_access_task(t)));

create policy "assignees managed by admin leader" on public.task_assignees
for all to authenticated
using (public.current_user_role() in ('admin', 'leader'))
with check (public.current_user_role() in ('admin', 'leader'));

create policy "participants visible through task" on public.task_participants
for select to authenticated
using (exists (select 1 from public.tasks t where t.id = task_id and public.can_access_task(t)));

create policy "participants managed through task" on public.task_participants
for all to authenticated
using (
  public.current_user_role() in ('admin', 'leader')
  or exists (select 1 from public.tasks t where t.id = task_id and (t.owner_id = auth.uid() or t.created_by = auth.uid()))
)
with check (
  public.current_user_role() in ('admin', 'leader')
  or exists (select 1 from public.tasks t where t.id = task_id and (t.owner_id = auth.uid() or t.created_by = auth.uid()))
);

create policy "process nodes visible through task" on public.task_process_nodes
for select to authenticated
using (exists (select 1 from public.tasks t where t.id = task_id and public.can_access_task(t)));

create policy "process nodes managed through task" on public.task_process_nodes
for all to authenticated
using (
  public.current_user_role() in ('admin', 'leader')
  or auth.uid() = any(assignee_ids)
  or exists (select 1 from public.tasks t where t.id = task_id and (t.owner_id = auth.uid() or t.created_by = auth.uid()))
)
with check (
  public.current_user_role() in ('admin', 'leader')
  or auth.uid() = any(assignee_ids)
  or exists (select 1 from public.tasks t where t.id = task_id and (t.owner_id = auth.uid() or t.created_by = auth.uid()))
);

create policy "process edges visible through task" on public.task_process_edges
for select to authenticated
using (exists (select 1 from public.tasks t where t.id = task_id and public.can_access_task(t)));

create policy "process edges managed by owner leader admin" on public.task_process_edges
for all to authenticated
using (
  public.current_user_role() in ('admin', 'leader')
  or exists (select 1 from public.tasks t where t.id = task_id and (t.owner_id = auth.uid() or t.created_by = auth.uid()))
)
with check (
  public.current_user_role() in ('admin', 'leader')
  or exists (select 1 from public.tasks t where t.id = task_id and (t.owner_id = auth.uid() or t.created_by = auth.uid()))
);

create policy "task relations visible through parent or child" on public.task_relations
for select to authenticated
using (
  exists (select 1 from public.tasks t where t.id = parent_task_id and public.can_access_task(t))
  or exists (select 1 from public.tasks t where t.id = child_task_id and public.can_access_task(t))
);

create policy "task relations managed by parent owner leader admin" on public.task_relations
for all to authenticated
using (
  public.current_user_role() in ('admin', 'leader')
  or exists (select 1 from public.tasks t where t.id = parent_task_id and (t.owner_id = auth.uid() or t.created_by = auth.uid()))
)
with check (
  public.current_user_role() in ('admin', 'leader')
  or exists (select 1 from public.tasks t where t.id = parent_task_id and (t.owner_id = auth.uid() or t.created_by = auth.uid()))
);

create policy "updates visible through task" on public.task_updates
for select to authenticated
using (exists (select 1 from public.tasks t where t.id = task_id and public.can_access_task(t)));

create policy "updates create through task" on public.task_updates
for insert to authenticated
with check (exists (select 1 from public.tasks t where t.id = task_id and public.can_access_task(t)));

create policy "comments visible through task" on public.comments
for select to authenticated
using (exists (select 1 from public.tasks t where t.id = task_id and public.can_access_task(t)));

create policy "comments create through task" on public.comments
for insert to authenticated
with check (exists (select 1 from public.tasks t where t.id = task_id and public.can_access_task(t)));

create policy "comments update through task" on public.comments
for update to authenticated
using (exists (select 1 from public.tasks t where t.id = task_id and public.can_access_task(t)))
with check (exists (select 1 from public.tasks t where t.id = task_id and public.can_access_task(t)));

create policy "comments delete by owner leader admin" on public.comments
for delete to authenticated
using (created_by = auth.uid() or public.current_user_role() in ('admin', 'leader'));

create policy "attachments visible through task" on public.attachments
for select to authenticated
using (exists (select 1 from public.tasks t where t.id = task_id and public.can_access_task(t)));

create policy "attachments create through task" on public.attachments
for insert to authenticated
with check (exists (select 1 from public.tasks t where t.id = task_id and public.can_access_task(t)));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'task-attachments',
  'task-attachments',
  false,
  52428800,
  array[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "task attachments readable by authenticated"
on storage.objects for select to authenticated
using (bucket_id = 'task-attachments');

create policy "task attachments insertable by authenticated"
on storage.objects for insert to authenticated
with check (bucket_id = 'task-attachments');

create policy "task attachments updatable by owner"
on storage.objects for update to authenticated
using (bucket_id = 'task-attachments' and owner = auth.uid())
with check (bucket_id = 'task-attachments' and owner = auth.uid());

create policy "task attachments deletable by owner"
on storage.objects for delete to authenticated
using (bucket_id = 'task-attachments' and owner = auth.uid());

create policy "collaboration visible if related" on public.collaboration_requests
for select to authenticated
using (
  public.current_user_role() in ('admin', 'leader')
  or requester_id = auth.uid()
  or assignee_id = auth.uid()
  or exists (select 1 from public.tasks t where t.id = task_id and public.can_access_task(t))
);

create policy "collaboration create if task visible" on public.collaboration_requests
for insert to authenticated
with check (exists (select 1 from public.tasks t where t.id = task_id and public.can_access_task(t)));

create policy "points visible by role or self" on public.points
for select to authenticated
using (public.current_user_role() in ('admin', 'leader') or user_id = auth.uid());
