-- The old pattern finder (ads-manager learn_patterns) is paused so it cannot retire what version 2 finds.
-- Video learning is paused until it can respect the order minimum (it picks by results, not by campaign totals).
select cron.alter_job((select jobid from cron.job where jobname = 'learn-patterns-daily'), active := false);
select cron.alter_job((select jobid from cron.job where jobname = 'learn-video-daily'), active := false);
select cron.unschedule('learn-patterns-v2-daily') where exists (select 1 from cron.job where jobname = 'learn-patterns-v2-daily');
select cron.schedule('learn-patterns-v2-daily', '20 3 * * *', $$select net.http_post(url:='https://oicqtpjjwmgsiluvkmpu.supabase.co/functions/v1/check-account-status', headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret',(select value from public.app_secrets where key='ads_cron_secret')), body:='{"action":"learn_patterns2"}'::jsonb, timeout_milliseconds:=120000)$$);
