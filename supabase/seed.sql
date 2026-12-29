-- Sample data for local development. Everything here is invented.
-- The repository is public: never add real people, teams or results.

insert into public.auctions
  (name, sport, status, budget, min_squad, max_squad, min_base_price, increment)
values
  ('Sample Football Auction', 'football', 'draft', 10000, 5, 8, 500, 100),
  ('Sample Cricket Auction', 'cricket', 'ended', 20000, 11, 15, 500, 200);
