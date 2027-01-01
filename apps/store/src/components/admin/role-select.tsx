"use client";

import { ROLE_INFO, ROLES, type Role } from "@pogocart/core/permissions";
import { useState, useTransition } from "react";
import { setRole, type ActionResult } from "@/app/admin/actions";

export function RoleSelect({ userId, name, role }: { userId: string; name: string; role: Role }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult>({});
  return (
    <>
      <select aria-label={`Role for ${name}`} value={role} disabled={pending} onChange={(e) => { const next = e.target.value as Role; start(async () => setResult(await setRole(userId, next))); }} className="field max-w-48">
        {ROLES.map((id) => <option key={id} value={id}>{ROLE_INFO[id].label}</option>)}
      </select>
      <span role="status" className={`block text-sm ${result.error ? "text-danger" : "text-good"}`}>{result.error ?? result.message}</span>
    </>
  );
}
