// Job offer flyers — data taken verbatim from the 7 uploaded Al-Bahr flyers (Oct 2026).
// Flyer images are CDN asset pointers (.asset.json) — use the `url` field.
import flyerTurkeyGarments from "@/assets/job-flyer-turkey-garments.png.asset.json";
import flyerTurkeyBiscuit from "@/assets/job-flyer-turkey-biscuit.png.asset.json";
import flyerTurkeySewing from "@/assets/job-flyer-turkey-sewing.png.asset.json";
import flyerTurkeyGeneral from "@/assets/job-flyer-turkey-general.png.asset.json";
import flyerPolandJobs from "@/assets/job-flyer-poland-jobs.png.asset.json";
import flyerAlbania from "@/assets/job-flyer-albania.png.asset.json";
import flyerPolandPermit from "@/assets/job-flyer-poland-permit.png.asset.json";

export type JobCountry = "Turkey" | "Poland" | "Albania";

export type JobOffer = {
  id: string;
  country: JobCountry;
  flag: string;
  title: string;
  roles: string[];
  salary: string;
  baseSalary?: { currency: string; value?: number; min?: number; max?: number };
  age?: string;
  gender?: string;
  paymentPlan?: string;
  benefits: string[];
  note?: string;
  flyer: string;
};

export const JOB_OFFERS: JobOffer[] = [
  {
    id: "tr-garments",
    country: "Turkey",
    flag: "🇹🇷",
    title: "Turkey Garments Factory Jobs",
    roles: ["Cutting & sewing — garments factory"],
    salary: "PKR 180,000 / month",
    baseSalary: { currency: "PKR", value: 180000 },
    paymentPlan: "Fee & payment terms confirmed in writing on WhatsApp before any payment",
    benefits: ["Free food", "Legal visa", "Best manpower handling", "Limited seats"],
    flyer: flyerTurkeyGarments.url,
  },
  {
    id: "tr-biscuit",
    country: "Turkey",
    flag: "🇹🇷",
    title: "Turkey Biscuit & Cookie Packing",
    roles: ["Biscuit / cookie packing workers"],
    salary: "PKR 180,000 / month",
    baseSalary: { currency: "PKR", value: 180000 },
    gender: "Ladies only",
    age: "18–40 years (age relaxation possible)",
    benefits: ["Free food", "Free accommodation", "Hiring from Pakistan through licensed partners"],
    flyer: flyerTurkeyBiscuit.url,
  },
  {
    id: "tr-sewing",
    country: "Turkey",
    flag: "🇹🇷",
    title: "Turkey Garment Factory Workers",
    roles: [
      "Sewing machine operators (plain sewing)",
      "Garment / packing workers",
      "Steel press · loading / unloading",
      "Stock picker · stock dispatcher",
    ],
    salary: "PKR 180,000 / month",
    baseSalary: { currency: "PKR", value: 180000 },
    gender: "Male",
    age: "19–40 years",
    benefits: [
      "Free food",
      "Free accommodation",
      "Free transport",
      "Free medical",
      "Hiring from Pakistan through licensed partners",
      "Limited seats",
    ],
    flyer: flyerTurkeySewing.url,
  },
  {
    id: "tr-general",
    country: "Turkey",
    flag: "🇹🇷",
    title: "Turkey General Workers",
    roles: ["General labour"],
    salary: "TRY 28,000 / month (Turkish Lira)",
    baseSalary: { currency: "TRY", value: 28000 },
    gender: "Male",
    age: "18–50 years",
    benefits: ["Food & accommodation free", "8-hour duty", "1-year contract (renewable)"],
    note: "Fee & payment terms for current openings are confirmed in writing on WhatsApp before any payment.",
    flyer: flyerTurkeyGeneral.url,
  },
  {
    id: "pl-jobs",
    country: "Poland",
    flag: "🇵🇱",
    title: "Poland Work Permit Jobs",
    roles: ["Agriculture", "Restaurant worker", "Warehouse packing", "Construction worker"],
    salary: "Salary on request",
    benefits: [
      "Legal work permit",
      "Accommodation provided",
      "Food facility",
      "Health insurance",
      "Professional guidance",
    ],
    flyer: flyerPolandJobs.url,
  },
  {
    id: "pl-permit",
    country: "Poland",
    flag: "🇵🇱",
    title: "Poland Work Permit — Professional",
    roles: [
      "Engineers",
      "IT persons",
      "Bankers",
      "Workers for construction",
      "Packing",
      "Restaurant",
      "Agriculture",
    ],
    salary: "Salary on request",
    gender: "Males & females",
    benefits: [
      "Easy step-by-step payment plan",
      "Legal work-permit process",
      "Legal & safe process",
      "Complete support",
    ],
    flyer: flyerPolandPermit.url,
  },
  {
    id: "al-all",
    country: "Albania",
    flag: "🇦🇱",
    title: "Albania Work Permit Jobs",
    roles: [
      "Parlor & hair camp jobs",
      "Cleaner",
      "Helper",
      "Restaurant workers",
      "Bar & coffee attendant",
      "General worker",
    ],
    salary: "€1,200 – €1,600 / month",
    baseSalary: { currency: "EUR", min: 1200, max: 1600 },
    benefits: [
      "Free accommodation (shared)",
      "Food provided (at work)",
      "Medical insurance",
      "Transportation support",
      "Legal work permit",
    ],
    flyer: flyerAlbania.url,
  },
];

export const JOB_COUNTRIES: { key: JobCountry | "all"; label: string; flag: string }[] = [
  { key: "all", label: "All Offers", flag: "🌍" },
  { key: "Turkey", label: "Turkey", flag: "🇹🇷" },
  { key: "Poland", label: "Poland", flag: "🇵🇱" },
  { key: "Albania", label: "Albania", flag: "🇦🇱" },
];
