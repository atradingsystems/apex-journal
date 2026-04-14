-- Apex Journal Database Schema
-- Run this in Supabase SQL Editor

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Profiles table (extends Supabase auth.users)
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text,
  full_name text,
  created_at timestamp with time zone default timezone('utc', now())
);

-- Trades table
create table public.trades (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users on delete cascade not null,
  date date not null,
  instrument text not null,
  direction text check (direction in ('LONG', 'SHORT')) not null,
  entry numeric not null default 0,
  exit numeric not null default 0,
  stop numeric default 0,
  target numeric default 0,
  quantity numeric not null default 1,
  pnl numeric not null default 0,
  commission numeric default 0,
  net_pnl numeric not null default 0,
  rr numeric default 0,
  result text check (result in ('WIN', 'LOSS', 'BE')) not null,
  setup text default '',
  notes text default '',
  created_at timestamp with time zone default timezone('utc', now())
);

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.trades enable row level security;

-- Profiles policies
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Trades policies
create policy "Users can view own trades"
  on public.trades for select
  using (auth.uid() = user_id);

create policy "Users can insert own trades"
  on public.trades for insert
  with check (auth.uid() = user_id);

create policy "Users can update own trades"
  on public.trades for update
  using (auth.uid() = user_id);

create policy "Users can delete own trades"
  on public.trades for delete
  using (auth.uid() = user_id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
