export const ROLES = [
  "OWNER",
  "ADMIN",
  "PM",
  "MENTOR",
  "PROFESSIONAL",
  "INTERN",
  "STUDENT",
  "CLIENT"
];

export const STAFF_ROLES = ["OWNER", "ADMIN", "PM", "MENTOR"];

const ROLE_PERMISSIONS = {
  OWNER: new Set([
    "users.read",
    "users.manage_admin",
    "users.manage_staff",
    "settings.read",
    "settings.write",
    "analytics.financial",
    "analytics.operational",
    "audit.read",
    "enquiries.read",
    "enquiries.quote",
    "enquiries.convert",
    "projects.read_all",
    "projects.manage",
    "projects.assign_mentor",
    "tasks.create",
    "tasks.assign",
    "tasks.review",
    "academy.evaluate",
    "internships.screen",
    "curriculum.manage"
  ]),
  ADMIN: new Set([
    "users.read",
    "users.manage_staff",
    "settings.read",
    "analytics.operational",
    "audit.read",
    "enquiries.read",
    "enquiries.quote",
    "enquiries.convert",
    "projects.read_all",
    "projects.manage",
    "projects.assign_mentor",
    "tasks.create",
    "tasks.assign",
    "tasks.review",
    "academy.evaluate",
    "internships.screen",
    "curriculum.manage"
  ]),
  PM: new Set([
    "enquiries.read",
    "enquiries.quote",
    "enquiries.convert",
    "projects.read_all",
    "projects.manage",
    "projects.assign_mentor",
    "tasks.create",
    "tasks.assign",
    "tasks.review"
  ]),
  MENTOR: new Set([
    "projects.read_assigned",
    "tasks.review",
    "academy.evaluate",
    "internships.screen"
  ]),
  PROFESSIONAL: new Set(["tasks.submit_own"]),
  INTERN: new Set(["courses.enroll", "tasks.submit_own"]),
  STUDENT: new Set(["courses.enroll", "tasks.submit_own"]),
  CLIENT: new Set(["enquiries.create", "enquiries.approve_own", "projects.read_own"])
};

export function hasPermission(user, permission) {
  if (!user || !user.role) return false;
  const perms = ROLE_PERMISSIONS[user.role];
  return Boolean(perms && perms.has(permission));
}

export function canAssignRole(actorRole, targetCurrentRole, nextRole) {
  if (!ROLES.includes(nextRole)) return { ok: false, reason: "Invalid role." };
  if (targetCurrentRole === "OWNER" || nextRole === "OWNER") {
    return { ok: false, reason: "OWNER role cannot be modified or transferred via user management." };
  }
  if (actorRole === "OWNER") {
    return { ok: true };
  }
  if (actorRole === "ADMIN") {
    if (targetCurrentRole === "ADMIN" || nextRole === "ADMIN") {
      return { ok: false, reason: "Only OWNER can create or modify ADMIN accounts." };
    }
    return { ok: true };
  }
  return { ok: false, reason: "Insufficient permissions to manage roles." };
}
