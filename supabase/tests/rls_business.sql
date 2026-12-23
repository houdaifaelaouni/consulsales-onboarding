-- Tests for the business dashboard. Rolled back. Prints 'business tests passed'.
begin;
insert into auth.users (id, email, instance_id, aud, role) select ('00000000-0000-0000-0000-0000000000' || x)::uuid, x || '@biz.dev', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'
  from unnest(array['f1','f2','f3','f4']) x; -- f1 admin, f2 seller, f3 client, f4 analyst
update public.app_user set is_admin = true where id = '00000000-0000-0000-0000-0000000000f1';
insert into public.team_access (user_id, job, areas) values ('00000000-0000-0000-0000-0000000000f2','bdr','{leads}'), ('00000000-0000-0000-0000-0000000000f4','custom','{analytics}');

do $$
declare ok boolean; msg text; n int; r record; a uuid;
begin
  select * into r from public.lead_ingest('[{"first_name":"Ana","email":"ana@biz.dev","external_key":"k1"},{"first_name":"Ana","email":"ana@biz.dev","phone":"+34 600","external_key":"k2"},{"first_name":"Ana","email":"ana@biz.dev","external_key":"k2"}]');
  assert r.created = 1 and r.updated = 1 and r.skipped = 1, 'one lead per email, each form once';
  insert into public.income (label, kind, amount_cents, due_on) values ('x','seat',100,'2026-12-01');
  insert into public.biz_setting values ('costs','{}'), ('goals','{"minClientValueCents":300000}');

  set local role authenticated;
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}',true);
  select id into a from public.lead where email = 'ana@biz.dev';
  assert a is not null, 'seller sees leads';
  begin update public.lead set stage = 's1' where id = a; ok := false; exception when others then ok := sqlerrm = 'lead_gate'; end; assert ok, 'S1 needs the four gate fields';
  update public.lead set revenue_band = '10k_30k', channel = 'referrals', client_value_cents = 500000, approves_48h = true, stage = 's1' where id = a;
  select * into r from public.lead where id = a; assert r.answered_at is not null and r.reached = 1, 'moving on counts as answered';
  begin update public.lead set stage = 's3' where id = a; ok := false; exception when others then ok := sqlerrm = 'lead_bant'; end; assert ok, 'terms are locked without a BANT score';
  update public.lead set need = 2, authority = 0, timeline = 2, budget = 2 where id = a;
  begin update public.lead set stage = 's3' where id = a; ok := false; exception when others then ok := sqlerrm = 'lead_bant'; end; assert ok, '0 on authority blocks';
  update public.lead set authority = 1, client_value_cents = 299999 where id = a;
  begin update public.lead set stage = 's3' where id = a; ok := false; exception when others then ok := sqlerrm = 'lead_bant'; end; assert ok, 'a small client value blocks';
  update public.lead set client_value_cents = 300000, stage = 's3' where id = a;
  begin update public.lead set stage = 's4' where id = a; ok := false; exception when others then ok := sqlerrm = 'lead_tier'; end; assert ok, 'a win needs a tier and value';
  begin update public.lead set qso = 'accepted', qie_flags = '{no_48h}' where id = a; ok := false; exception when check_violation then ok := true; end; assert ok, 'accepted means no flags';
  update public.lead set qso = 'qie', qie_flags = '{no_48h}' where id = a;
  begin update public.lead set stage = 's4', tier = 'tier_2_core', value_cents = 300000 where id = a; ok := false; exception when others then ok := sqlerrm = 'lead_qie'; end; assert ok, 'a QIE cannot be won';
  update public.lead set qso = 'accepted', qie_flags = '{}', stage = 's4', tier = 'tier_2_core', value_cents = 300000 where id = a;
  select * into r from public.lead where id = a; assert r.won_at is not null and r.reached = 4, 'win is stamped';
  begin update public.lead set stage = 'lost' where id = a; ok := false; exception when check_violation then ok := true; end; assert ok, 'lost needs a reason';
  update public.lead set stage = 'lost', lost_reason = 'Price', reached = 0 where id = a;
  select * into r from public.lead where id = a; assert r.reached = 4 and r.won_at is null, 'the furthest stage is kept and cannot be edited';
  insert into public.lead_note (lead_id, body) values (a, 'hello');
  delete from public.lead where id = a; get diagnostics n = row_count; assert n = 0, 'only an admin deletes';
  select count(*) into n from public.income; assert n = 0, 'seller sees no money';
  select count(*) into n from public.biz_log; assert n = 0, 'seller sees no log';
  select count(*) into n from public.biz_setting; assert n = 1, 'seller sees goals, not costs';
  update public.team_access set areas = '{leads,activity}'; get diagnostics n = row_count; assert n = 0, 'nobody widens their own access';
  begin perform public.lead_ingest('[]'); ok := false; exception when insufficient_privilege then ok := true; end; assert ok, 'ingest is server only';

  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000f4","role":"authenticated"}',true);
  select count(*) into n from public.lead; assert n = 1, 'analyst reads leads';
  update public.lead set company = 'x'; get diagnostics n = row_count; assert n = 0, 'analyst cannot edit';
  select count(*) into n from public.lead_note; assert n = 0, 'analyst reads no notes';

  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000f3","role":"authenticated"}',true);
  select (select count(*) from public.lead) + (select count(*) from public.biz_setting) + (select count(*) from public.team_access) + (select count(*) from public.team_members()) into n;
  assert n = 0, 'a client sees nothing at all';
  begin insert into public.lead (first_name) values ('x'); ok := false; exception when insufficient_privilege then ok := true; end; assert ok, 'a client cannot add leads';

  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}',true);
  select count(*) into n from public.biz_log where detail::text like '%ana@%'; assert n = 0, 'the log holds no personal data';
  begin delete from public.biz_log; ok := false; exception when insufficient_privilege then ok := true; end; assert ok, 'the log cannot be rewritten';
  delete from public.lead where id = a; get diagnostics n = row_count; assert n = 1, 'admin deletes';
end $$;
rollback;
select 'business tests passed';
