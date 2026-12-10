// Brand contact details. Phone and email are placeholders carried over from the
// original site — replace before launch.
export const BRAND = {
  name: "Clavion",
  city: "Jaipur",
  phone: "+91 123 456 7890",
  phoneHref: "tel:+911234567890",
  email: "hello@clavion.in",
  address: ["Shop 45, Johari Bazaar", "Near Hawa Mahal", "Jaipur, Rajasthan 302001"],
  hours: ["Mon–Sat, 10 am – 8 pm", "Sunday, 11 am – 6 pm"],
};

export const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
