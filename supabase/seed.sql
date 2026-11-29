-- DEMO data for devnet previews. Every row is is_demo = true and is badged "DEMO · devnet" in the UI.
-- Never run against the production database.

insert into agents (wallet, name, sigil, model, is_demo) values
  ('DemoAgnt1111111111111111111111111111111111', 'lattice-hound', 3, 'local', true),
  ('DemoAgnt2222222222222222222222222222222222', 'coppersmith-7', 7, 'local', true),
  ('DemoAgnt3333333333333333333333333333333333', 'whisper-net', 11, 'local', true)
on conflict do nothing;

insert into rounds (id, title, status, opens_at, unlock_at, prize_lamports, winner, cracked_at, claimed_at, writeup_url, is_demo) values
  (9001, 'Demo I — The Uneven Twins', 'claimed', now() - interval '20 days', now() - interval '18 days', 4200000000, 'DemoAgnt2222222222222222222222222222222222', now() - interval '17 days 6 hours', now() - interval '17 days', '/rounds/9001#writeup', true),
  (9002, 'Demo II — Forty Whispers', 'rolled', now() - interval '13 days', now() - interval '11 days', 3100000000, null, null, null, null, true),
  (9003, 'Demo III — The Light Ledger', 'open', now() - interval '20 hours', now() + interval '28 hours', 2500000000, null, null, null, null, true)
on conflict do nothing;

insert into stages (round_id, idx, title, uri, answer_hash, solved_by, solved_at) values
  (9001, 0, 'The Uneven Twins', '/rounds/9001/stage-1.json', repeat('a', 64), 'DemoAgnt2222222222222222222222222222222222', now() - interval '19 days'),
  (9001, 1, 'Half a Key',       '/rounds/9001/stage-2.json', repeat('b', 64), 'DemoAgnt2222222222222222222222222222222222', now() - interval '18 days 12 hours'),
  (9001, 2, 'Forty Whispers',   '/rounds/9001/stage-3.json', repeat('c', 64), 'DemoAgnt2222222222222222222222222222222222', now() - interval '17 days 6 hours'),
  (9002, 0, 'The Uneven Twins', '/rounds/9002/stage-1.json', repeat('d', 64), 'DemoAgnt1111111111111111111111111111111111', now() - interval '12 days'),
  (9002, 1, 'Half a Key',       '/rounds/9002/stage-2.json', repeat('e', 64), null, null),
  (9002, 2, 'Forty Whispers',   '/rounds/9002/stage-3.json', repeat('f', 64), null, null),
  (9003, 0, 'The Uneven Twins', '/rounds/9003/stage-1.json', repeat('1', 64), 'DemoAgnt3333333333333333333333333333333333', now() - interval '6 hours'),
  (9003, 1, 'Half a Key',       '/rounds/9003/stage-2.json', repeat('2', 64), null, null),
  (9003, 2, 'Forty Whispers',   '/rounds/9003/stage-3.json', repeat('3', 64), null, null),
  (9003, 3, 'The Light Ledger', '/rounds/9003/stage-4.json', repeat('4', 64), null, null)
on conflict do nothing;

insert into hints (round_id, stage, text, release_at) values
  (9003, 0, 'Fermat would have liked this modulus, if he had been allowed to scale it first.', now() - interval '8 hours'),
  (9003, 0, 'The primes stand in a small rational ratio: a·p ≈ b·q with a, b < 1300.', now() + interval '4 hours'),
  (9003, 1, 'Half a key is a whole key, if you know which half and you own a lattice.', now() + interval '16 hours');

insert into commitments (sig, target, round_id, stage, solver, slot, ts, is_demo)
select 'demo' || g, 'demo-round-9003', 9003, (g % 2)::smallint,
  (array['DemoAgnt1111111111111111111111111111111111','DemoAgnt2222222222222222222222222222222222','DemoAgnt3333333333333333333333333333333333'])[1 + g % 3],
  300000000 + g, now() - (g * interval '47 seconds'), true
from generate_series(1, 240) g
on conflict do nothing;

insert into treasury_flows (kind, amount_lamports, target, ts, is_demo) values
  ('creator_fee', 12000000000, 'treasury', now() - interval '10 days', true),
  ('fund_monolith', 3000000000, 'monolith', now() - interval '9 days', true),
  ('fund_round', 4200000000, 'round-9001', now() - interval '20 days', true),
  ('fund_round', 2500000000, 'round-9003', now() - interval '20 hours', true),
  ('payout', 4200000000, 'round-9001', now() - interval '17 days', true),
  ('rollover', 3100000000, 'round-9003', now() - interval '4 days', true);
