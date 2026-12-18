-- ============================================================================
-- SETUP SUPABASE UNTUK GALERI FEED INSTAGRAM PORTFOLIO
-- Jalankan seluruh script ini di: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Buat tabel instagram_feeds
create table if not exists public.instagram_feeds (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  category text not null default 'Desain Grafis',
  caption text,
  image_url text not null,
  instagram_url text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Beri akses Data API (penting jika "Grant API access to new tables automatically" tidak dicentang)
grant usage on schema public to anon, authenticated;
grant select on table public.instagram_feeds to anon;
grant select, insert, delete on table public.instagram_feeds to authenticated;

-- 3. Aktifkan Row Level Security (RLS)
alter table public.instagram_feeds enable row level security;

-- Semua pengunjung portfolio bisa melihat feed
create policy "Public can view instagram_feeds"
  on public.instagram_feeds
  for select
  using (true);

-- Hanya admin yang sudah login (Supabase Auth) yang bisa menambah feed
create policy "Authenticated admin can insert instagram_feeds"
  on public.instagram_feeds
  for insert
  to authenticated
  with check (true);

-- Hanya admin yang sudah login yang bisa menghapus feed
create policy "Authenticated admin can delete instagram_feeds"
  on public.instagram_feeds
  for delete
  to authenticated
  using (true);

-- 3. Buat Storage Bucket 'instagram-feeds' (Public agar gambar bisa tampil di web)
insert into storage.buckets (id, name, public)
values ('instagram-feeds', 'instagram-feeds', true)
on conflict (id) do nothing;

-- Semua orang bisa melihat gambar di bucket instagram-feeds
create policy "Public can view feed images"
  on storage.objects
  for select
  using (bucket_id = 'instagram-feeds');

-- Hanya admin yang login yang bisa upload gambar
create policy "Authenticated admin can upload feed images"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'instagram-feeds');

-- Hanya admin yang login yang bisa hapus gambar
create policy "Authenticated admin can delete feed images"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'instagram-feeds');
