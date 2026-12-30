/** Everything that names the business lives here, set through environment variables. */
export const site = {
  name: process.env.NEXT_PUBLIC_SITE_NAME || "PriceRealEstateRight",
  brokerage: process.env.NEXT_PUBLIC_BROKERAGE_NAME || "Your Brokerage Name",
  brokerageAddress: process.env.NEXT_PUBLIC_BROKERAGE_ADDRESS || "",
  phone: process.env.NEXT_PUBLIC_CONTACT_PHONE || "",
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "",
  dmcaEmail: process.env.NEXT_PUBLIC_DMCA_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL || "",
  fairHousingUrl: process.env.NEXT_PUBLIC_FAIR_HOUSING_URL || "",
  sopUrl: process.env.NEXT_PUBLIC_SOP_URL || "",
  mlsLogoUrl: process.env.NEXT_PUBLIC_MLS_LOGO_URL || "",
  // On Vercel this follows the main domain by itself. Set APP_URL only to override it.
  url: process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
};
