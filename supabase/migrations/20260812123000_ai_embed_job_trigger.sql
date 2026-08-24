-- Keep jobs.embedding fresh: fire the ai-embed-job Edge Function whenever a job
-- is created or its title/description changes. Mirrors invoke_send_push — a
-- no-op when app.ai_embed_url isn't configured (local dev, tests).
create or replace function public.invoke_ai_embed_job()
returns trigger
language plpgsql
security definer
set search_path = public as $$
declare
  fn_url text := current_setting('app.ai_embed_url', true);
  fn_key text := current_setting('app.ai_embed_key', true);
begin
  if fn_url is null or fn_url = '' then
    return new;
  end if;
  perform net.http_post(
    url := fn_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-ai-embed-secret', coalesce(fn_key, '')),
    body := jsonb_build_object('jobId', new.id)
  );
  return new;
end; $$;

drop trigger if exists jobs_invoke_embed on public.jobs;
create trigger jobs_invoke_embed
  after insert or update of title, description on public.jobs
  for each row execute function public.invoke_ai_embed_job();
