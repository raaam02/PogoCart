export const ROLES = ["customer", "support", "orders", "catalog", "manager", "owner"] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  "dashboard:read", "products:read", "products:write", "orders:read", "orders:write",
  "customers:read", "team:write", "activity:read", "setup:read",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const GRANTS: Record<Role, readonly Permission[]> = {
  customer: [],
  support: ["products:read", "orders:read", "customers:read"],
  orders: ["products:read", "orders:read", "orders:write", "customers:read"],
  catalog: ["products:read", "products:write"],
  manager: ["dashboard:read", "products:read", "products:write", "orders:read", "orders:write", "customers:read", "activity:read"],
  owner: PERMISSIONS,
};

export const ROLE_INFO: Record<Role, { label: string; summary: string }> = {
  customer: { label: "Customer", summary: "No admin access" },
  support: { label: "Support", summary: "View orders, products and customers" },
  orders: { label: "Order staff", summary: "Ship, deliver and cancel orders" },
  catalog: { label: "Catalogue editor", summary: "Add and edit products" },
  manager: { label: "Manager", summary: "Everything except team and setup" },
  owner: { label: "Owner", summary: "Full access" },
};

export const can = (role: Role, permission: Permission) => GRANTS[role].includes(permission);
export const isStaff = (role: Role) => role !== "customer";
