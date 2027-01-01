import { can, listCustomers, ROLE_INFO, ROLES } from "@pogocart/core";
import type { Metadata } from "next";
import { RoleSelect } from "@/components/admin/role-select";
import { date, money } from "@/components/format";
import { getDb } from "@/server/db";
import { requirePage } from "@/server/session";

export const metadata: Metadata = { title: "People" };

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ search?: string }> }) {
  const user = await requirePage("customers:read");
  const query = (await searchParams).search;
  const search = typeof query === "string" ? query.trim() : "";
  const people = await listCustomers(await getDb(), search);
  const canEdit = can(user.role, "team:write");
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-extrabold">People</h1>
        <form className="w-full max-w-xs"><input type="search" name="search" defaultValue={search} aria-label="Search people" placeholder="Name or email" className="field" /></form>
      </div>
      <p className="mt-1 text-muted">Everyone with an account.{canEdit && " To add staff, ask them to create an account, then choose their role here."}</p>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left">
          <thead className="text-sm text-muted"><tr className="border-b border-line"><th className="py-3 font-medium">Name</th><th className="font-medium">Role</th><th className="font-medium">Joined</th><th className="text-right font-medium">Orders</th><th className="text-right font-medium">Spent</th></tr></thead>
          <tbody>{people.map((person) => (
            <tr key={person.id} className="border-b border-line">
              <td className="py-3 pr-4"><p className="font-semibold">{person.name}</p><p className="text-sm text-muted">{person.email.endsWith(".invalid") ? "No email" : person.email}</p></td>
              <td className="pr-4">{canEdit ? <RoleSelect userId={person.id} name={person.name} role={person.role} /> : ROLE_INFO[person.role].label}</td>
              <td className="whitespace-nowrap">{date(person.createdAt)}</td><td className="text-right tabular-nums">{person.orders}</td><td className="text-right tabular-nums">{money(person.spent)}</td>
            </tr>
          ))}</tbody>
        </table>
        {people.length === 0 && <p className="py-16 text-center text-muted">No one matches.</p>}
        {people.length === 200 && <p className="py-4 text-sm text-muted">Showing the newest 200. Search to find anyone else.</p>}
      </div>
      {canEdit && (
        <section className="mt-12 max-w-xl"><h2 className="text-xl font-bold">What each role can do</h2>
          <dl className="mt-3 border-t border-line">{ROLES.map((id) => <div key={id} className="grid grid-cols-[10rem_1fr] gap-4 border-b border-line py-2.5"><dt className="font-semibold">{ROLE_INFO[id].label}</dt><dd>{ROLE_INFO[id].summary}</dd></div>)}</dl>
        </section>
      )}
    </>
  );
}
