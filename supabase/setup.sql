-- Run ONCE in the Supabase SQL editor after `npm run db:migrate`.
-- 1) Private bucket for uploaded documents (PDF statements), 10 MB per file.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760, array['application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2) Storage policies: each user may only touch objects under their own "<user id>/" folder.
drop policy if exists "documents_select_own" on storage.objects;
create policy "documents_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "documents_insert_own" on storage.objects;
create policy "documents_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "documents_update_own" on storage.objects;
create policy "documents_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "documents_delete_own" on storage.objects;
create policy "documents_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);

-- 3) The app talks to Postgres through Drizzle with the postgres role (bypasses RLS), but the
--    public anon key could otherwise read these tables through the auto-generated REST API.
--    Enabling RLS with no policies closes that door completely.
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.bills enable row level security;
alter table public.credit_cards enable row level security;
alter table public.credit_card_statements enable row level security;
alter table public.credit_card_payments enable row level security;
alter table public.documents enable row level security;
alter table public.loans enable row level security;
alter table public.loan_installments enable row level security;
alter table public.committees enable row level security;
alter table public.committee_payments enable row level security;
alter table public.savings_goals enable row level security;
alter table public.savings_contributions enable row level security;
