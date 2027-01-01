import { money } from "@/components/format";
import { toMinor } from "@pogocart/core/money";
import { config } from "@/store-config";

// These are starting points, not legal advice. Replace them with your own policies before you launch.
const { name, supportEmail, currency } = config.store;
const { flatRate, freeOver } = config.shipping;
const price = (amount: number) => money(toMinor(amount, currency));

export const PAGES: { slug: string; title: string; sections: { heading: string; body: string }[] }[] = [
  {
    slug: "shipping",
    title: "Shipping",
    sections: [
      { heading: "Cost", body: `${flatRate ? `Shipping is ${price(flatRate)} per order.` : "Shipping is free."}${flatRate && freeOver !== null ? ` It's free on orders of ${price(freeOver)} or more.` : ""}` },
      { heading: "Tracking", body: "We email you when your order ships. The link in your confirmation email always shows its latest status." },
    ],
  },
  {
    slug: "returns",
    title: "Returns",
    sections: [{ heading: "Changed your mind?", body: `Write to ${supportEmail} with your order number and we'll explain the next steps.` }],
  },
  {
    slug: "privacy",
    title: "Privacy",
    sections: [
      { heading: "What we keep", body: `${name} stores the contact and delivery details you enter so we can send your order. Card details go straight to our payment provider and never reach us.` },
      { heading: "Cookies", body: "We use cookies only to remember your cart and keep you logged in." },
      { heading: "Your choices", body: `Write to ${supportEmail} to see, correct or delete your information.` },
    ],
  },
  {
    slug: "terms",
    title: "Terms",
    sections: [{ heading: "Orders", body: "An order is accepted once you receive a confirmation. If something can't be sent, we cancel it and return your payment in full." }],
  },
];
