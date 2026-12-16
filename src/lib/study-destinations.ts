export type StudyDestination = {
  slug: string;
  route: string;
  country: string;
  title: string;
  flag: string;
  heroHeadline: string;
  heroSub: string;
  metaTitle: string;
  metaDescription: string;
  benefits: { title: string; detail: string }[];
  requirements: string[];
  process: string[];
  /** FAQ content for FAQPage schema — answers must match the copy above. */
  faqs: { q: string; a: string }[];
};

export const STUDY_WHATSAPP = "https://wa.me/923434762264";

export const STUDY_DESTINATIONS: StudyDestination[] = [
  {
    slug: "study-in-italy",
    route: "/study-in-italy",
    country: "Italy",
    title: "Study in Italy",
    flag: "🇮🇹",
    heroHeadline: "Study in Italy with 100% Fully Funded DSU Regional Scholarships",
    heroSub:
      "Tuition waivers, annual stipends, free meals and accommodation — guided end-to-end by our Italy admissions desk.",
    metaTitle: "Study in Italy from Pakistan | 100% Fully Funded DSU Regional Scholarships",
    metaDescription:
      "Apply for fully funded DSU regional scholarships in Italy: tuition fee waiver, €7,000–€8,000 annual stipend, free canteen meals and accommodation. Free eligibility assessment from AL BAHR HORIZON TRAVELS AND CONSULTANTS, Lahore.",
    benefits: [
      { title: "Full Tuition Fee Waiver", detail: "100% tuition covered under DSU regional scholarship awards." },
      { title: "€7,000–€8,000 Annual Stipend", detail: "Paid directly to scholarship holders each academic year." },
      { title: "Free Canteen Meals", detail: "Daily university canteen meals included for DSU winners." },
      { title: "Free Accommodation", detail: "University dormitory housing provided at no cost." },
    ],
    requirements: [
      "Minimum 2.5+ CGPA in the last qualification",
      "English Medium of Instruction (MOI) letter or IELTS 6.0+",
      "HEC attested degrees and transcripts",
      "Family income proof below €25,000 (ISEE parificato)",
    ],
    process: [
      "Document auditing and eligibility screening",
      "University pre-acceptance / pre-evaluation",
      "Universitaly portal submission",
      "Embassy legalization and Declaration of Value (DOV)",
      "DSU regional scholarship application",
      "Visa file submission at the embassy",
    ],
    faqs: [
      {
        q: "What does the DSU scholarship in Italy cover?",
        a: "A full tuition fee waiver, a €7,000–€8,000 annual stipend, free canteen meals and free university accommodation for DSU regional scholarship winners.",
      },
      {
        q: "What CGPA do I need to study in Italy?",
        a: "A minimum 2.5+ CGPA in your last qualification, plus an English Medium of Instruction (MOI) letter or IELTS 6.0+.",
      },
      {
        q: "How do I apply to study in Italy from Pakistan?",
        a: "Send your documents for a free eligibility assessment on WhatsApp — we handle university pre-evaluation, the Universitaly portal, embassy legalization and the DSU application.",
      },
    ],
  },
  {
    slug: "study-in-china",
    route: "/study-in-china",
    country: "China",
    title: "Study in China",
    flag: "🇨🇳",
    heroHeadline: "Study in China — Fully Funded CSC & Provincial Government Scholarships",
    heroSub:
      "Professor outreach, CSC filing, and X1 visa handling for Bachelor's, Master's and PhD applicants from Pakistan.",
    metaTitle: "Study in China from Pakistan | Fully Funded CSC & Provincial Scholarships",
    metaDescription:
      "Fully funded CSC and provincial government scholarships in China: 100% tuition waiver, free hostel, RMB 2,500–3,500 monthly stipend, with guided X1 student visa filing. Free eligibility assessment from AL BAHR HORIZON TRAVELS AND CONSULTANTS, Lahore.",
    benefits: [
      { title: "100% Tuition Waiver", detail: "Complete tuition coverage under CSC and provincial awards." },
      { title: "Free University Hostel", detail: "On-campus accommodation provided by the host university." },
      { title: "Monthly Stipend", detail: "RMB 2,500 to 3,500 per month depending on degree level." },
      { title: "Guided X1 Visa Filing", detail: "Step-by-step X1 student visa file preparation — the visa decision rests with the Chinese embassy/consulate and is not guaranteed." },
    ],
    requirements: [
      "Minimum 2.8+ CGPA in the last qualification",
      "English MOI, IELTS, or HSK certificate (where applicable)",
      "Physical (Foreigner) Examination Form",
      "Police Clearance Certificate",
    ],
    process: [
      "Professor outreach and acceptance letter",
      "CSC portal filing",
      "University portal submission",
      "JW201 / JW202 form issuance",
      "X1 student visa application at VFS / Chinese Embassy",
    ],
    faqs: [
      {
        q: "What does the CSC scholarship in China cover?",
        a: "A 100% tuition waiver, free university hostel and a monthly stipend of RMB 2,500–3,500, depending on degree level.",
      },
      {
        q: "What CGPA do I need to study in China?",
        a: "A minimum 2.8+ CGPA in your last qualification, plus an English MOI, IELTS or HSK certificate where applicable.",
      },
      {
        q: "How do I apply to study in China from Pakistan?",
        a: "We arrange professor outreach and acceptance letters, CSC portal filing and the X1 student visa — start with a free eligibility assessment on WhatsApp.",
      },
    ],
  },
  {
    slug: "study-in-hungary",
    route: "/study-in-hungary",
    country: "Hungary",
    title: "Study in Hungary",
    flag: "🇭🇺",
    heroHeadline: "Study in Europe with Stipendium Hungaricum Scholarship",
    heroSub:
      "A fully funded Schengen pathway into EU degrees — HEC nomination, Tempus selection and D-type visa filing handled for you.",
    metaTitle: "Study in Hungary from Pakistan | Stipendium Hungaricum Scholarship 2026",
    metaDescription:
      "Apply for the Stipendium Hungaricum scholarship in Hungary: full tuition waiver, monthly stipend, free dormitory, medical insurance and Schengen access. Free eligibility assessment from AL BAHR HORIZON TRAVELS AND CONSULTANTS, Lahore.",
    benefits: [
      { title: "100% Tuition Waiver", detail: "Full tuition funded by the Hungarian government." },
      { title: "Monthly Stipend", detail: "Regular monthly allowance for living expenses." },
      { title: "Free Dormitory or Housing Allowance", detail: "Dormitory place or a monthly housing contribution." },
      { title: "Medical Insurance", detail: "Health coverage included for the full study period." },
      { title: "Schengen Area Access", detail: "Travel across the Schengen zone on your student residence permit." },
    ],
    requirements: [
      "Minimum 3.0+ CGPA in the last qualification",
      "IELTS 6.0+ or a strong English MOI letter",
      "HEC verified documents",
      "Motivation letter",
    ],
    process: [
      "HEC online portal application",
      "Tempus Public Foundation selection",
      "University online entrance test / interview",
      "Admission letter issuance",
      "Schengen D-type student visa file at the embassy",
    ],
    faqs: [
      {
        q: "What does the Stipendium Hungaricum scholarship cover?",
        a: "A full tuition waiver, monthly stipend, free dormitory or housing allowance, medical insurance and Schengen area access.",
      },
      {
        q: "What CGPA do I need to study in Hungary?",
        a: "A minimum 3.0+ CGPA in your last qualification, plus IELTS 6.0+ or a strong English MOI letter.",
      },
      {
        q: "How do I apply to study in Hungary from Pakistan?",
        a: "Apply through the HEC portal with Tempus Public Foundation selection — we guide the full process, from documents to the Schengen D-type student visa.",
      },
    ],
  },
  {
    slug: "study-in-south-korea",
    route: "/study-in-south-korea",
    country: "South Korea",
    title: "Study in South Korea",
    flag: "🇰🇷",
    heroHeadline: "Study in South Korea — Global Korea Scholarship (GKS) & University Grants",
    heroSub:
      "Embassy track or university track — we build competitive GKS files for Pakistan's strongest applicants.",
    metaTitle: "Study in South Korea from Pakistan | Global Korea Scholarship (GKS) Guidance",
    metaDescription:
      "Global Korea Scholarship (GKS) and university grants for South Korea: full tuition, round-trip airfare, settlement allowance and 1,000,000 KRW monthly stipend. Free eligibility assessment from AL BAHR HORIZON TRAVELS AND CONSULTANTS, Lahore.",
    benefits: [
      { title: "Full Tuition Coverage", detail: "Complete tuition funded for the entire degree." },
      { title: "Round-trip Airfare", detail: "Flight tickets to and from Korea included." },
      { title: "Settlement Allowance", detail: "One-time arrival grant to set up in Korea." },
      { title: "Monthly Stipend", detail: "Approximately 1,000,000 KRW per month." },
      { title: "High-Tech & Research Opportunities", detail: "Access to world-class labs and industry-linked research." },
    ],
    requirements: [
      "Minimum 80% marks or 3.0+ CGPA",
      "IELTS / TOEFL or English MOI letter",
      "Personal statement",
      "Study plan",
      "Recommendation letters",
    ],
    process: [
      "Embassy track / university track submission",
      "Document screening",
      "Interview round",
      "Official award notice",
      "D-2 student visa application at the Korean Embassy",
    ],
    faqs: [
      {
        q: "What does the Global Korea Scholarship (GKS) cover?",
        a: "Full tuition, round-trip airfare, a settlement allowance and a monthly stipend of about 1,000,000 KRW.",
      },
      {
        q: "What marks do I need to study in South Korea?",
        a: "Minimum 80% marks or 3.0+ CGPA, plus IELTS / TOEFL or an English MOI letter.",
      },
      {
        q: "How do I apply to study in South Korea from Pakistan?",
        a: "Through the embassy track or university track — we build your file, from the study plan to the D-2 student visa.",
      },
    ],
  },
  {
    slug: "study-in-turkey",
    route: "/study-in-turkey",
    country: "Türkiye",
    title: "Study in Turkey",
    flag: "🇹🇷",
    heroHeadline: "Study in Turkey — Türkiye Bursları & Top Private Universities",
    heroSub:
      "Fully funded government scholarships or affordable private university placements, with clean visa filing at Anatolia.",
    metaTitle: "Study in Turkey from Pakistan | Türkiye Bursları Scholarship & Universities",
    metaDescription:
      "Study in Turkey with Türkiye Bursları scholarships or top private universities: monthly allowance, health insurance, affordable tuition and guided financial-document preparation. Free assessment from AL BAHR HORIZON TRAVELS AND CONSULTANTS, Lahore.",
    benefits: [
      { title: "Fully Funded Scholarship Options", detail: "Türkiye Bursları covers tuition, housing and stipend." },
      { title: "Affordable Tuition", detail: "Competitive private university fees for self-funded students." },
      { title: "Monthly Allowance", detail: "Regular living stipend for scholarship holders." },
      { title: "Health Insurance", detail: "State health coverage during your studies." },
      { title: "Financial Documentation Guidance", detail: "We confirm the financial documents your university and visa application require before you apply." },
    ],
    requirements: [
      "Minimum 70% for BS / 75% for Master's or MPhil",
      "English MOI letter or IELTS",
      "Complete transcripts",
      "Valid passport",
      "Research proposal (for MPhil applicants)",
    ],
    process: [
      "Online Türkiye Bursları submission",
      "Academic interview",
      "Final selection",
      "Turkish student visa application at Anatolia Visa Center",
    ],
    faqs: [
      {
        q: "What does the Türkiye Bursları scholarship cover?",
        a: "Tuition, housing and a monthly stipend, plus health insurance for fully funded scholarship holders.",
      },
      {
        q: "What marks do I need to study in Turkey?",
        a: "Minimum 70% for BS and 75% for Master's or MPhil, plus an English MOI letter or IELTS.",
      },
      {
        q: "What financial documents do I need to study in Turkey?",
        a: "Financial document requirements depend on the university and scholarship. We confirm exactly what your application needs before you apply; affordable private universities are also available.",
      },
    ],
  },
  {
    slug: "study-in-germany",
    route: "/study-in-germany",
    country: "Germany",
    title: "Study in Germany",
    flag: "🇩🇪",
    heroHeadline: "Study in Germany — Public Universities, Low or No Tuition",
    heroSub:
      "Admission, APS certificate, blocked account and German student visa guidance for Pakistani students.",
    metaTitle: "Study in Germany from Pakistan | APS, Blocked Account & Visa",
    metaDescription:
      "Study in Germany from Pakistan: public universities with low or no tuition, APS certificate, blocked account and student visa file guidance. Free assessment from AL BAHR HORIZON TRAVELS AND CONSULTANTS, Lahore.",
    benefits: [
      { title: "Low or No Tuition", detail: "Most public universities charge little or no tuition (semester fee applies)." },
      { title: "Globally Ranked Degrees", detail: "Strong engineering, IT and science programmes." },
      { title: "Part-Time Work", detail: "Students may work part-time within German rules." },
      { title: "Post-Study Job Search", detail: "Residence options to look for work after graduation." },
      { title: "English-Taught Programmes", detail: "Many Master's programmes are taught in English." },
    ],
    requirements: [
      "Recognised Bachelor's degree for Master's (Intermediate + entry route for BS)",
      "IELTS / English proficiency or German language certificate",
      "APS certificate (required for Pakistani applicants)",
      "Blocked account (amount set by German authorities each year)",
      "Valid passport and health insurance",
    ],
    process: [
      "Profile assessment and university shortlisting",
      "APS verification and university applications (uni-assist / direct)",
      "Admission letter and blocked account opening",
      "German student visa appointment and file submission",
    ],
    faqs: [
      {
        q: "Is tuition really free in Germany?",
        a: "Most public universities charge little or no tuition — only a semester fee applies — for Pakistani students.",
      },
      {
        q: "What is the APS certificate for Germany?",
        a: "The APS certificate is a mandatory academic verification for Pakistani applicants to German universities, and we guide you through it.",
      },
      {
        q: "What is a blocked account for Germany?",
        a: "A blocked account is the financial proof German authorities require for the student visa; the required amount is set by the German authorities each year.",
      },
      {
        q: "Do I need IELTS to study in Germany?",
        a: "Many Master's programmes are taught in English and need IELTS or another English proficiency proof; some need a German language certificate.",
      },
    ],
  },
];

export function getDestination(slug: string): StudyDestination {
  const found = STUDY_DESTINATIONS.find((d) => d.slug === slug);
  if (!found) throw new Error(`Unknown destination: ${slug}`);
  return found;
}

export type DocGroup = { group: string; items: string[] };

export const STUDY_DOCUMENTS: Record<string, DocGroup[]> = {
  "study-in-germany": [
    {
      group: "Academic Documents",
      items: [
        "Recognised Bachelor's degree for Master's (Intermediate + entry route for BS)",
        "APS certificate (required for Pakistani applicants)",
      ],
    },
    {
      group: "Language & Financial Proof",
      items: [
        "IELTS / English proficiency or German language certificate",
        "Blocked account (amount set by German authorities each year)",
      ],
    },
    {
      group: "Visa Documents",
      items: ["Valid passport", "Health insurance"],
    },
  ],
  "study-in-italy": [
    {
      group: "Academic Documents",
      items: [
        "Matric & Intermediate transcripts / certificates",
        "Bachelor's degree & transcript",
        "All documents attested by IBCC, HEC & MOFA",
      ],
    },
    {
      group: "English Proficiency",
      items: ["Medium of Instruction (MOI) certificate", "OR IELTS with minimum 6.0 band"],
    },
    {
      group: "Legalization & DOV",
      items: ["Declaration of Value (DOV) / legalization from the Italian Embassy or Consulate"],
    },
    {
      group: "DSU Scholarship Documents",
      items: [
        "Family income certificate (ISEE Parificato — under €25,000/year)",
        "Property / asset certificate",
        "Family Registration Certificate (FRC from NADRA)",
      ],
    },
    {
      group: "Visa Documents",
      items: [
        "Valid passport",
        "Universitaly summary form",
        "Pre-enrollment summary",
        "Proof of accommodation in Italy",
        "Flight reservation",
        "Bank statement (visa backup)",
      ],
    },
  ],
  "study-in-china": [
    {
      group: "Academic Documents",
      items: ["Degree & transcripts notarized by Notary Public", "HEC attestation", "MOFA attestation"],
    },
    {
      group: "Health & Legal",
      items: [
        "Foreigner Physical Examination Form signed by a recognized hospital",
        "Police Clearance Certificate (PCC) from local police",
      ],
    },
    {
      group: "Scholarship Papers",
      items: [
        "CSC online application form",
        "University portal application form",
        "Pre-acceptance / recommendation letters from professors (2 required for Master's & PhD)",
      ],
    },
    {
      group: "Visa Documents",
      items: [
        "Valid passport (minimum 6 months validity)",
        "JW201 or JW202 form issued by the Chinese Ministry",
        "Admission notice",
        "Original JW201/JW202 copies for the X1 visa",
      ],
    },
  ],
  "study-in-hungary": [
    {
      group: "Academic Documents",
      items: ["Educational certificates & transcripts verified by HEC", "MOFA verification"],
    },
    {
      group: "Language & Test",
      items: ["IELTS / TOEFL or MOI certificate", "Online entrance exam / interview clearance"],
    },
    {
      group: "Application Documents",
      items: [
        "Motivation letter",
        "Updated Europass CV",
        "HEC online application form",
        "Tempus Public Foundation application",
      ],
    },
    {
      group: "Visa Documents",
      items: [
        "Schengen D-type visa form",
        "Medical certificate (HIV, Hepatitis B/C, chest X-ray)",
        "Accommodation proof / dormitory acceptance",
        "Flight itinerary",
      ],
    },
  ],
  "study-in-south-korea": [
    {
      group: "Academic Documents",
      items: ["Degree & transcripts attested by HEC", "MOFA attestation", "Korean Embassy apostille"],
    },
    {
      group: "Personal Documents",
      items: [
        "Family Registration Certificate (FRC)",
        "Birth certificate",
        "Parents' ID cards / passports (translated and notarized)",
      ],
    },
    {
      group: "Financial Documents",
      items: [
        "Official bank statement ($10,000–$20,000 in student or parent account, maintained 6 months)",
        "Parent's income tax returns / income proof",
      ],
    },
    {
      group: "Visa Documents",
      items: [
        "D-2 student visa form",
        "Certificate of Admission (CoA)",
        "GKS award certificate (if applicable)",
        "Study plan & personal statement",
      ],
    },
  ],
  "study-in-turkey": [
    {
      group: "Academic Documents",
      items: [
        "All academic marksheets & certificates attested by IBCC and HEC",
        "Turkish Embassy attestation",
        "Equivalence Certificate (Denklik document)",
      ],
    },
    {
      group: "Research / Application",
      items: [
        "Research proposal (MPhil / PhD applicants)",
        "Statement of Purpose (SOP)",
        "2 reference letters",
      ],
    },
    {
      group: "Visa Documents",
      items: [
        "Passport valid at least 1 year",
        "Anatolia visa application form",
        "Health insurance",
        "Financial proof / bank statement",
        "University acceptance letter",
      ],
    },
  ],
};

export function getDocuments(slug: string): DocGroup[] {
  return STUDY_DOCUMENTS[slug] ?? [];
}
