/**
 * Complete apps sold with Pro. `status` is shown to buyers, so only set it to
 * "available" once customers can buy and download the app from the portal:
 * that is what turns on its buy button. `slug` is the product name in the portal.
 */
export const APP_STATUS = {
  available: "Available",
  soon: "Almost ready",
  planned: "Coming",
};

export const PRO_APPS = [
  {
    slug: "saas-starter",
    name: "SaaS Starter",
    icon: "rocket-launch",
    status: "soon",
    description:
      "Accounts with two-step sign-in, team workspaces and roles, Stripe billing, an API with keys, and an audit log.",
  },
  {
    slug: "booking",
    name: "Booking",
    icon: "calendar-days",
    status: "planned",
    description:
      "Let customers book a time online, and manage the calendar and staff behind it.",
  },
  {
    slug: "help-desk",
    name: "Help desk",
    icon: "lifebuoy",
    status: "planned",
    description:
      "Collect customer questions in one shared inbox and answer them as a team.",
  },
  {
    slug: "invoicing",
    name: "Invoicing",
    icon: "document-text",
    status: "planned",
    description: "Send invoices, take payments and see who still owes you.",
  },
  {
    slug: "crm",
    name: "CRM",
    icon: "users",
    status: "planned",
    description:
      "Keep track of contacts, companies and deals, from first call to signed contract.",
  },
];
