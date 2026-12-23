const normalizeValue = (value) => String(value || "")
  .trim()
  .toLowerCase()
  .replace(/[\s-]+/g, "_");

export const isLeaderRole = ({ role, position } = {}) => {
  const normalizedRole = normalizeValue(role);
  const normalizedPosition = normalizeValue(position);
  return normalizedRole === "leader"
    || normalizedRole === "team_lead"
    || normalizedRole === "tech_lead"
    || normalizedPosition === "team_lead"
    || normalizedPosition === "tech_lead";
};

export const getDashboardRoute = ({ role, position } = {}) => {
  const normalizedRole = normalizeValue(role);
  if (isLeaderRole({ role, position })) return "/leader-dashboard";
  return {
    admin: "/admin-dashboard",
    manager: "/manager-dashboard",
    employee: "/employee-dashboard",
    hr: "/hr-dashboard",
  }[normalizedRole] || "/";
};
