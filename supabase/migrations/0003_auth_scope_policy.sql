-- Allow the login flow ('auth' scope) to stamp last_login_at on platform admins.
drop policy if exists app_platform_admins on platform_admins;
create policy app_platform_admins on platform_admins for all to app_api
  using (app_is_platform() or current_setting('app.scope', true) = 'auth')
  with check (app_is_platform() or current_setting('app.scope', true) = 'auth');
