-- Nexora: reference data (features, roles, permissions). Idempotent.

insert into features (key, name, description) values
  ('wishlist',        'Wishlist',        'Users can save items to a personal wishlist tab.'),
  ('item_pricing',    'Pricing & stock', 'Items carry a price and a stock level.'),
  ('task_assignment', 'Task assignment', 'Items can be assigned to a teammate with a status workflow.'),
  ('reports',         'Reports',         'Analytics tab with company-wide insights.')
on conflict (key) do update set name = excluded.name, description = excluded.description;

insert into roles (key, name, scope, rank, description) values
  ('super_admin', 'Super Admin',        'platform', 400, 'Full control of the platform and every company.'),
  ('org_admin',   'Organization Admin', 'platform', 300, 'Operates every company: users, items, branding and features.'),
  ('user_admin',  'User Admin',         'company',  200, 'Manages users, employees and data of one company.'),
  ('user',        'User',               'company',  100, 'Uses the features their company and role allow.')
on conflict (key) do update set name = excluded.name, scope = excluded.scope, rank = excluded.rank,
  description = excluded.description;

insert into permissions (key, description, feature_key) values
  ('dashboard.read',          'View the home dashboard',                    null),
  ('items.read',              'View company items',                         null),
  ('items.create',            'Create company items',                       null),
  ('items.update.own',        'Edit items you created or that are assigned to you', null),
  ('items.update.any',        'Edit any company item',                      null),
  ('items.delete',            'Delete company items',                       null),
  ('items.assign',            'Assign items to teammates',                  'task_assignment'),
  ('wishlist.use',            'Use the personal wishlist',                  'wishlist'),
  ('reports.read',            'View company reports',                       'reports'),
  ('users.read',              'View company users',                         null),
  ('users.manage',            'Create, edit and deactivate company users',  null),
  ('employees.read',          'View employee records',                      null),
  ('employees.manage',        'Create and edit employee records',           null),
  ('departments.manage',      'Create and remove departments',              null),
  ('company.profile.update',  'Edit company profile (tagline, labels)',     null),
  ('company.branding.update', 'Edit company logo and colours',              null),
  ('company.features.update', 'Switch company features on or off',          null),
  ('audit.read',              'View the audit log',                         null),
  ('companies.read_all',      'View and open every company',                null),
  ('companies.create',        'Create new companies',                       null),
  ('companies.status',        'Activate or deactivate companies',           null),
  ('platform_admins.manage',  'Create and manage platform administrators',  null)
on conflict (key) do update set description = excluded.description, feature_key = excluded.feature_key;

delete from role_permissions;

-- User
insert into role_permissions (role_key, permission_key)
select 'user', unnest(array[
  'dashboard.read', 'items.read', 'items.create', 'items.update.own', 'wishlist.use', 'reports.read'
]);

-- User Admin: everything a user has + management of their own company
insert into role_permissions (role_key, permission_key)
select 'user_admin', unnest(array[
  'dashboard.read', 'items.read', 'items.create', 'items.update.own', 'wishlist.use', 'reports.read',
  'items.update.any', 'items.delete', 'items.assign',
  'users.read', 'users.manage', 'employees.read', 'employees.manage', 'departments.manage',
  'company.profile.update', 'audit.read'
]);

-- Organization Admin: every company, operational control
insert into role_permissions (role_key, permission_key)
select 'org_admin', unnest(array[
  'dashboard.read', 'items.read', 'items.create', 'items.update.any', 'items.delete', 'items.assign',
  'reports.read', 'users.read', 'users.manage', 'employees.read', 'employees.manage', 'departments.manage',
  'company.profile.update', 'company.branding.update', 'company.features.update', 'audit.read',
  'companies.read_all'
]);

-- Super Admin: every permission except the personal wishlist (platform accounts have no wishlist)
insert into role_permissions (role_key, permission_key)
select 'super_admin', key from permissions where key not in ('wishlist.use', 'items.update.own');
