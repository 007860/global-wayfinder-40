import { Link } from "@tanstack/react-router";
import { BRANCH_ADDRESS, LEAD_EMAIL, WHATSAPP_URL } from "@/lib/countries";
import { SocialIcons } from "./SocialIcons";
import { BrandLogo } from "./BrandLogo";
import { LicenceDisclosure } from "./LicenceDisclosure";

/* Compact grouped footer nav: every page stays one tap away, but the
   old 18-row single column is now three short groups in a 2-column
   grid, so the mobile footer is roughly half the height. */
const FOOTER_GROUPS: {
  title: string;
  links: { to: string; label: string }[];
}[] = [
  {
    title: "Services",
    links: [
      { to: "/umrah-packages", label: "Umrah Packages" },
      { to: "/visit-visas", label: "Visit Visa Prices" },
      { to: "/medical-appointments", label: "GAMCA Medical" },
      { to: "/jobs", label: "Jobs Abroad" },
      { to: "/corporate-travel", label: "Corporate Travel" },
      { to: "/countries", label: "Visa Destinations" },
    ],
  },
  {
    title: "Study Abroad",
    links: [
      { to: "/study-in-germany", label: "Study in Germany" },
      { to: "/study-in-italy", label: "Study in Italy" },
      { to: "/study-in-china", label: "Study in China" },
      { to: "/study-in-hungary", label: "Study in Hungary" },
      { to: "/study-in-south-korea", label: "Study in South Korea" },
      { to: "/study-in-turkey", label: "Study in Turkey" },
    ],
  },
  {
    title: "Company",
    links: [
      { to: "/", label: "Home" },
      { to: "/about", label: "About Us" },
      { to: "/b2b", label: "B2B Partner Portal" },
      { to: "/contact", label: "Contact Us" },
      { to: "/blogs", label: "Travel Briefs" },
      { to: "/privacy", label: "Privacy Policy" },
    ],
  },
];

function FooterNav() {
  return (
    <nav aria-label="Footer" className="flex flex-col gap-5">
      {FOOTER_GROUPS.map((group) => (
        <div key={group.title}>
          <h5
            className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.18em]"
            style={{ color: "var(--primary)" }}
          >
            {group.title}
          </h5>
          <div className="grid grid-cols-2 gap-x-3">
            {group.links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="w-full rounded-full px-2.5 py-2 hover:bg-white/5"
                style={{ lineHeight: 1.3, minHeight: 36 }}
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

export function SiteFooter() {
  return (
    <footer className="portal-footer">
      <div className="footer-grid">
        <div>
          <h3 className="sr-only">AL BAHR HORIZON TRAVELS AND CONSULTANTS</h3>
          <BrandLogo variant="dark" />
          <p>
            Your trusted partner for global visas, pilgrimage and exceptional
            journeys. Personally guided, from start to finish.
          </p>
          <p>
            Serving travellers across Pakistan —{" "}
            <Link to="/umrah-from-lahore">Lahore</Link> ·{" "}
            <Link to="/umrah-from-islamabad">Islamabad</Link> ·{" "}
            <Link to="/umrah-from-bahawalnagar">Bahawalnagar</Link> ·{" "}
            <Link to="/umrah-from-marla-chowk">Marla Chowk</Link> ·{" "}
            <Link to="/umrah-from-sahiwal">Sahiwal</Link> ·{" "}
            <Link to="/umrah-from-pakpattan">Pakpattan</Link>
          </p>
          <SocialIcons />
        </div>
        <div>
          <h4>EXPLORE AL BAHR HORIZON</h4>
          <FooterNav />
        </div>
        <div>
          <h4>LET’S TALK TRAVEL</h4>
          <p>{BRANCH_ADDRESS}</p>
          <a href="tel:+923434762264">+92 343 4762264</a>
          <br />
          <a href={`mailto:${LEAD_EMAIL}`}>{LEAD_EMAIL}</a>
          <br />
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
            Message our travel desk →
          </a>
        </div>
      </div>
      <LicenceDisclosure variant="footer" />
      <div className="footer-bottom">
        <span>
          © 2026 AL BAHR HORIZON TRAVELS AND CONSULTANTS. All rights reserved.
        </span>
        <span>SECP registered Private Limited Company · Pakistan</span>
      </div>
    </footer>
  );
}
