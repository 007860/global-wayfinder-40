/**
 * Honest licence / intermediary disclosure (evening audit 14 Dec 2026, E-C1).
 * Al-Bahr is SECP-registered but does not yet hold DTS, IATA, MoRA or OEP
 * licences in its own name — regulated services are arranged through
 * verified/licensed partners, and Hajj packages are not currently offered.
 * Keep this wording truthful; update it the day any licence is granted.
 */
export const LICENCE_DISCLOSURE =
  "AL-BAHR HORIZON TRAVELS & CONSULTANTS (PRIVATE) LIMITED is a SECP-registered private limited company based in Lahore. We arrange Umrah packages through verified Umrah operators, air tickets through airline and supplier partners, GAMCA/Wafid medical appointments through the official Wafid system, and overseas employment and visa services through licensed partners and official channels. We do not hold a DTS travel-agency licence, IATA accreditation, MoRA Umrah-operator attestation, or a Bureau of Emigration Overseas Employment Promoter licence in our own name; where a licence is required, the service is provided by the licensed partner, whose details are shared in your written quotation before any payment. Hajj packages are not currently offered.";

export function LicenceDisclosure({ variant = "page" }: { variant?: "page" | "footer" }) {
  if (variant === "footer") {
    return (
      <p className="footer-disclosure" style={{ fontSize: 12, lineHeight: 1.7, opacity: 0.85, marginTop: 16 }}>
        {LICENCE_DISCLOSURE} Questions? WhatsApp +92 343 4762264.
      </p>
    );
  }
  return (
    <section aria-label="Licence and partner disclosure" className="border-t border-control bg-background">
      <div className="mx-auto max-w-[1280px] px-5 py-8 sm:px-8">
        <p className="mb-2 text-[9px] font-bold tracking-[1.6px] text-gold">LICENCE &amp; PARTNER DISCLOSURE</p>
        <p className="max-w-3xl text-sm leading-[1.85] text-muted-foreground">
          {LICENCE_DISCLOSURE} Questions? WhatsApp +92 343 4762264.
        </p>
      </div>
    </section>
  );
}
