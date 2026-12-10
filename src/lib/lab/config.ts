/**
 * EDIT THESE DETAILS
 * Everything in [square brackets] is a placeholder to replace.
 *
 * Prices come from Cameralk quotation HCQD003121 (15-10-2026) and include 18% VAT,
 * so the goal matches the quotation total of Rs 2,202,470.
 * Keep each `model` as it is: it links the item to its 3D model.
 *
 * Changed a price or an item? Update the items list in supabase/schema.sql to match,
 * then run that file again in Supabase.
 */

export type ModelId =
  | "camera"
  | "lens24"
  | "tamron"
  | "flash"
  | "drycab"
  | "kit"
  | "battery"
  | "charger";

export interface ProductConfig {
  id: string;
  model: ModelId;
  short: string;
  name: string;
  qty: number;
  unitPrice: number;
  blurb: string;
}

export const LAB_CONFIG = {
  schoolName: "Holy Cross College, Kalutara",
  brandName: "Crusaders' Media",
  currency: "Rs",
  minAmount: 100,

  /**
   * Supabase project URL. Donations and slips are stored there through this site's server
   * (see supabase/schema.sql and the README). Set NEXT_PUBLIC_SUPABASE_URL in .env.local.
   * Leave it empty for preview mode: donations are then saved in this browser only.
   */
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",

  products: [
    {
      id: "a7iii",
      model: "camera",
      short: "a7 III bodies",
      name: "Sony Alpha a7 III camera body",
      qty: 2,
      unitPrice: 471410,
      blurb:
        "A full-frame mirrorless camera for photography and 4K video. The heart of every shoot.",
    },
    {
      id: "fe24105",
      model: "lens24",
      short: "24–105mm lenses",
      name: "Sony FE 24–105mm f/4 G OSS lens",
      qty: 2,
      unitPrice: 325090,
      blurb:
        "A versatile everyday zoom for events, interviews and portraits, from wide group shots to close-ups.",
    },
    {
      id: "tamron",
      model: "tamron",
      short: "150–500mm lens",
      name: "Tamron 150–500mm f/5–6.7 Di III VC VXD lens",
      qty: 1,
      unitPrice: 353410,
      blurb:
        "A long telephoto zoom for sports meets, stage events and anything happening far from the camera.",
    },
    {
      id: "godox",
      model: "flash",
      short: "Flashes",
      name: "Godox V850III flash",
      qty: 2,
      unitPrice: 51330,
      blurb:
        "A powerful on-camera flash for indoor events, portraits and low-light shots.",
    },
    {
      id: "drycab",
      model: "drycab",
      short: "Dry cabinet",
      name: "Eirmai R9 100L dry cabinet",
      qty: 1,
      unitPrice: 77290,
      blurb:
        "A humidity-controlled cabinet that protects our cameras and lenses from fungus and damp.",
    },
    {
      id: "kit",
      model: "kit",
      short: "Cleaning kits",
      name: "AXG cleaning kit",
      qty: 2,
      unitPrice: 5664,
      blurb: "Blower, brushes and cloths to keep lenses and sensors spotless.",
    },
    {
      id: "battery",
      model: "battery",
      short: "Batteries",
      name: "AXG NP-FZ100 battery",
      qty: 2,
      unitPrice: 26550,
      blurb: "Spare batteries so the cameras keep running through long events.",
    },
    {
      id: "charger",
      model: "charger",
      short: "Charger",
      name: "AXG NP-FZ100 dual battery charger",
      qty: 1,
      unitPrice: 11682,
      blurb: "Charges two batteries at once, so a fresh pair is always ready.",
    },
  ] satisfies ProductConfig[],

  /** Account donors deposit into (shown in step 1, and every slip is checked against it). */
  bank: {
    bankName: "Hatton National Bank (HNB)",
    branch: "Kalutara Branch",
    accountName: "Holy Cross College Kalutara",
    accountNumber: "034020248991",
  },
  /** Reference donors write on the deposit slip / online transfer. */
  depositReference: "CMU Fundraiser",

  /** Deposit slip upload limits */
  /** Deposit slip upload limits (kept under ~3 MB so it fits in one server request) */
  slip: { maxMB: 3, accept: "image/jpeg,image/png,image/webp,application/pdf" },

  contact: ["Mr. Suranga Fonseka (MIC)", "+94 71 807 4704"] as string[],
} as const;

export const BRAND_ASSETS = {
  crest: "/brand/crest.webp",
  mediaLogo: "/brand/crusaders-media.webp",
  mediaPrint: "/brand/media-print.jpg",
};
