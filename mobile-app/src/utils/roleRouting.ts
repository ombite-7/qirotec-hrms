export type UserRole =
  | 'admin'
  | 'manager'
  | 'hr'
  | 'leader'
  | 'team_lead'
  | 'tech_lead'
  | 'employee';

export interface RoleRoutingInput {
  role?: string;
  position?: string;
}

const normalizeValue = (value?: string): string =>
  String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');

export const isLeaderRole = ({ role, position }: RoleRoutingInput = {}): boolean => {
  const normalizedRole = normalizeValue(role);
  const normalizedPosition = normalizeValue(position);
  return (
    normalizedRole === 'leader' ||
    normalizedRole === 'team_lead' ||
    normalizedRole === 'tech_lead' ||
    normalizedPosition === 'team_lead' ||
    normalizedPosition === 'tech_lead'
  );
};

export const getDashboardRoute = ({ role, position }: RoleRoutingInput = {}): string => {
  const normalizedRole = normalizeValue(role);
  if (isLeaderRole({ role, position })) {
    return '/leader-dashboard';
  }
  const routeMap: Record<string, string> = {
    admin: '/admin-dashboard',
    manager: '/manager-dashboard',
    employee: '/employee-dashboard',
    hr: '/hr-dashboard',
  };
  return routeMap[normalizedRole] || '/';
};

export const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  manager: 'Manager',
  employee: 'Employee',
  hr: 'HR Manager',
  leader: 'Project Leader',
  team_lead: 'Team Lead',
  tech_lead: 'Tech Lead',
};

export const formatRoleLabel = (role?: string): string => {
  const key = normalizeValue(role);
  if (ROLE_LABELS[key]) {
    return ROLE_LABELS[key];
  }
  return String(role || '')
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, letter => letter.toUpperCase());
};
