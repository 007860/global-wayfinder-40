// Focus-city landing pages — one data entry per Pakistan city the company
// serves. Every fact is grounded in the site's own copy: the office is in
// Lahore, Umrah groups depart Lahore + Karachi (Saudi Arabian Airlines +
// Fly Jinnah), and every service is booked on WhatsApp with a written
// quotation before payment. Counts/prices change as groups expire, so copy
// here stays evergreen and points to the live package list / WhatsApp.
//
// Re-audit S2: these pages were 97–98% identical (city-name swaps). Each
// city now carries its own angle — the service its travellers ask about
// most, a city-specific planning checklist and FAQs, reordered services
// with city-specific details — without inventing a local office, distance,
// price, date or testimonial for any city.

export type FocusCity = {
  slug: string;
  route: string;
  city: string;
  metaTitle: string;
  metaDescription: string;
  heroHeadline: string;
  heroSub: string;
  intro: string[];
  /** City-specific planning section — the differentiator vs other cities. */
  focusTitle: string;
  focusBody: string[];
  checklistTitle: string;
  checklist: string[];
  decemberNote: string;
  services: { title: string; detail: string; href: string }[];
  steps: { title: string; detail: string }[];
  /** FAQ content for FAQPage schema — answers must match the copy above. */
  faqs: { q: string; a: string }[];
};

const OFFICE_FAQ_A =
  "78 E Block, Architect Engineering Housing Society, Lahore, Pakistan 54600. Open Monday–Friday 10 AM–7 PM and Saturday 10 AM–5 PM; closed on Sunday.";

export const CITIES: FocusCity[] = [
  {
    slug: "lahore",
    route: "/umrah-from-lahore",
    city: "Lahore",
    metaTitle: "Umrah from Lahore | December 2026 Groups | AL BAHR HORIZON",
    metaDescription:
      "December 2026 Umrah groups departing Lahore on Saudia & Fly Jinnah. Named Makkah & Madinah hotels, PKR prices, Lahore office. WhatsApp +92 343 4762264.",
    heroHeadline: "Umrah from Lahore — December 2026 Groups",
    heroSub:
      "Our office is in Lahore and so are the December 2026 group departures — Saudi Arabian Airlines and Fly Jinnah flights, named Makkah & Madinah hotels with distances from the Haram, and full PKR prices. Visit us in person or book on WhatsApp.",
    intro: [
      "AL BAHR HORIZON TRAVELS AND CONSULTANTS is based in Lahore — our office is at 78 E Block, Architect Engineering Housing Society, Lahore 54600 — and Lahore is a departure city for our December 2026 Umrah groups. Travellers from Lahore can sit with a consultant in the office, hand over documents in person, or book entirely on WhatsApp.",
      "Every December group shows the airline, flight times, Makkah and Madinah hotels with distances from the Haram, and sharing, quad, triple and double prices in PKR. Nothing is left to a phone promise: every booking is confirmed with a written quotation on WhatsApp before any payment.",
    ],
    focusTitle: "Booking Umrah when you live in Lahore",
    focusBody: [
      "Because the office and the departure airport are both in Lahore, Lahore travellers get the simplest version of the journey: no connecting travel to another city before the flight, and a consultant you can meet face to face. Families often use the office visit to compare hotel distances from the Haram and room-sharing options together, then confirm on WhatsApp so the quotation stays in writing.",
      "The same Lahore desk handles the rest of the trip — visit visa files, international ticketing through airline partners, GAMCA/Wafid medical appointments for Gulf work, jobs abroad and study guidance. If a document needs a correction, you are dealing with the office in your own city, during office hours, not a call centre.",
    ],
    checklistTitle: "Before you visit the Lahore office",
    checklist: [
      "Bring the passports (or clear photos of the bio-data pages) of everyone travelling, so names and dates match the visa application exactly.",
      "Decide your room preference — sharing, quad, triple or double — as it is the biggest driver of the PKR price.",
      "Tell us any mobility needs in the family; hotel distance from the Haram matters more than star rating for elderly travellers.",
      "Keep your WhatsApp number active: the written quotation, flight details and hotel vouchers are all shared there.",
    ],
    decemberNote:
      "December 2026 groups depart from Lahore with named Makkah & Madinah hotels and sharing, quad, triple and double prices in PKR. Groups fill and expire through the month — see the live package list for current departures, or message us on WhatsApp for the latest prices.",
    services: [
      { title: "Umrah Packages", detail: "December 2026 groups departing Lahore — named Makkah & Madinah hotels, Haram distances and full PKR prices.", href: "/umrah-packages" },
      { title: "Global Visit Visas", detail: "Tourist and business visa files prepared at our Lahore desk, with embassy appointments and cover letters.", href: "/visit-visas" },
      { title: "GAMCA / Wafid Medical Appointments", detail: "Gulf medical fitness appointments booked for Lahore-based workers heading to Saudi Arabia, UAE, Qatar, Bahrain, Oman and Kuwait.", href: "/medical-appointments" },
      { title: "International Air Ticketing", detail: "Airfares, group and labour ticketing, and date-change support from the Lahore office.", href: "https://wa.me/923434762264?text=Assalam-o-Alaikum%2C%20I%20want%20to%20book%20an%20air%20ticket.%20Please%20share%20the%20best%20fare." },
      { title: "Jobs Abroad", detail: "Work-permit jobs in Turkey, Poland and Albania — apply in person in Lahore or on WhatsApp.", href: "/jobs" },
      { title: "Study Abroad", detail: "Study guidance for Germany, Italy, China, Hungary, South Korea and Turkey, from course choice to visa file.", href: "/study-in-germany" },
    ],
    steps: [
      { title: "Visit the office or message on WhatsApp", detail: "78 E Block, Architect Engineering Housing Society, Lahore — or WhatsApp +92 343 4762264 with your dates and number of travellers." },
      { title: "Get a written quotation", detail: "Package, hotel, flights and full PKR price confirmed in writing on WhatsApp before any payment." },
      { title: "Confirm and travel from Lahore", detail: "Visa, return ticket, hotels and transport in Saudi Arabia are arranged; your consultant stays in touch until departure." },
    ],
    faqs: [
      { q: "How much does a December 2026 Umrah package from Lahore cost?", a: "Every December 2026 group shows sharing, quad, triple and double rates in PKR on our Umrah Packages page. Prices depend on departure date, hotels and room type, and the exact quote is confirmed on WhatsApp before any payment." },
      { q: "Can I book in person at the Lahore office?", a: "Yes. Visit 78 E Block, Architect Engineering Housing Society, Lahore, Monday–Friday 10 AM–7 PM or Saturday 10 AM–5 PM. Your booking is still confirmed with a written quotation on WhatsApp before any payment." },
      { q: "Do December Umrah groups depart from Lahore airport?", a: "Yes — December 2026 groups depart from Lahore (and Karachi) on Saudi Arabian Airlines and Fly Jinnah. Flight times for each group are shown on the Umrah Packages page." },
      { q: "What services does AL BAHR HORIZON offer in Lahore?", a: "Umrah packages, global visit visas, international air ticketing, GAMCA/Wafid medical appointments, jobs abroad and study abroad guidance — all from our Lahore office." },
      { q: "Where is the AL BAHR HORIZON office in Lahore?", a: OFFICE_FAQ_A },
    ],
  },
  {
    slug: "islamabad",
    route: "/umrah-from-islamabad",
    city: "Islamabad",
    metaTitle: "Umrah from Islamabad | Travel Agent | AL BAHR HORIZON",
    metaDescription:
      "Umrah groups, visit visas and embassy appointment help for Islamabad travellers, booked on WhatsApp from our Lahore office. +92 343 4762264.",
    heroHeadline: "Umrah & Embassy Travel Services for Islamabad",
    heroSub:
      "December 2026 Umrah groups, visit visa files, embassy appointment preparation, GAMCA/Wafid medical appointments, ticketing, jobs abroad and study in Germany — prepared by our Lahore office and booked on WhatsApp.",
    intro: [
      "Travellers from Islamabad use AL BAHR HORIZON TRAVELS AND CONSULTANTS for Umrah packages, global visit visas, embassy appointments, GAMCA/Wafid medical appointments, international ticketing, jobs abroad and study in Germany. Our office is in Lahore; Islamabad clients are served on WhatsApp and by phone, with a written quotation before any payment.",
      "December 2026 Umrah groups depart from Lahore and Karachi. Travellers from Islamabad book the same packages, and we arrange their travel from Islamabad to the departure city as part of the plan — message us on WhatsApp for the latest departures and prices.",
    ],
    focusTitle: "Islamabad: embassy appointments and departure planning",
    focusBody: [
      "Many visit-visa journeys for Pakistanis pass through Islamabad, where embassies and visa application centres take appointments and biometrics. For Islamabad travellers the file work matters most: a complete document set, a cover letter that matches the application, and an appointment booked in the right category. We prepare that file with you on WhatsApp before your appointment day, so you walk in with everything in order — final decisions always rest with the embassy.",
      "For Umrah, the planning question from Islamabad is the departure city. December groups leave from Lahore and Karachi, so we quote the full journey — the package itself plus how you reach the departure airport — in one written quotation. That way the price you compare is the price of the whole trip, not just the Saudi portion.",
    ],
    checklistTitle: "Islamabad traveller checklist",
    checklist: [
      "For embassy appointments: carry the appointment confirmation, passport, CNIC and the complete file we prepared — originals plus copies.",
      "Check your passport validity early; most visit visas and Umrah travel need at least six months.",
      "For Umrah groups, tell us your preferred departure city (Lahore or Karachi) so connecting travel is quoted together.",
      "Share documents as clear scans or photos on WhatsApp; blurry pages are the commonest cause of file delays.",
    ],
    decemberNote:
      "December 2026 Umrah groups depart from Lahore and Karachi on Saudi Arabian Airlines and Fly Jinnah, with named Makkah & Madinah hotels and full PKR prices. Travellers from Islamabad book the same packages — message us on WhatsApp for the latest departures and prices.",
    services: [
      { title: "Global Visit Visas", detail: "Visa files, cover letters and embassy appointment preparation for Islamabad travellers — UK, USA, Europe and beyond.", href: "/visit-visas" },
      { title: "Umrah Packages", detail: "December 2026 groups from Lahore & Karachi, with your travel from Islamabad arranged in the same quotation.", href: "/umrah-packages" },
      { title: "Study Abroad", detail: "Study in Germany, Italy, China, Hungary, South Korea and Turkey — guidance and visa file preparation.", href: "/study-in-germany" },
      { title: "International Air Ticketing", detail: "Airfares and date-change support for Islamabad travellers through airline partners.", href: "https://wa.me/923434762264?text=Assalam-o-Alaikum%2C%20I%20want%20to%20book%20an%20air%20ticket.%20Please%20share%20the%20best%20fare." },
      { title: "GAMCA / Wafid Medical Appointments", detail: "Gulf medical fitness appointments at approved centres for Saudi Arabia, UAE, Qatar, Bahrain, Oman and Kuwait.", href: "/medical-appointments" },
      { title: "Jobs Abroad", detail: "Work-permit jobs in Turkey, Poland and Albania for Pakistani applicants.", href: "/jobs" },
    ],
    steps: [
      { title: "Message us on WhatsApp from Islamabad", detail: "WhatsApp +92 343 4762264 — tell us the service, your dates and number of travellers." },
      { title: "File and quotation in writing", detail: "We prepare your documents and confirm the full PKR price in writing before any payment." },
      { title: "Appointment or departure, supported", detail: "You attend your embassy appointment or travel to the departure city with every detail already shared on WhatsApp." },
    ],
    faqs: [
      { q: "How do I book an Umrah package from Islamabad?", a: "Message us on WhatsApp at +92 343 4762264 with your travel dates and number of travellers. December 2026 groups depart from Lahore and Karachi, and we arrange your travel from Islamabad with the same packages. Every booking is confirmed with a written quotation before any payment." },
      { q: "Can you help with an embassy appointment in Islamabad?", a: "We prepare your visit visa file, cover letter and appointment booking, and check your documents with you on WhatsApp before the appointment. The visa decision itself always rests with the embassy." },
      { q: "Do you have an office in Islamabad?", a: "Our office is in Lahore at 78 E Block, Architect Engineering Housing Society. Islamabad travellers are served on WhatsApp and by phone, with written quotations before any payment." },
      { q: "How much does a December 2026 Umrah package cost?", a: "December 2026 group prices depend on departure city, departure date, hotels and room type — every group on our Umrah Packages page shows sharing, quad, triple and double rates in PKR. The exact quote for travel from Islamabad is confirmed on WhatsApp before any payment." },
      { q: "Where is the AL BAHR HORIZON office?", a: `${OFFICE_FAQ_A} Travellers from Islamabad are served on WhatsApp and by phone.` },
    ],
  },
  {
    slug: "bahawalnagar",
    route: "/umrah-from-bahawalnagar",
    city: "Bahawalnagar",
    metaTitle: "Umrah from Bahawalnagar | Travel Agent | AL BAHR HORIZON",
    metaDescription:
      "Family and group Umrah packages for Bahawalnagar travellers, plus visit visas, GAMCA appointments and ticketing. WhatsApp +92 343 4762264.",
    heroHeadline: "Umrah & Travel Services for Bahawalnagar",
    heroSub:
      "December 2026 Umrah groups for families and groups from Bahawalnagar, plus visit visas, GAMCA/Wafid medical appointments, ticketing, jobs abroad and study in Germany — served from our Lahore office and booked on WhatsApp.",
    intro: [
      "Travellers from Bahawalnagar use AL BAHR HORIZON TRAVELS AND CONSULTANTS for Umrah packages, global visit visas, international ticketing, GAMCA/Wafid medical appointments, jobs abroad and study in Germany. Our office is in Lahore, and every service is booked on WhatsApp and by phone — with a written quotation before any payment.",
      "Families and groups from Bahawalnagar can book together — tell us the number of travellers on WhatsApp and we will quote sharing, quad, triple and double rates for your group. December 2026 Umrah groups depart from Lahore and Karachi.",
    ],
    focusTitle: "Bahawalnagar: family and group Umrah planning",
    focusBody: [
      "Most Bahawalnagar enquiries we plan for are family groups — parents travelling with adult children, or several households going together. The decisions that shape the price are room sharing and hotel distance from the Haram, and they are easier to settle when the whole group sees one written quotation with every traveller named. Send us the list of travellers on WhatsApp and we quote the group as one booking, room by room.",
      "For elderly parents, tell us about walking distance and wheelchair needs before choosing hotels; a slightly higher room rate near the Haram is usually kinder than a long walk five times a day. December groups depart from Lahore and Karachi, so we also plan how your group reaches the departure city together, in the same quotation.",
    ],
    checklistTitle: "Group booking checklist for Bahawalnagar families",
    checklist: [
      "One WhatsApp contact for the whole group, so quotations and vouchers reach a single person who shares them with everyone.",
      "Passport bio-data pages for every traveller, including children, before we quote — ages affect ticket and visa pricing.",
      "Room plan: who shares with whom (sharing, quad, triple or double) and any elderly traveller who needs a nearer hotel.",
      "Preferred departure city — Lahore or Karachi — and how the group will travel there together.",
    ],
    decemberNote:
      "December 2026 Umrah groups depart from Lahore and Karachi on Saudi Arabian Airlines and Fly Jinnah, with named Makkah & Madinah hotels and full PKR prices. Travellers from Bahawalnagar book the same packages — message us on WhatsApp for the latest departures and prices.",
    services: [
      { title: "Umrah Packages", detail: "Family and group bookings for Bahawalnagar travellers — sharing, quad, triple and double rates quoted room by room.", href: "/umrah-packages" },
      { title: "GAMCA / Wafid Medical Appointments", detail: "Gulf medical appointments for Bahawalnagar workers heading to Saudi Arabia, UAE, Qatar, Bahrain, Oman and Kuwait.", href: "/medical-appointments" },
      { title: "Global Visit Visas", detail: "Tourist and business visa files with embassy appointments and cover letters.", href: "/visit-visas" },
      { title: "International Air Ticketing", detail: "Group and family airfares with date-change support.", href: "https://wa.me/923434762264?text=Assalam-o-Alaikum%2C%20I%20want%20to%20book%20an%20air%20ticket.%20Please%20share%20the%20best%20fare." },
      { title: "Jobs Abroad", detail: "Work-permit jobs in Turkey, Poland and Albania for Pakistani applicants.", href: "/jobs" },
      { title: "Study Abroad", detail: "Study guidance for Germany, Italy, China, Hungary, South Korea and Turkey.", href: "/study-in-germany" },
    ],
    steps: [
      { title: "Send your group list on WhatsApp", detail: "WhatsApp +92 343 4762264 with every traveller's name, age and your preferred dates." },
      { title: "One written group quotation", detail: "Rooms, hotels, flights and the full PKR price for the group, confirmed in writing before any payment." },
      { title: "Travel together", detail: "Visa, tickets, hotels and Saudi transport arranged; your group contact receives every voucher on WhatsApp." },
    ],
    faqs: [
      { q: "How do I book an Umrah package from Bahawalnagar?", a: "Message us on WhatsApp at +92 343 4762264 with your travel dates and number of travellers. December 2026 groups depart from Lahore and Karachi, and we arrange your travel from Bahawalnagar with the same packages. Every booking is confirmed with a written quotation before any payment." },
      { q: "Can a whole family or group book together from Bahawalnagar?", a: "Yes. Send the list of travellers on WhatsApp and we quote sharing, quad, triple and double rooms for the group in one written quotation, with hotels and flights named." },
      { q: "My parents are elderly — which hotels should we choose?", a: "Tell us their walking ability when you enquire. We will point you to groups whose Makkah and Madinah hotels are nearer the Haram, as hotel distance is shown for every December group." },
      { q: "How much does a December 2026 Umrah package cost?", a: "December 2026 group prices depend on departure city, departure date, hotels and room type — every group on our Umrah Packages page shows sharing, quad, triple and double rates in PKR. The exact quote for travel from Bahawalnagar is confirmed on WhatsApp before any payment." },
      { q: "Where is the AL BAHR HORIZON office?", a: `${OFFICE_FAQ_A} Travellers from Bahawalnagar are served on WhatsApp and by phone.` },
    ],
  },
  {
    slug: "marla-chowk",
    route: "/umrah-from-marla-chowk",
    city: "Marla Chowk",
    metaTitle: "Umrah from Marla Chowk | Travel Agent | AL BAHR HORIZON",
    metaDescription:
      "Umrah packages, GAMCA/Wafid medical appointments, Gulf jobs and ticketing for Marla Chowk travellers. WhatsApp +92 343 4762264.",
    heroHeadline: "Umrah, Gulf Medical & Jobs for Marla Chowk",
    heroSub:
      "December 2026 Umrah groups, GAMCA/Wafid medical appointments for Gulf work, visit visas, ticketing, jobs abroad and study in Germany — served from our Lahore office and booked on WhatsApp.",
    intro: [
      "Travellers from Marla Chowk use AL BAHR HORIZON TRAVELS AND CONSULTANTS for Umrah packages, global visit visas, international ticketing, GAMCA/Wafid medical appointments, jobs abroad and study in Germany. Our office is in Lahore, and every service is booked on WhatsApp and by phone — with a written quotation before any payment.",
      "Travellers from Marla Chowk who are going to the Gulf for work can also book GAMCA/Wafid medical appointments with us at approved centres. December 2026 Umrah groups depart from Lahore and Karachi.",
    ],
    focusTitle: "Marla Chowk: the Gulf work route, step by step",
    focusBody: [
      "For many Marla Chowk travellers the journey is work in the Gulf — Saudi Arabia, UAE, Qatar, Bahrain, Oman or Kuwait. That route has a fixed order: the job and visa first, then the GAMCA/Wafid medical fitness appointment at an approved centre, then ticketing once the medical and visa are clear. We book the medical appointment through the official Wafid system and share your appointment slip and centre details on WhatsApp, so you travel for the medical only once, with the right documents.",
      "The same desk books December 2026 Umrah groups for families from Marla Chowk, departing Lahore and Karachi, and visit visa files for those travelling to see family abroad. Whatever the route, the quotation is written and shared before any payment — no verbal rates.",
    ],
    checklistTitle: "GAMCA medical checklist for Marla Chowk workers",
    checklist: [
      "Original passport valid at least six months, plus a passport copy and recent photographs.",
      "CNIC copy and your destination country and visa type or profession — the appointment is booked against these details.",
      "Do not book travel to the medical centre until we share the appointment slip with the centre name and date.",
      "Keep the medical result and appointment slip safe; your employer and visa process will ask for them.",
    ],
    decemberNote:
      "December 2026 Umrah groups depart from Lahore and Karachi on Saudi Arabian Airlines and Fly Jinnah, with named Makkah & Madinah hotels and full PKR prices. Travellers from Marla Chowk book the same packages — message us on WhatsApp for the latest departures and prices.",
    services: [
      { title: "GAMCA / Wafid Medical Appointments", detail: "Medical fitness appointments at approved centres for Marla Chowk workers going to the Gulf, booked through the official Wafid system.", href: "/medical-appointments" },
      { title: "Jobs Abroad", detail: "Work-permit jobs in Turkey, Poland and Albania — current openings and fees confirmed on WhatsApp.", href: "/jobs" },
      { title: "Umrah Packages", detail: "December 2026 family groups from Lahore & Karachi with named hotels and PKR prices.", href: "/umrah-packages" },
      { title: "International Air Ticketing", detail: "Labour and group ticketing with date-change support once your visa and medical are clear.", href: "https://wa.me/923434762264?text=Assalam-o-Alaikum%2C%20I%20want%20to%20book%20an%20air%20ticket.%20Please%20share%20the%20best%20fare." },
      { title: "Global Visit Visas", detail: "Tourist and business visa files, embassy appointments and cover letters.", href: "/visit-visas" },
      { title: "Study Abroad", detail: "Study guidance for Germany, Italy, China, Hungary, South Korea and Turkey.", href: "/study-in-germany" },
    ],
    steps: [
      { title: "Send your documents on WhatsApp", detail: "WhatsApp +92 343 4762264 with passport details, destination country and visa type or profession." },
      { title: "Appointment and quotation in writing", detail: "We book through the official Wafid system and confirm the rate in writing before any payment." },
      { title: "Attend the medical centre", detail: "You receive the appointment slip and centre details on WhatsApp and attend on the given date." },
    ],
    faqs: [
      { q: "How do I book a GAMCA medical appointment from Marla Chowk?", a: "Send your passport details, destination country and visa type or profession on WhatsApp at +92 343 4762264. We book through the official Wafid system and share your appointment slip and medical centre details." },
      { q: "Can I choose my GAMCA medical centre?", a: "The medical centre is assigned through the official Wafid system. We book the appointment and share the slip and centre details before you travel." },
      { q: "How do I book an Umrah package from Marla Chowk?", a: "Message us on WhatsApp at +92 343 4762264 with your travel dates and number of travellers. December 2026 groups depart from Lahore and Karachi, and we arrange your travel from Marla Chowk with the same packages, confirmed with a written quotation before any payment." },
      { q: "How much does a December 2026 Umrah package cost?", a: "December 2026 group prices depend on departure city, departure date, hotels and room type — every group on our Umrah Packages page shows sharing, quad, triple and double rates in PKR. The exact quote for travel from Marla Chowk is confirmed on WhatsApp before any payment." },
      { q: "Where is the AL BAHR HORIZON office?", a: `${OFFICE_FAQ_A} Travellers from Marla Chowk are served on WhatsApp and by phone.` },
    ],
  },
  {
    slug: "sahiwal",
    route: "/umrah-from-sahiwal",
    city: "Sahiwal",
    metaTitle: "Umrah from Sahiwal | Travel Agent | AL BAHR HORIZON",
    metaDescription:
      "Umrah groups, jobs abroad in Turkey, Poland & Albania, and study guidance for Sahiwal travellers. WhatsApp +92 343 4762264.",
    heroHeadline: "Umrah, Jobs Abroad & Study for Sahiwal",
    heroSub:
      "December 2026 Umrah groups, work-permit jobs in Turkey, Poland and Albania, study guidance, visit visas, GAMCA/Wafid appointments and ticketing — served from our Lahore office and booked on WhatsApp.",
    intro: [
      "Travellers from Sahiwal use AL BAHR HORIZON TRAVELS AND CONSULTANTS for Umrah packages, global visit visas, international ticketing, GAMCA/Wafid medical appointments, jobs abroad and study in Germany. Our office is in Lahore, and every service is booked on WhatsApp and by phone — with a written quotation before any payment.",
      "Travellers from Sahiwal can also ask about work-permit jobs in Turkey, Poland and Albania, and about study in Germany, Italy, China, Hungary, South Korea and Turkey. December 2026 Umrah groups depart from Lahore and Karachi.",
    ],
    focusTitle: "Sahiwal: work permits and study routes",
    focusBody: [
      "Alongside Umrah, Sahiwal enquiries often concern earning or studying abroad. For work, we handle work-permit jobs in Turkey, Poland and Albania: current openings, salary and fees are confirmed on WhatsApp before any payment, and the process steps — documents, permit, visa, ticket — are explained in writing so you know what happens at each stage and what it costs.",
      "For study, the first question is eligibility: your last qualification, grades and budget decide whether Germany, Italy, China, Hungary, South Korea or Turkey fits. Share your education details on WhatsApp and we will tell you honestly which routes are realistic before you spend anything on applications. December Umrah groups for Sahiwal families depart from Lahore and Karachi with the same written-quotation process.",
    ],
    checklistTitle: "Before you apply from Sahiwal",
    checklist: [
      "For jobs: passport, CNIC, education and experience documents, and the trade or profession you are applying for.",
      "For study: last qualification and marks, preferred country, and the budget your family has set for the first year.",
      "Ask for the full fee picture in writing — permit, visa, ticket and any advance — before paying anything.",
      "For Umrah: traveller list, room preference and preferred departure city, Lahore or Karachi.",
    ],
    decemberNote:
      "December 2026 Umrah groups depart from Lahore and Karachi on Saudi Arabian Airlines and Fly Jinnah, with named Makkah & Madinah hotels and full PKR prices. Travellers from Sahiwal book the same packages — message us on WhatsApp for the latest departures and prices.",
    services: [
      { title: "Jobs Abroad", detail: "Work-permit jobs in Turkey, Poland and Albania for Sahiwal applicants — openings, salary and fees confirmed in writing.", href: "/jobs" },
      { title: "Umrah Packages", detail: "December 2026 groups from Lahore & Karachi with named Makkah & Madinah hotels and PKR prices.", href: "/umrah-packages" },
      { title: "Study Abroad", detail: "Germany, Italy, China, Hungary, South Korea and Turkey — eligibility first, then applications and visa file.", href: "/study-in-germany" },
      { title: "GAMCA / Wafid Medical Appointments", detail: "Gulf medical fitness appointments at approved centres for Saudi Arabia, UAE, Qatar, Bahrain, Oman and Kuwait.", href: "/medical-appointments" },
      { title: "Global Visit Visas", detail: "Tourist and business visa files with embassy appointments and cover letters.", href: "/visit-visas" },
      { title: "International Air Ticketing", detail: "Airfares, labour ticketing and date-change support through airline partners.", href: "https://wa.me/923434762264?text=Assalam-o-Alaikum%2C%20I%20want%20to%20book%20an%20air%20ticket.%20Please%20share%20the%20best%20fare." },
    ],
    steps: [
      { title: "Tell us your route on WhatsApp", detail: "WhatsApp +92 343 4762264 — job, study or Umrah, with your documents or traveller details." },
      { title: "Written process and quotation", detail: "Steps, timeline and full PKR cost confirmed in writing before any payment." },
      { title: "Documents to departure", detail: "We prepare the file with you and stay in touch until your visa, appointment or flight." },
    ],
    faqs: [
      { q: "Which jobs abroad can Sahiwal applicants apply for?", a: "Work-permit jobs in Turkey, Poland and Albania. Current openings, salary and fees are confirmed on WhatsApp at +92 343 4762264 before any payment, with the full process explained in writing." },
      { q: "Can you assess my study eligibility from Sahiwal?", a: "Yes — share your last qualification, marks and preferred country on WhatsApp and we will tell you which of Germany, Italy, China, Hungary, South Korea or Turkey is realistic for your profile and budget." },
      { q: "How do I book an Umrah package from Sahiwal?", a: "Message us on WhatsApp at +92 343 4762264 with your travel dates and number of travellers. December 2026 groups depart from Lahore and Karachi, and we arrange your travel from Sahiwal with the same packages, confirmed with a written quotation before any payment." },
      { q: "How much does a December 2026 Umrah package cost?", a: "December 2026 group prices depend on departure city, departure date, hotels and room type — every group on our Umrah Packages page shows sharing, quad, triple and double rates in PKR. The exact quote for travel from Sahiwal is confirmed on WhatsApp before any payment." },
      { q: "Where is the AL BAHR HORIZON office?", a: `${OFFICE_FAQ_A} Travellers from Sahiwal are served on WhatsApp and by phone.` },
    ],
  },
  {
    slug: "pakpattan",
    route: "/umrah-from-pakpattan",
    city: "Pakpattan",
    metaTitle: "Umrah from Pakpattan | Travel Agent | AL BAHR HORIZON",
    metaDescription:
      "Umrah groups and study abroad guidance for Pakpattan travellers, plus visit visas and GAMCA appointments. WhatsApp +92 343 4762264.",
    heroHeadline: "Umrah & Study Abroad for Pakpattan",
    heroSub:
      "December 2026 Umrah groups, study guidance for Germany, Italy, China, Hungary, South Korea and Turkey, visit visas, GAMCA/Wafid appointments, jobs abroad and ticketing — booked on WhatsApp from our Lahore office.",
    intro: [
      "Travellers from Pakpattan use AL BAHR HORIZON TRAVELS AND CONSULTANTS for Umrah packages, global visit visas, international ticketing, GAMCA/Wafid medical appointments, jobs abroad and study in Germany. Our office is in Lahore, and every service is booked on WhatsApp and by phone — with a written quotation before any payment.",
      "Students from Pakpattan can ask about study in Germany, Italy, China, Hungary, South Korea and Turkey, with a free eligibility assessment. December 2026 Umrah groups depart from Lahore and Karachi.",
    ],
    focusTitle: "Pakpattan: students and family Umrah",
    focusBody: [
      "Pakpattan families often plan two journeys at once: Umrah for parents and study abroad for a son or daughter. For students we start with a free eligibility assessment — last qualification, grades, English level and family budget — and only then shortlist countries and courses, so applications go where admission is realistic. Germany, Italy, China, Hungary, South Korea and Turkey each have different entry requirements and costs, and we lay them side by side in writing.",
      "For Umrah, December 2026 groups depart Lahore and Karachi with named Makkah and Madinah hotels and sharing, quad, triple and double prices in PKR. Tell us the traveller list and room preference on WhatsApp and we quote the family as one booking, including how you reach the departure city.",
    ],
    checklistTitle: "Student and family checklist for Pakpattan",
    checklist: [
      "Students: matric/intermediate or degree documents, marks or CGPA, and any English test result you already have.",
      "Decide the first-year budget honestly — tuition plus living costs differ sharply between Germany, China and Turkey.",
      "Umrah families: passport pages for every traveller and who will share rooms with whom.",
      "One family WhatsApp contact for quotations, vouchers and application updates.",
    ],
    decemberNote:
      "December 2026 Umrah groups depart from Lahore and Karachi on Saudi Arabian Airlines and Fly Jinnah, with named Makkah & Madinah hotels and full PKR prices. Travellers from Pakpattan book the same packages — message us on WhatsApp for the latest departures and prices.",
    services: [
      { title: "Study Abroad", detail: "Free eligibility assessment for Pakpattan students — Germany, Italy, China, Hungary, South Korea and Turkey compared in writing.", href: "/study-in-germany" },
      { title: "Umrah Packages", detail: "December 2026 family groups from Lahore & Karachi, quoted room by room in PKR.", href: "/umrah-packages" },
      { title: "Global Visit Visas", detail: "Tourist and business visa files, embassy appointments and cover letters.", href: "/visit-visas" },
      { title: "Jobs Abroad", detail: "Work-permit jobs in Turkey, Poland and Albania for Pakistani applicants.", href: "/jobs" },
      { title: "GAMCA / Wafid Medical Appointments", detail: "Gulf medical fitness appointments at approved centres for Saudi Arabia, UAE, Qatar, Bahrain, Oman and Kuwait.", href: "/medical-appointments" },
      { title: "International Air Ticketing", detail: "Student, family and group airfares with date-change support.", href: "https://wa.me/923434762264?text=Assalam-o-Alaikum%2C%20I%20want%20to%20book%20an%20air%20ticket.%20Please%20share%20the%20best%20fare." },
    ],
    steps: [
      { title: "Share your profile on WhatsApp", detail: "WhatsApp +92 343 4762264 — student documents for assessment, or your Umrah traveller list." },
      { title: "Assessment and written quotation", detail: "Eligible routes or package options with full PKR costs, confirmed in writing before any payment." },
      { title: "Application or departure", detail: "We prepare applications and visa files with you, or arrange the full Umrah journey until departure." },
    ],
    faqs: [
      { q: "Is the study eligibility assessment really free for Pakpattan students?", a: "Yes. Share your last qualification, grades and preferred country on WhatsApp at +92 343 4762264 and we assess which of Germany, Italy, China, Hungary, South Korea or Turkey fits your profile before any application is started." },
      { q: "How do I book an Umrah package from Pakpattan?", a: "Message us on WhatsApp at +92 343 4762264 with your travel dates and number of travellers. December 2026 groups depart from Lahore and Karachi, and we arrange your travel from Pakpattan with the same packages, confirmed with a written quotation before any payment." },
      { q: "Can parents' Umrah and a student's application be handled together?", a: "Yes — many Pakpattan families plan both with us. One consultant keeps the Umrah booking and the study application in step, with every quotation in writing on WhatsApp." },
      { q: "How much does a December 2026 Umrah package cost?", a: "December 2026 group prices depend on departure city, departure date, hotels and room type — every group on our Umrah Packages page shows sharing, quad, triple and double rates in PKR. The exact quote for travel from Pakpattan is confirmed on WhatsApp before any payment." },
      { q: "Where is the AL BAHR HORIZON office?", a: `${OFFICE_FAQ_A} Travellers from Pakpattan are served on WhatsApp and by phone.` },
    ],
  },
];

export function getCity(slug: string): FocusCity {
  const city = CITIES.find((c) => c.slug === slug);
  if (!city) throw new Error(`Unknown focus city: ${slug}`);
  return city;
}
