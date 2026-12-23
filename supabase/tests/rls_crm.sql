-- Tests for the CRM and SEO tables. Rolled back. Prints 'crm tests passed'.
begin;
insert into auth.users (id, email, instance_id, aud, role) values
  ('00000000-0000-0000-0000-0000000000c1','c1@test.dev','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
  ('00000000-0000-0000-0000-0000000000c2','c2@test.dev','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
update public.app_user set is_admin = true where id = '00000000-0000-0000-0000-0000000000c1';

do $$
declare n int; ok boolean; r record; v uuid;
  form jsonb := '[{"firstName":"Ana","email":"Ana@Test.dev","source":"website","form":"guide","externalKey":"k1","summary":"Guide"}]';
begin
  -- Website forms: created once, a repeat is skipped, a second form updates the same person without overwriting.
  select * into r from public.crm_ingest(form); assert r.created = 1, 'first form creates a lead';
  select * into r from public.crm_ingest(form); assert r.skipped = 1 and r.created = 0, 'same delivery twice is a no-op';
  update public.crm_lead set phone = '+34 600' where email = 'ana@test.dev';
  select * into r from public.crm_ingest('[{"firstName":"X","email":"ana@test.dev","phone":"+1 999","source":"website","form":"onboarding","quizScore":82,"externalKey":"k2"}]');
  assert r.updated = 1, 'known email updates';
  select * into r from public.crm_lead where email = 'ana@test.dev';
  assert r.first_name = 'Ana' and r.phone = '+34 600' and r.quiz_score = 82, 'keeps what we had, adds the quiz score';
  v := r.id;

  -- Verdicts
  assert public.crm_bant_verdict(2,2,2,1,3000) = 'send_proposal', '7 sends';
  assert public.crm_bant_verdict(2,2,1,1,5000) = 'fix_weak', '6 fixes';
  assert public.crm_bant_verdict(1,1,1,1,5000) = 'no_proposal', '4 stops';
  assert public.crm_bant_verdict(0,2,2,2,5000) = 'no_proposal', 'zero need stops';
  assert public.crm_bant_verdict(2,2,2,2,2999) = 'no_proposal', 'small client value stops';
  assert public.crm_bant_verdict(2,2,null,2,5000) = 'incomplete', 'blank is not zero';
  assert public.crm_bant_verdict(2,2,2,2,null) = 'send_proposal', 'an unknown client value does not block';

  -- Admin
  set local role authenticated;
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}',true);
  ok := false; begin update public.crm_lead set stage = 'proposal' where id = v; exception when check_violation then ok := true; end;
  assert ok, 'proposal is locked without BANT';
  update public.crm_lead set bant_need = 2, bant_authority = 2, bant_timeline = 2, bant_budget = 1, client_value = 8000, stage = 'proposal' where id = v;
  update public.crm_lead set stage = 'won' where id = v;
  select count(*) into n from public.crm_activity where lead_id = v and kind = 'stage' and actor = '00000000-0000-0000-0000-0000000000c1'; assert n = 2, 'stage changes are logged with the actor';
  select count(*) into n from public.crm_lead where id = v and won_at is not null; assert n = 1, 'won date set';
  insert into public.crm_activity (lead_id, actor, kind, body) values (v, '00000000-0000-0000-0000-0000000000c1', 'note', 'hi');
  ok := false; begin insert into public.crm_activity (lead_id, actor, kind) values (v, '00000000-0000-0000-0000-0000000000c1', 'form'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'cannot forge a form';
  ok := false; begin perform public.crm_ingest(form); exception when insufficient_privilege then ok := true; end;
  assert ok, 'ingest is server only';

  -- Override with a reason
  insert into public.crm_lead (first_name) values ('Bo') returning id into v;
  update public.crm_lead set stage = 'proposal', bant_override_reason = 'Old client, known budget' where id = v;

  -- Everyone else sees nothing and changes nothing
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}',true);
  select count(*) into n from public.crm_lead; assert n = 0, 'non-admin sees no leads';
  select count(*) into n from public.crm_activity; assert n = 0, 'non-admin sees no activity';
  ok := false; begin insert into public.crm_lead (first_name) values ('Evil'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'non-admin cannot add a lead';
  ok := false; begin insert into public.seo_run (site, score, pages) values ('https://x.com', 1, '[]'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'non-admin cannot add an SEO run';
  delete from public.crm_lead; get diagnostics n = row_count; assert n = 0, 'non-admin deletes nothing';
  reset role;

  -- Erasing a person removes their history too
  delete from public.crm_lead where email = 'ana@test.dev';
  select count(*) into n from public.crm_activity where external_key in ('k1','k2'); assert n = 0, 'history goes with the lead';
end $$;
rollback;
select 'crm tests passed' as result;
