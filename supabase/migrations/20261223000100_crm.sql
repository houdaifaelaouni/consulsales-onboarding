-- Business admin: our own sales CRM (leads, BANT scores, activity) and SEO checks.
-- These are ConsulSales' records, not a client's, so there is no workspace_id. Only admins can read or write them.

create type public.crm_stage as enum ('new','contacted','call_booked','call_held','proposal','won','nurture','lost');

-- The smallest average client value (EUR) we send a proposal for. One place in SQL; src/lib/crm/bant.ts mirrors it (a test compares them).
create function public.crm_min_client_value() returns int language sql immutable set search_path = '' as $$ select 3000 $$;

create table public.crm_lead (
  id uuid primary key default gen_random_uuid(),
  first_name text not null check (length(first_name) between 1 and 80),
  last_name text check (length(last_name) <= 80),
  email text check (email is null or (length(email) <= 160 and email = lower(email) and email like '%_@_%')),
  phone text check (length(phone) <= 40),
  company text check (length(company) <= 160),
  website text check (website is null or (length(website) <= 300 and website ~* '^https?://')),
  linkedin text check (linkedin is null or (length(linkedin) <= 300 and linkedin ~* '^https?://')),
  revenue text check (length(revenue) <= 40),
  source text not null default 'manual' check (source in ('website','import','manual')),
  form text check (length(form) <= 40),
  lang text check (length(lang) <= 10),
  region text check (length(region) <= 4),
  stage public.crm_stage not null default 'new',
  tier text check (tier in ('tier_1_growth','tier_2_core','tier_3_enterprise')),
  client_value int check (client_value between 0 and 10000000),
  quiz_score int check (quiz_score between 0 and 100),
  -- 0, 1 or 2 per letter. Null means "not asked yet", which is not the same as 0.
  bant_need smallint check (bant_need between 0 and 2),
  bant_authority smallint check (bant_authority between 0 and 2),
  bant_timeline smallint check (bant_timeline between 0 and 2),
  bant_budget smallint check (bant_budget between 0 and 2),
  bant_override_reason text check (length(bant_override_reason) <= 500),
  next_action text check (length(next_action) <= 200),
  next_action_on date,
  won_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index crm_lead_email_idx on public.crm_lead (email) where email is not null;
create index crm_lead_stage_idx on public.crm_lead (stage, created_at desc);

create table public.crm_activity (
  id bigint generated always as identity primary key,
  lead_id uuid not null references public.crm_lead (id) on delete cascade,
  actor uuid references public.app_user (id) on delete set null,
  kind text not null check (kind in ('form','note','stage')),
  body text not null default '' check (length(body) <= 6000),
  -- Makes a repeated delivery of the same form (or a second import of the same sheet) a no-op.
  external_key text unique check (length(external_key) <= 200),
  at timestamptz not null default now()
);
create index crm_activity_lead_idx on public.crm_activity (lead_id, at desc);

create table public.seo_run (
  id uuid primary key default gen_random_uuid(),
  site text not null check (site like 'https://%'),
  score int not null check (score between 0 and 100),
  pages jsonb not null check (jsonb_typeof(pages) = 'array' and pg_column_size(pages) < 1000000),
  created_by uuid references public.app_user (id) on delete set null,
  created_at timestamptz not null default now()
);
create index seo_run_created_idx on public.seo_run (created_at desc);

-- ---------------------------------------------------------------- BANT
-- no_proposal: 0 on Need or Authority, a client value under the minimum, or 4 or less in total.
-- send_proposal: 7 to 8. fix_weak: 5 to 6. incomplete: something has not been asked yet.
create function public.crm_bant_verdict(n int, a int, t int, b int, value int) returns text
language sql immutable set search_path = '' as $$
  select case
    when n = 0 or a = 0 or value < public.crm_min_client_value() then 'no_proposal'
    when n is null or a is null or t is null or b is null then 'incomplete'
    when n + a + t + b <= 4 then 'no_proposal'
    when n + a + t + b <= 6 then 'fix_weak'
    else 'send_proposal' end
$$;

create function public.crm_lead_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if new.stage = 'proposal' and (tg_op = 'INSERT' or old.stage <> 'proposal')
     and public.crm_bant_verdict(new.bant_need, new.bant_authority, new.bant_timeline, new.bant_budget, new.client_value) <> 'send_proposal'
     and coalesce(length(trim(new.bant_override_reason)), 0) < 5 then
    raise exception 'proposal locked' using errcode = '23514';
  end if;
  if new.stage = 'won' then new.won_at := coalesce(new.won_at, now()); else new.won_at := null; end if;
  return new;
end $$;
create trigger crm_lead_guard before insert or update on public.crm_lead for each row execute function public.crm_lead_guard();

create function public.crm_lead_log_stage() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.crm_activity (lead_id, actor, kind, body) values (new.id, auth.uid(), 'stage', old.stage || ' > ' || new.stage);
  return new;
end $$;
create trigger crm_lead_log_stage after update of stage on public.crm_lead
  for each row when (old.stage is distinct from new.stage) execute function public.crm_lead_log_stage();

-- ---------------------------------------------------------------- Website forms and sheet imports
-- One lead per email. A new form from a known person fills blanks and adds to their history; it never overwrites what we typed.
create function public.crm_ingest(p_leads jsonb) returns table (created int, updated int, skipped int)
language plpgsql security definer set search_path = '' as $$
declare r jsonb; v_id uuid; v_email text; v_new boolean;
begin
  created := 0; updated := 0; skipped := 0;
  if jsonb_typeof(p_leads) <> 'array' or jsonb_array_length(p_leads) > 1000 then raise exception 'bad payload' using errcode = '22023'; end if;
  for r in select * from jsonb_array_elements(p_leads) loop
    v_email := lower(trim(r->>'email'));
    if coalesce(v_email, '') = '' then skipped := skipped + 1; continue; end if;
    perform pg_advisory_xact_lock(hashtextextended(v_email, 0));
    if exists (select 1 from public.crm_activity where external_key = r->>'externalKey') then skipped := skipped + 1; continue; end if;
    select id into v_id from public.crm_lead where email = v_email;
    v_new := v_id is null;
    if v_new then
      insert into public.crm_lead (first_name, last_name, email, phone, website, linkedin, revenue, source, form, lang, region, tier, quiz_score, created_at)
      values (r->>'firstName', r->>'lastName', v_email, r->>'phone', r->>'website', r->>'linkedin', r->>'revenue', r->>'source', r->>'form',
              r->>'lang', r->>'region', r->>'tier', (r->>'quizScore')::int, coalesce((r->>'receivedAt')::timestamptz, now()))
      returning id into v_id;
      created := created + 1;
    else
      update public.crm_lead l set
        last_name = coalesce(l.last_name, r->>'lastName'), phone = coalesce(l.phone, r->>'phone'),
        website = coalesce(l.website, r->>'website'), linkedin = coalesce(l.linkedin, r->>'linkedin'),
        revenue = coalesce(l.revenue, r->>'revenue'), tier = coalesce(l.tier, r->>'tier'),
        quiz_score = coalesce((r->>'quizScore')::int, l.quiz_score)
      where l.id = v_id;
      updated := updated + 1;
    end if;
    insert into public.crm_activity (lead_id, kind, body, external_key, at)
    values (v_id, 'form', coalesce(r->>'summary', ''), r->>'externalKey', coalesce((r->>'receivedAt')::timestamptz, now()));
  end loop;
  return next;
end $$;

-- ---------------------------------------------------------------- Access: admins only
alter table public.crm_lead enable row level security;
alter table public.crm_activity enable row level security;
alter table public.seo_run enable row level security;
create policy crm_lead_admin on public.crm_lead for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy crm_activity_read on public.crm_activity for select to authenticated using (public.is_admin());
-- By hand, an admin may only add notes, as themselves. Stage changes and forms are written by the functions above.
create policy crm_activity_note on public.crm_activity for insert to authenticated
  with check (public.is_admin() and kind = 'note' and actor = auth.uid() and external_key is null);
create policy seo_run_read on public.seo_run for select to authenticated using (public.is_admin());
create policy seo_run_add on public.seo_run for insert to authenticated with check (public.is_admin() and created_by = auth.uid());

revoke all on public.crm_lead, public.crm_activity, public.seo_run from anon, authenticated;
grant select, insert, update, delete on public.crm_lead to authenticated;
grant select, insert on public.crm_activity, public.seo_run to authenticated;
grant all on public.crm_lead, public.crm_activity, public.seo_run to service_role;
revoke all on function public.crm_ingest(jsonb), public.crm_lead_guard(), public.crm_lead_log_stage() from public, anon, authenticated;
grant execute on function public.crm_ingest(jsonb) to service_role;
