import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "ar"],
  defaultLocale: "en",
  localePrefix: "as-needed", // English inner pages keep their established unprefixed URLs.
  alternateLinks: false, // Pages supply translated slugs and the explicit /en homepage.
});