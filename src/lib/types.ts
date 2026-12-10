export type Branding = {
  logoUrl: string | null;
  logoMark: string | null;
  primary: string;
  secondary: string;
  accent: string;
  surface: string;
};

export type Company = {
  id: string;
  code: string;
  name: string;
  tagline: string | null;
  industry: string;
  supportEmail: string | null;
  itemLabel: { singular: string; plural: string };
  branding: Branding;
};

export type FeatureKey = 'wishlist' | 'item_pricing' | 'task_assignment' | 'reports';

export type RoleKey = 'super_admin' | 'org_admin' | 'user_admin' | 'user';

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  title: string | null;
  department: string | null;
  kind: 'company_user' | 'platform_admin';
  role: RoleKey;
  roleName: string;
};

export type Session = {
  user: SessionUser;
  company: Company;
  features: Partial<Record<FeatureKey, boolean>>;
  permissions: string[];
};

export type Tokens = { accessToken: string; accessTokenExpiresAt: number; refreshToken: string };

export type Item = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: 'low' | 'medium' | 'high' | null;
  price: number | null;
  stock: number | null;
  dueDate: string | null;
  imageUrl: string | null;
  attributes: Record<string, string | number | boolean>;
  category: { id: string; name: string } | null;
  assignee: { id: string; name: string } | null;
  wishlisted: boolean;
  createdBy: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
};

export type Page<T> = { data: T[]; nextCursor: string | null };
