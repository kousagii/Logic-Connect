-- Extend the allowed activities without deleting or rewriting existing attempts.
begin;
alter table public.challenge_attempts
  drop constraint if exists challenge_attempts_challenge_id_check;
alter table public.challenge_attempts
  add constraint challenge_attempts_challenge_id_check check (challenge_id in (
    'predict-and',
    'predict-or',
    'predict-not',
    'predict-xor',
    'predict-nand',
    'predict-nor',
    'predict-xnor',
    'predict-safety',
    'predict-backup',
    'predict-smart',
    'gate-and',
    'gate-or',
    'gate-xor',
    'gate-invert',
    'gate-not',
    'gate-nand',
    'gate-nor',
    'gate-xnor',
    'gate-quiet',
    'gate-backup',
    'connect-and',
    'connect-nand',
    'connect-quiet',
    'connect-or',
    'connect-not',
    'connect-xor',
    'connect-nor',
    'connect-xnor',
    'connect-backup',
    'connect-smart'
  ));
commit;
