"use client";

import { LockKeyhole } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { checkout, type CheckoutState } from "@/app/(shop)/actions";

interface Props {
  countries: { code: string; name: string }[];
  payments: { id: string; label: string; note: string }[];
  defaults: { email: string; name: string };
}

export function CheckoutForm({ countries, payments, defaults }: Props) {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(checkout, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.fields) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, className = "") => {
    const error = state.fields?.[name];
    return (
      <label className={`block font-medium ${className}`}>
        {label}
        <input name={name} required defaultValue={state.values?.[name] ?? defaults[name as keyof typeof defaults] ?? ""} aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-error` : undefined} className="field mt-1 font-normal" {...props} />
        {error && <span id={`${name}-error`} className="mt-1 block text-sm font-normal text-danger">{error}</span>}
      </label>
    );
  };

  return (
    <form ref={form} action={action} className="grid gap-10">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 font-display text-2xl font-bold">Contact</legend>
        {field("email", "Email", { type: "email", autoComplete: "email" })}
        {field("phone", "Phone", { type: "tel", autoComplete: "tel" })}
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-6">
        <legend className="mb-4 font-display text-2xl font-bold">Delivery</legend>
        {field("name", "Full name", { autoComplete: "name" }, "sm:col-span-6")}
        {field("line1", "Street address", { autoComplete: "address-line1" }, "sm:col-span-6")}
        {field("line2", "Apartment, floor (optional)", { autoComplete: "address-line2", required: false }, "sm:col-span-6")}
        {field("city", "City", { autoComplete: "address-level2" }, "sm:col-span-2")}
        {field("region", "State or region", { autoComplete: "address-level1", required: false }, "sm:col-span-2")}
        {field("postalCode", "Postal code", { autoComplete: "postal-code", required: false }, "sm:col-span-2")}
        <label className="block font-medium sm:col-span-6">Country
          <select key={state.values?.country} name="country" defaultValue={state.values?.country ?? countries[0]?.code} autoComplete="country" className="field mt-1 font-normal">
            {countries.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
          </select>
        </label>
      </fieldset>
      <fieldset>
        <legend className="mb-4 font-display text-2xl font-bold">Payment</legend>
        {payments.length === 0 && <p className="rounded-control bg-warn-soft p-4 text-warn">This store can't take payments yet.</p>}
        <div className="grid gap-3">
          {payments.map(({ id, label, note }, i) => (
            <label key={id} className="flex gap-3 rounded-control border border-line p-4 transition-colors has-checked:border-primary-text has-checked:bg-primary-soft">
              <input type="radio" name="payment" value={id} defaultChecked={state.values?.payment ? state.values.payment === id : i === 0} className="mt-1 size-4 accent-primary" />
              <span><span className="font-semibold">{label}</span><span className="block text-sm text-muted">{note}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        {state.error && <p role="alert" className="mb-4 rounded-control bg-danger-soft p-4 font-medium text-danger">{state.error}</p>}
        <button disabled={pending || payments.length === 0} className="btn btn-primary min-h-14 w-full text-lg"><LockKeyhole aria-hidden className="size-4" />{pending ? "Placing your order…" : "Place order"}</button>
      </div>
    </form>
  );
}
