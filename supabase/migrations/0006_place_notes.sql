-- 0006: the place-notes question type (docs/question-payloads.md 2.14).
-- Additive and idempotent: safe to run twice; changes no existing row.
-- After it is applied, move 'place-notes' from PENDING_DB_QUESTION_TYPES to DB_QUESTION_TYPES in src/sync/wire.ts
-- (until then the app keeps those attempts on the device and syncs everything else, as it did for the 0003 types).
alter type public.question_type add value if not exists 'place-notes';
