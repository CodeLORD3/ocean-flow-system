create table public.label_articles (
  id text primary key,
  family_id text not null,
  product_group text not null,
  name text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.label_articles TO authenticated;
GRANT ALL ON public.label_articles TO service_role;
alter table public.label_articles enable row level security;
create policy "Personal kan hantera etikettartiklar" on public.label_articles for all to authenticated using (public.is_staff()) with check (public.is_staff());

create table public.label_family_edits (
  family_id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.label_family_edits TO authenticated;
GRANT ALL ON public.label_family_edits TO service_role;
alter table public.label_family_edits enable row level security;
create policy "Personal kan hantera etikettfamiljer" on public.label_family_edits for all to authenticated using (public.is_staff()) with check (public.is_staff());

create table public.label_article_edits (
  article_id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.label_article_edits TO authenticated;
GRANT ALL ON public.label_article_edits TO service_role;
alter table public.label_article_edits enable row level security;
create policy "Personal kan hantera etiketträttningar" on public.label_article_edits for all to authenticated using (public.is_staff()) with check (public.is_staff());

create table public.label_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.label_settings TO authenticated;
GRANT ALL ON public.label_settings TO service_role;
alter table public.label_settings enable row level security;
create policy "Personal kan hantera etikettinställningar" on public.label_settings for all to authenticated using (public.is_staff()) with check (public.is_staff());

create table public.label_print_log (
  id uuid primary key default gen_random_uuid(),
  article_id text not null,
  copies integer not null default 1,
  weight_g numeric,
  details jsonb not null default '{}'::jsonb,
  printed_at timestamptz not null default now(),
  printed_by uuid default auth.uid()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.label_print_log TO authenticated;
GRANT ALL ON public.label_print_log TO service_role;
alter table public.label_print_log enable row level security;
create policy "Personal kan hantera etikettutskriftslogg" on public.label_print_log for all to authenticated using (public.is_staff()) with check (public.is_staff());
create index label_print_log_article_idx on public.label_print_log (article_id, printed_at desc);