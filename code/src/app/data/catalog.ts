import type { JewelSpec, Metal } from "@/tryon/types";

export type Category = "Earrings" | "Necklaces" | "Rings" | "Bangles";
export const CATEGORIES: Category[] = ["Earrings", "Necklaces", "Rings", "Bangles"];

export interface Product {
  id: number;
  name: string;
  category: Category;
  /** Craft / style, shown under the name. */
  style: string;
  material: string;
  weight: string;
  price: number;
  rating: number;
  colors: string[];
  /** Base 3D try-on spec; colour choices adjust metal/stones via `specFor`. */
  tryOn: JewelSpec;
}

const UNS = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=75`;

/** Atmosphere photography (not per-product; product images are rendered from the 3D assets). */
export const PHOTOS = {
  bridal: UNS("photo-1678378819861-158c3ff303d1"),
  workshop: UNS("photo-1609619742069-f5e18afeef17"),
  polki: UNS("photo-1631698532383-97ffe7c223c7"),
};

const RUBY = "#a8122c";
const EMERALD = "#0f6e5a";
const PINK = "#d6336c";
const SAPPHIRE = "#2b5fb8";
const AMETHYST = "#6a2c91";
const WHITE = "#ffffff";
const POLKI = "#efe6cf";

export const PRODUCTS: Product[] = [
  { id: 4, name: "Rajasthani lac jhumka", category: "Earrings", style: "Jhumka, lac work", material: "Brass, lac, glass beads", weight: "25 g", price: 899, rating: 4.6, colors: ["Pink", "Blue", "Green", "Red"], tryOn: { category: "earring", model: "jhumka", metal: "gold", accent: PINK, pearls: true } },
  { id: 7, name: "Temple jhumka", category: "Earrings", style: "Jhumka, kundan", material: "Brass, kundan, pearls", weight: "30 g", price: 1499, rating: 4.7, colors: ["Gold", "Antique"], tryOn: { category: "earring", model: "jhumka", metal: "antique", accent: EMERALD, pearls: true } },
  { id: 5, name: "Chandbali with pearls", category: "Earrings", style: "Chandbali", material: "German silver, faux pearls", weight: "18 g", price: 1299, rating: 4.8, colors: ["Gold", "Silver", "Rose Gold"], tryOn: { category: "earring", model: "chandbali", metal: "gold", accent: EMERALD, pearls: true } },
  { id: 14, name: "Bead danglers", category: "Earrings", style: "Danglers", material: "German silver, beads", weight: "20 g", price: 999, rating: 4.6, colors: ["Silver", "Gold", "Oxidized"], tryOn: { category: "earring", model: "dangler", metal: "silver", accent: SAPPHIRE, pearls: true } },
  { id: 6, name: "CZ flower studs", category: "Earrings", style: "Studs", material: "Alloy, CZ stones", weight: "5 g", price: 599, rating: 4.5, colors: ["Silver", "Gold"], tryOn: { category: "earring", model: "stud", metal: "silver", accent: WHITE } },
  { id: 8, name: "Enamel floral studs", category: "Earrings", style: "Studs, meenakari", material: "German silver, enamel", weight: "4 g", price: 499, rating: 4.4, colors: ["Pink", "Blue", "White"], tryOn: { category: "earring", model: "stud", metal: "gold", accent: PINK } },

  { id: 1, name: "Kundan meenakari choker", category: "Necklaces", style: "Choker set, kundan", material: "Brass, kundan, meenakari", weight: "85 g", price: 3499, rating: 4.8, colors: ["Red", "Green", "Gold"], tryOn: { category: "necklace", model: "choker", metal: "gold", accent: RUBY, pearls: true } },
  { id: 2, name: "Temple ruby choker", category: "Necklaces", style: "Choker, temple work", material: "Brass, temple work, ruby stones", weight: "95 g", price: 2899, rating: 4.7, colors: ["Gold", "Antique"], tryOn: { category: "necklace", model: "choker", metal: "antique", accent: RUBY, pearls: false } },
  { id: 3, name: "Polki rani haar", category: "Necklaces", style: "Long haar, polki", material: "German silver, polki stones", weight: "110 g", price: 4299, rating: 4.9, colors: ["Gold", "Silver"], tryOn: { category: "necklace", model: "haar", metal: "gold", accent: POLKI, pearls: true } },
  { id: 9, name: "Bridal two-strand haar", category: "Necklaces", style: "Bridal haar", material: "Brass, kundan, polki", weight: "150 g", price: 5999, rating: 4.9, colors: ["Gold", "Champagne"], tryOn: { category: "necklace", model: "haar", metal: "gold", accent: RUBY, pearls: true } },
  { id: 11, name: "Emerald drop pendant", category: "Necklaces", style: "Pendant", material: "German silver, stone", weight: "15 g", price: 799, rating: 4.5, colors: ["Gold", "Silver", "Rose Gold"], tryOn: { category: "necklace", model: "pendant", metal: "gold", accent: EMERALD } },
  { id: 12, name: "Rani pink pendant", category: "Necklaces", style: "Pendant", material: "Alloy, CZ stone", weight: "8 g", price: 599, rating: 4.4, colors: ["Silver", "Gold"], tryOn: { category: "necklace", model: "pendant", metal: "silver", accent: PINK } },

  { id: 16, name: "Meenakari cocktail ring", category: "Rings", style: "Cocktail, kundan", material: "Brass, kundan, CZ", weight: "9 g", price: 799, rating: 4.7, colors: ["Red", "Green", "Blue"], tryOn: { category: "ring", model: "cocktail", metal: "gold", accent: RUBY } },
  { id: 17, name: "CZ solitaire", category: "Rings", style: "Solitaire", material: "Alloy, CZ stone", weight: "4 g", price: 699, rating: 4.6, colors: ["Silver", "Gold", "Rose Gold"], tryOn: { category: "ring", model: "solitaire", metal: "silver", accent: WHITE } },
  { id: 18, name: "Enamel band", category: "Rings", style: "Band, meenakari", material: "Brass, enamel, CZ", weight: "6 g", price: 549, rating: 4.5, colors: ["Green", "Blue", "Pink"], tryOn: { category: "ring", model: "band", metal: "rose", accent: EMERALD } },

  { id: 19, name: "Kundan kada", category: "Bangles", style: "Kada, kundan", material: "Brass, kundan", weight: "60 g", price: 1899, rating: 4.8, colors: ["Red", "Green", "Gold"], tryOn: { category: "bangle", model: "kada", metal: "gold", accent: RUBY } },
  { id: 20, name: "Meenakari bangle", category: "Bangles", style: "Bangle, meenakari", material: "Brass, enamel", weight: "28 g", price: 1299, rating: 4.6, colors: ["Green", "Pink", "Blue"], tryOn: { category: "bangle", model: "bangle", metal: "gold", accent: EMERALD } },
  { id: 21, name: "Amethyst stone bangle", category: "Bangles", style: "Bangle", material: "German silver, stones", weight: "24 g", price: 999, rating: 4.5, colors: ["Silver", "Oxidized"], tryOn: { category: "bangle", model: "kada", metal: "silver", accent: AMETHYST } },
];

const COLOR_TO: Record<string, { metal?: Metal; accent?: string }> = {
  Gold: { metal: "gold" },
  Silver: { metal: "silver" },
  "Rose Gold": { metal: "rose" },
  Antique: { metal: "antique" },
  Oxidized: { metal: "oxidized" },
  Champagne: { metal: "gold", accent: POLKI },
  Red: { accent: RUBY },
  Green: { accent: EMERALD },
  Blue: { accent: SAPPHIRE },
  Pink: { accent: PINK },
  White: { accent: WHITE },
};

export const SWATCH: Record<string, string> = {
  Gold: "#d9a640", Silver: "#c9cdd3", "Rose Gold": "#e3a48c", Antique: "#9c7a3c", Oxidized: "#6b6660",
  Champagne: "#e9d7b0", Red: RUBY, Green: EMERALD, Blue: SAPPHIRE, Pink: PINK, White: "#f6f6f6",
};

/** The try-on spec for a product in a chosen colour. */
export const specFor = (p: Product, color?: string): JewelSpec => ({ ...p.tryOn, ...(color ? COLOR_TO[color] : {}) });

export const variantKey = (p: Product, color?: string) => `${p.id}:${color ?? p.colors[0]}`;
