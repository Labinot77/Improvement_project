-- Reminder delivery: secrets in Vault, and the send-reminders Edge Function run every minute.
--
-- Vault holds (created once, outside this file, so no secret is ever in the repo):
--   reminders_cron_secret  shared between the schedule below and the function
--   push_vapid_public / push_vapid_private / push_vapid_subject  the Web Push key pair and contact
-- The function reads them through reminders_config(), which only the service role may call.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function public.reminders_config()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'cron_secret', (select decrypted_secret from vault.decrypted_secrets where name = 'reminders_cron_secret'),
    'vapid_public', (select decrypted_secret from vault.decrypted_secrets where name = 'push_vapid_public'),
    'vapid_private', (select decrypted_secret from vault.decrypted_secrets where name = 'push_vapid_private'),
    'vapid_subject', (select decrypted_secret from vault.decrypted_secrets where name = 'push_vapid_subject')
  );
$$;
revoke execute on function public.reminders_config() from public, anon, authenticated;
grant execute on function public.reminders_config() to service_role;

select cron.unschedule('send-reminders') where exists (select 1 from cron.job where jobname = 'send-reminders');
select cron.schedule(
  'send-reminders',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://rbcjnnrbrghyjqgafsdm.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'reminders_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);
