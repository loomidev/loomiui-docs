/** Licensing options from pro/strategy/pro-strategy.md */

export const PRO_LICENSING_URL = "/pro/licensing/";

/**
 * Portal origin that starts Lemon checkout.
 * Set `PUBLIC_LOOMI_PORTAL_URL` in docs `.env` (e.g. https://pro.loomiui.test).
 *
 * This is inlined at build time, so an unset variable in CI would ship a site
 * whose every Pro CTA points at localhost. Fail the build instead — a broken
 * paid path is not something to discover from the live site.
 */
const portalOrigin = import.meta.env.PUBLIC_LOOMI_PORTAL_URL;

if (!portalOrigin && import.meta.env.PROD) {
  throw new Error(
    "PUBLIC_LOOMI_PORTAL_URL is required for production builds — " +
      "every Pro checkout CTA is built from it. Set it in the deploy environment.",
  );
}

export const PRO_PORTAL_URL = (portalOrigin ?? "http://localhost:4830").replace(
  /\/$/,
  "",
);
export const PRO_SIGN_IN_URL = `${PRO_PORTAL_URL}/login`;

/** @param {string} product An app's slug, or "bundle". @param {"solo" | "team"} plan */
export function buyUrl(product, plan) {
  return `${PRO_PORTAL_URL}/buy/${product}?plan=${plan}`;
}

/** One-time prices, before tax. The portal charges from its own catalog, so change both together. */
export const PRO_PRICES = {
  solo: {
    label: "One developer",
    seats: "For one developer, on unlimited projects",
    app: "$79",
    bundle: "$199",
  },
  team: {
    label: "Team",
    seats: "For up to 10 people, on unlimited projects",
    app: "$199",
    bundle: "$499",
  },
};

export const PRO_BUNDLE_FEATURES = [
  "All five apps, each one as it's released",
  "Admin, SaaS, CRM and analytics screens",
  "Every theme and the Figma library",
  "A year of updates and support",
];

export const PRO_INCLUDED = [
  {
    label: "The full source code",
    detail:
      "Change anything you like and build as many projects with it as you want.",
    icon: "code-bracket",
    tone: "blue",
  },
  {
    label: "Themes and Figma library",
    detail:
      "Theme presets for light and dark, and a Figma library that uses the same names as the code.",
    icon: "swatch",
    tone: "violet",
  },
  {
    label: "A year of updates",
    detail:
      "Every new version released in that year. You keep them all after it ends.",
    icon: "arrow-path",
    tone: "green",
  },
  {
    label: "A year of support",
    detail: "Help from the people who build LoomiUI.",
    icon: "lifebuoy",
    tone: "amber",
  },
];

export const PRO_AFTER_CHECKOUT = [
  {
    label: "Download your app",
    detail:
      "Sign in with the email you paid with. Your downloads are ready straight away.",
    icon: "arrow-down-tray",
    tone: "blue",
  },
  {
    label: "Invite your team",
    detail:
      "With a team licence, add up to 10 people and swap them whenever your team changes.",
    icon: "users",
    tone: "green",
  },
  {
    label: "Install the themes",
    detail:
      "Create a personal token and install the private theme package with your package manager.",
    icon: "command-line",
    tone: "violet",
  },
  {
    label: "Find your receipts",
    detail: "See everything you've bought and when its updates end.",
    icon: "credit-card",
    tone: "amber",
  },
];

export const PRO_LICENSING_NOTES = [
  "You pay once. Nothing renews by itself.",
  "What you've already paid for single apps comes off the price of all apps, for the same licence.",
  "After a year you keep everything you've downloaded, and can still download any version released in that year.",
  "A one-developer licence covers only the person who bought it. Choose a team licence to share the code with colleagues.",
  "You can't resell or share the source code, themes or Figma files, or publish them as a product for other developers.",
  "Lemon Squeezy takes the payment and adds any sales tax or VAT at checkout.",
];
