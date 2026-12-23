-- Business dashboard: leads on the S0 to S4 pipeline, notes, manual income, settings, team access and an activity log.
-- These tables belong to ConsulSales itself, not to a client, so they have no workspace_id. Clients can never read them.

create type public.lead_stage as enum ('s0','s1','s2','s3','s4','nurture','lost');
create type public.lead_qso as enum ('pending','accepted','qie','no_show');

-- 1. Who may open which part ---------------------------------------------------------------------------------------
create table public.team_access (
  user_id uuid primary key references public.app_user (id) on delete cascade,
  job text not null default 'custom' check (length(job) <= 40),
  areas text[] not null default '{}' check (areas <@ array['leads','analytics','clients','links','seo','activity','alerts']),
  created_at timestamptz not null default now()
);

-- True for an admin, or for a member whose list holds one of the areas.
create function public.has_area(variadic p_areas text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or coalesce((select areas && p_areas from public.team_access where user_id = auth.uid()), false)
$$;
revoke all on function public.has_area(text[]) from public, anon;
grant execute on function public.has_area(text[]) to authenticated;

-- 2. Settings: goals (whole team reads), costs (admin only), alert rules, last website check --------------------------
create table public.biz_setting (
  key text primary key check (key in ('goals','costs','alert_rules','seo')),
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- 3. Leads ------------------------------------------------------------------------------------------------------------
create table public.lead (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  first_name text not null check (length(first_name) between 1 and 80),
  last_name text check (length(last_name) <= 80),
  email text check (length(email) <= 160 and email = lower(email)),
  phone text check (length(phone) <= 40),
  company text check (length(company) <= 120),
  website text check (website ~ '^https?://' and length(website) <= 300),
  linkedin text check (linkedin ~ '^https?://' and length(linkedin) <= 300),
  source text not null default 'direct' check (source in ('ads','seo','linkedin','tools','guides','quiz','referral','outbound','direct')),
  campaign text check (length(campaign) <= 120),
  message text check (length(message) <= 4000),
  quiz_score int check (quiz_score between 0 and 100),
  external_key text unique,
  answered_at timestamptz,
  -- the four gate fields: all needed before a call counts
  revenue_band text check (revenue_band in ('under_10k','10k_30k','30k_50k','over_50k')),
  channel text check (length(channel) <= 200),
  client_value_cents bigint check (client_value_cents >= 0),
  approves_48h boolean,
  -- BANT, scored on the call in the order N, A, T, B. Null means "not asked", which is not 0.
  need int check (need between 0 and 2),
  authority int check (authority between 0 and 2),
  timeline int check (timeline between 0 and 2),
  budget int check (budget between 0 and 2),
  override_reason text check (length(override_reason) <= 500),
  -- the call and its 48-hour audit
  call_at timestamptz,
  qso public.lead_qso not null default 'pending',
  qie_flags text[] not null default '{}' check (qie_flags <@ array['under_10k','low_ticket','no_48h','wants_volume','restricted','no_icp']),
  tier text check (tier in ('tier_1_growth','tier_2_core','tier_3_enterprise')),
  value_cents bigint check (value_cents >= 0),
  stage public.lead_stage not null default 's0',
  stage_since timestamptz not null default now(),
  reached int not null default 0 check (reached between 0 and 4),
  won_at timestamptz,
  lost_reason text check (length(lost_reason) <= 300),
  next_step text check (length(next_step) <= 200),
  next_on date,
  owner_id uuid references public.app_user (id) on delete set null,
  constraint lead_accepted_has_no_flags check (qso <> 'accepted' or cardinality(qie_flags) = 0),
  constraint lead_qie_has_a_flag check (qso <> 'qie' or cardinality(qie_flags) > 0),
  constraint lead_lost_has_a_reason check (stage <> 'lost' or lost_reason is not null)
);
create unique index lead_email_idx on public.lead (email) where email is not null;
create index lead_created_idx on public.lead (created_at desc);

create function public.lead_verdict(l public.lead) returns text
language sql stable security definer set search_path = public as $$
  select case
    when l.need = 0 or l.authority = 0 then 'no'
    when l.client_value_cents < coalesce((select (value->>'minClientValueCents')::bigint from public.biz_setting where key = 'goals'), 300000) then 'no'
    when l.need is null or l.authority is null or l.timeline is null or l.budget is null then 'incomplete'
    when l.need + l.authority + l.timeline + l.budget <= 4 then 'no'
    when l.need + l.authority + l.timeline + l.budget <= 6 then 'fix'
    else 'send' end
$$;
revoke all on function public.lead_verdict(public.lead) from public, anon, authenticated;

-- The pipeline rules. They hold for every way in: the screens, an import, or a query typed by hand.
create function public.lead_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int := case when new.stage::text like 's_' then right(new.stage::text, 1)::int end;
        moved boolean := tg_op = 'INSERT' or new.stage is distinct from old.stage;
begin
  if moved and n >= 1 and (new.revenue_band is null or new.channel is null or new.client_value_cents is null or new.approves_48h is null) then
    raise exception 'lead_gate' using errcode = 'P0001';
  end if;
  if moved and n >= 3 and public.lead_verdict(new) <> 'send' and new.override_reason is null then
    raise exception 'lead_bant' using errcode = 'P0001';
  end if;
  if moved and n = 4 and new.qso = 'qie' then raise exception 'lead_qie' using errcode = 'P0001'; end if;
  if n = 4 and (new.tier is null or new.value_cents is null) then raise exception 'lead_tier' using errcode = 'P0001'; end if;

  if tg_op = 'UPDATE' then new.reached := old.reached; new.created_at := old.created_at; end if;
  if moved then
    new.stage_since := now();
    new.reached := greatest(new.reached, coalesce(n, 0));
    if new.stage <> 's0' then new.answered_at := coalesce(new.answered_at, now()); end if;
    new.won_at := case when n = 4 then now() end;
  end if;
  return new;
end $$;
create trigger lead_guard before insert or update on public.lead for each row execute function public.lead_guard();

create table public.lead_note (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.lead (id) on delete cascade,
  author uuid default auth.uid() references public.app_user (id) on delete set null,
  body text not null check (length(btrim(body)) between 1 and 2000),
  at timestamptz not null default now()
);
create index lead_note_lead_idx on public.lead_note (lead_id, at desc);

-- 4. Income that does not come from the portal's own stage invoices: seats, conversations, extras -------------------------
create table public.income (
  id uuid primary key default gen_random_uuid(),
  label text not null check (length(btrim(label)) between 1 and 120),
  kind text not null check (kind in ('setup','seat','conversations','other')),
  amount_cents bigint not null check (amount_cents > 0),
  due_on date not null,
  paid_on date,
  created_at timestamptz not null default now()
);

-- 5. Activity log: who changed what. Field names and stages only, never the personal data itself -----------------------------
create table public.biz_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  entity text not null,
  entity_id text not null,
  action text not null,
  detail jsonb not null default '{}'
);
create index biz_log_at_idx on public.biz_log (at desc);

create function public.biz_log_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) else '{}' end;
        n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) else '{}' end;
        r jsonb := case when tg_op = 'DELETE' then o else n end;
        fields jsonb; d jsonb := '{}';
begin
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_agg(k order by k), '[]') into fields from jsonb_object_keys(n) k
      where n->k is distinct from o->k and k not in ('stage_since','reached','answered_at','won_at','updated_at');
    if jsonb_array_length(fields) = 0 then return null; end if;
    d := jsonb_build_object('fields', fields);
  end if;
  if tg_table_name = 'lead' and tg_op <> 'DELETE' and o->>'stage' is distinct from n->>'stage' then
    d := d || jsonb_build_object('from', o->>'stage', 'to', n->>'stage');
  end if;
  insert into public.biz_log (actor, entity, entity_id, action, detail)
    values (auth.uid(), tg_table_name, coalesce(r->>'lead_id', r->>'id', r->>'user_id', r->>'key'), lower(tg_op), d);
  return null;
end $$;
create trigger lead_log after insert or update or delete on public.lead for each row execute function public.biz_log_change();
create trigger lead_note_log after insert on public.lead_note for each row execute function public.biz_log_change();
create trigger income_log after insert or update or delete on public.income for each row execute function public.biz_log_change();
create trigger biz_setting_log after insert or update on public.biz_setting for each row execute function public.biz_log_change();
create trigger team_access_log after insert or update or delete on public.team_access for each row execute function public.biz_log_change();

-- 6. Names for "owner" and the activity log, without opening app_user --------------------------------------------------------
create function public.team_members() returns table (id uuid, name text, email text, is_admin boolean, job text, areas text[])
language sql stable security definer set search_path = public as $$
  select u.id, u.name, u.email, u.is_admin, a.job, a.areas from public.app_user u left join public.team_access a on a.user_id = u.id
   where (u.is_admin or a.user_id is not null) and (public.is_admin() or exists (select 1 from public.team_access where user_id = auth.uid()))
   order by u.is_admin desc, u.email
$$;
revoke all on function public.team_members() from public, anon;
grant execute on function public.team_members() to authenticated;

-- 7. Website forms and imports. One lead per email; a repeat only fills blanks and never moves a stage --------------------------
create function public.lead_ingest(p jsonb) returns table (created int, updated int, skipped int)
language plpgsql security definer set search_path = public as $$
declare r jsonb; l public.lead; hit uuid;
begin
  created := 0; updated := 0; skipped := 0;
  for r in select * from jsonb_array_elements(p) loop
    l := jsonb_populate_record(null::public.lead, r);
    if exists (select 1 from public.lead where external_key = l.external_key)
       or exists (select 1 from public.biz_log where entity = 'form' and entity_id = l.external_key) then
      skipped := skipped + 1; continue;
    end if;
    select id into hit from public.lead where email = l.email for update;
    if hit is null then
      insert into public.lead (created_at, first_name, last_name, email, phone, company, website, linkedin, source, campaign, message, quiz_score, revenue_band, client_value_cents, tier, external_key, answered_at)
        values (coalesce(l.created_at, now()), l.first_name, l.last_name, l.email, l.phone, l.company, l.website, l.linkedin, coalesce(l.source, 'direct'), l.campaign, l.message, l.quiz_score, l.revenue_band, l.client_value_cents, l.tier, l.external_key, l.answered_at);
      created := created + 1;
    else
      update public.lead x set
        last_name = coalesce(x.last_name, l.last_name), phone = coalesce(x.phone, l.phone), company = coalesce(x.company, l.company),
        website = coalesce(x.website, l.website), linkedin = coalesce(x.linkedin, l.linkedin), message = coalesce(l.message, x.message),
        quiz_score = coalesce(l.quiz_score, x.quiz_score), revenue_band = coalesce(x.revenue_band, l.revenue_band),
        client_value_cents = coalesce(x.client_value_cents, l.client_value_cents), tier = coalesce(x.tier, l.tier),
        answered_at = case when x.stage = 's0' then l.answered_at else x.answered_at end
        where id = hit;
      insert into public.biz_log (entity, entity_id, action, detail) values ('form', l.external_key, 'again', jsonb_build_object('lead', hit));
      updated := updated + 1;
    end if;
  end loop;
  return next;
end $$;
revoke all on function public.lead_ingest(jsonb) from public, anon, authenticated;
grant execute on function public.lead_ingest(jsonb) to service_role;

-- 8. Row-level security ----------------------------------------------------------------------------------------------------------
alter table public.team_access enable row level security;
alter table public.biz_setting enable row level security;
alter table public.lead enable row level security;
alter table public.lead_note enable row level security;
alter table public.income enable row level security;
alter table public.biz_log enable row level security;

create policy team_access_read on public.team_access for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy team_access_write on public.team_access for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy lead_read on public.lead for select to authenticated using (public.has_area('leads','analytics'));
create policy lead_add on public.lead for insert to authenticated with check (public.has_area('leads'));
create policy lead_edit on public.lead for update to authenticated using (public.has_area('leads')) with check (public.has_area('leads'));
create policy lead_delete on public.lead for delete to authenticated using (public.is_admin());

create policy lead_note_read on public.lead_note for select to authenticated using (public.has_area('leads'));
create policy lead_note_add on public.lead_note for insert to authenticated with check (public.has_area('leads') and author = auth.uid());

create policy income_admin on public.income for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy biz_log_read on public.biz_log for select to authenticated using (public.has_area('activity'));

create policy biz_setting_read on public.biz_setting for select to authenticated using (
  public.is_admin() or (key = 'goals' and public.has_area('leads','analytics','alerts')) or (key = 'alert_rules' and public.has_area('alerts')) or (key = 'seo' and public.has_area('seo')));
create policy biz_setting_admin on public.biz_setting for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy biz_setting_rules_add on public.biz_setting for insert to authenticated with check ((key = 'alert_rules' and public.has_area('alerts')) or (key = 'seo' and public.has_area('seo')));
create policy biz_setting_rules_edit on public.biz_setting for update to authenticated
  using ((key = 'alert_rules' and public.has_area('alerts')) or (key = 'seo' and public.has_area('seo')))
  with check ((key = 'alert_rules' and public.has_area('alerts')) or (key = 'seo' and public.has_area('seo')));

revoke all on public.team_access, public.biz_setting, public.lead, public.lead_note, public.income, public.biz_log from anon;
revoke insert, update, delete, truncate on public.biz_log from authenticated;
