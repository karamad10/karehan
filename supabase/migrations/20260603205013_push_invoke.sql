create extension if not exists pg_net;

create or replace function public.invoke_send_push()
returns trigger language plpgsql security definer set search_path = public as $$
declare fn_url text := current_setting('app.send_push_url', true);
begin
  if fn_url is not null and fn_url <> '' then
    perform net.http_post(
      url := fn_url,
      headers := jsonb_build_object('Content-Type','application/json',
                 'Authorization','Bearer ' || coalesce(current_setting('app.send_push_key', true), '')),
      body := jsonb_build_object('notification', to_jsonb(new))
    );
  end if;
  return new;
end; $$;
create trigger notifications_invoke_push
  after insert on public.notifications for each row execute function public.invoke_send_push();
