create or replace function public.invoke_send_push()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  fn_url text := current_setting('app.send_push_url', true);
  fn_key text := current_setting('app.send_push_key', true);
begin
  if fn_url is not null and fn_url <> '' and fn_key is not null and fn_key <> '' then
    perform net.http_post(
      url := fn_url,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || fn_key,
        'x-send-push-secret', fn_key
      ),
      body := jsonb_build_object('notification', to_jsonb(new))
    );
  end if;
  return new;
end; $$;
