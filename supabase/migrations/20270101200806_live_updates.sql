-- T15: tells browsers when an auction changes (R4). Only this table is announced:
-- every change to a team, player, lot or bid also updates the auction's version.
-- Realtime follows the read policies, so drafts are announced to admins only.
alter publication supabase_realtime add table public.auctions;
