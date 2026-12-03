-- Welcome email goes out within minutes of sign-up: a light sweep every 5 minutes that only looks at
-- people who signed up in the last few hours. The daily lifecycle job still covers everything else
-- (same dedupe key, so nobody gets two welcomes).
select cron.unschedule('welcome-email-sweep') where exists (select 1 from cron.job where jobname='welcome-email-sweep');
select cron.schedule('welcome-email-sweep', '*/5 * * * *', $$select net.http_post(url:='https://oicqtpjjwmgsiluvkmpu.supabase.co/functions/v1/send-company-invite', headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret',(select value from public.app_secrets where key='ads_cron_secret')), body:='{"action":"lifecycle","welcome_only":true}'::jsonb, timeout_milliseconds:=60000)$$);
