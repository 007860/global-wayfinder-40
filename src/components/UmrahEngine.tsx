import { useMemo, useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Hotel, Plane, ShieldCheck, Bus, BookOpen, BedDouble, X, MessageCircle, Check } from "lucide-react";
import { OCCS, DISTANCE_BANDS, MAKKAH_HOTELS, MADINAH_HOTELS, fmtPKR, type Occ, type UmrahPkg, type Hotel as HotelT } from "@/lib/umrah-packages";
import { umrahPackagesQuery, toUmrahPkg, fmtDate } from "@/lib/listings";
import { useModalA11y } from "@/hooks/use-modal-a11y";
import {
  TurnstileWidget,
  turnstileEnabled,
  verifyTurnstileTokenClient,
  TURNSTILE_REQUIRED_MESSAGE,
  TURNSTILE_FAILED_MESSAGE,
} from "./Turnstile";

const WA = "923434762264";
const FEATURES = [
  { icon: ShieldCheck, label: "Visa & Insurance" },
  { icon: Plane, label: "Return Ticket" },
  { icon: BedDouble, label: "Accommodation" },
  { icon: Bus, label: "KSA Transport" },
  { icon: BookOpen, label: "Ziarat & Guidance" },
];

type Summary = { type: string; ref: string; date: string; airline: string; makkah: string; madinah: string; occ: string; rate: string };

export function UmrahEngine({ packages: staticPackages, embedded = false }: { packages?: UmrahPkg[]; embedded?: boolean }) {
  const { data: rows, isLoading, isError } = useQuery({ ...umrahPackagesQuery, enabled: !staticPackages });
  const loadingPackages = !staticPackages && isLoading;
  const packagesError = !staticPackages && isError;
  const allPackages = staticPackages ?? (rows ?? []).map(toUmrahPkg);
  // Fallback only: the server already filters expired packages out of the
  // query (see getUmrahPackages in listings.functions.ts), so departed
  // packages never reach the page. This filter covers cached/stale data.
  // Packages with no date stay visible as "departure on request".
  const today = new Date().toISOString().slice(0, 10);
  const packages = allPackages.filter((p) => !p.departureDate || p.departureDate >= today);
  const [tab, setTab] = useState<"standard" | "custom">("standard");
  const [booking, setBooking] = useState<Summary | null>(null);
  return (
    <section className={embedded ? "relative rounded-md border border-control bg-background px-4 py-8 text-foreground sm:px-6" : "relative border-b border-control bg-background px-5 py-12 text-foreground sm:px-8 sm:py-[72px]"}>
      <div className={embedded ? "" : "mx-auto max-w-[1280px]"}>
      <div className="mb-6 text-center">
        <p className="text-[11px] font-bold tracking-[1.6px] text-gold">UMRAH 1448 H · FROM {([...new Set(packages.map((x) => x.departureCity).filter(Boolean))].join(" & ") || "Lahore & Karachi").toUpperCase()}</p>
        <h2 className="mt-2 font-display text-[29px] leading-tight sm:text-[35px]">Umrah <span className="text-gold-gradient">Booking Engine</span></h2>
      </div>
      <div className="flex gap-3 overflow-x-auto px-1.5 py-3 mb-4 justify-start sm:justify-center">
        {([["standard", `Verified Packages (${packages.length})`], ["custom", "Custom Package Builder"]] as const).map(([k, l]) => (
          <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)} className={`min-h-11 shrink-0 rounded-md border px-5 py-2.5 text-sm font-semibold transition-colors ${tab === k ? "border-gold bg-gold-gradient text-[var(--midnight)] shadow-gold" : "border-control bg-card text-foreground shadow-sm hover:border-gold hover:bg-background"}`}>{l}</button>
        ))}
      </div>
      {tab === "standard" ? <Standard packages={packages} loading={loadingPackages} error={packagesError} onBook={setBooking} /> : <Custom onBook={setBooking} />}
      {booking && <BookingModal s={booking} onClose={() => setBooking(null)} />}
      </div>
    </section>
  );
}

function Chips<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { key: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="mb-2 text-[11px] font-bold tracking-[1.6px] text-gold">{label}</p>
      <div className="flex gap-3 overflow-x-auto px-1.5 py-3">
        {options.map((o) => (
          <button key={o.key} aria-pressed={value === o.key} onClick={() => onChange(o.key)} className={`min-h-10 shrink-0 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${value === o.key ? "border-gold bg-accent text-foreground" : "border-control bg-card text-muted-foreground hover:border-gold hover:text-foreground"}`}>{o.label}</button>
        ))}
      </div>
    </div>
  );
}

function Standard({ packages, loading = false, error = false, onBook }: { packages: UmrahPkg[]; loading?: boolean; error?: boolean; onBook: (s: Summary) => void }) {
  const [flyer, setFlyer] = useState<UmrahPkg | null>(null);
  const [mk, setMk] = useState<string>("all");
  const [md, setMd] = useState<string>("all");
  const [occ, setOcc] = useState<Occ>("sharing");
  const list = useMemo(() => {
    if (mk === "all" && md === "all") return packages;
    const tm = DISTANCE_BANDS.find((b) => b.key === mk)?.test;
    const td = DISTANCE_BANDS.find((b) => b.key === md)?.test;
    return packages.filter((p) =>
      (mk === "all" || (p.makkah.min != null && tm?.(p.makkah.min))) &&
      (md === "all" || (p.madinah.min != null && td?.(p.madinah.min))),
    );
  }, [packages, mk, md]);
  const bands = DISTANCE_BANDS.map((b) => ({ key: b.key as string, label: b.label }));

  const book = (p: UmrahPkg, selectedOcc: Occ = occ) => onBook({
    type: `Umrah Package ${p.no} (${p.monthLabel ?? "Departure on request"})`,
    ref: p.posterNo ? `#${p.posterNo}${p.sourceRef ? ` · Ref ${p.sourceRef}` : ""}` : p.sourceRef ? `Ref ${p.sourceRef}` : `Package ${p.no}`,
    date: p.departureDate ? fmtDate(p.departureDate) : "On request",
    airline: p.airline,
    makkah: `${p.makkah.name} (${p.makkah.dist})${p.makkahNights != null ? ` · ${p.makkahNights}N` : ""}`,
    madinah: `${p.madinah.name} (${p.madinah.dist})${p.madinahNights != null ? ` · ${p.madinahNights}N` : ""}`,
    occ: OCCS.find((o) => o.key === selectedOcc)!.label,
    rate: p.prices[selectedOcc].toLocaleString("en-US"),
  });

  return (
    <div>
      <div className="mb-6 grid gap-4 rounded-md border border-control bg-card p-4 shadow-sm sm:p-5">
        <Chips label="MAKKAH HOTEL DISTANCE" value={mk} onChange={setMk} options={bands} />
        <Chips label="MADINAH HOTEL DISTANCE" value={md} onChange={setMd} options={bands} />
        <Chips label="ROOM OCCUPANCY" value={occ} onChange={setOcc} options={OCCS} />
      </div>
      {loading && packages.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground" role="status">Loading packages…</p>}
      {!loading && error && packages.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground" role="alert">Packages could not be loaded right now. Please refresh, or ask us on WhatsApp for the latest departures.</p>}
      {!loading && !error && packages.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No packages are published right now — new verified packages are added regularly. Ask us on WhatsApp for the latest departures.</p>}
      {packages.length > 0 && list.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No package matches these distances — try another filter.</p>}
      <div className="grid md:grid-cols-2 gap-4">
        {list.map((p) => (
          <div key={p.id} className="group rounded-md border border-control bg-card p-5 text-left shadow-sm transition-all hover:-translate-y-1 hover:border-gold">
            <div className="flex items-center justify-between mb-3">
              <span className="font-display text-2xl text-foreground">Package {p.no}</span>
              <span className="rounded-md bg-accent px-2.5 py-1 text-[11px] font-bold tracking-widest text-gold-deep">{p.airline.toUpperCase()}</span>
            </div>
            <p className="mb-2 text-[11px] text-muted-foreground">
              {p.departureDate ? `Depart ${fmtDate(p.departureDate)}` : "Departure on request"}
              {p.returnDate ? ` · Return ${fmtDate(p.returnDate)}` : ""}
              {p.nightsLabel ? ` · ${p.nightsLabel}` : ""}
              {p.posterNo ? ` · ${p.posterNo}` : ""}
            </p>
            <HotelLine city={`Makkah${p.makkahNights != null ? ` · ${p.makkahNights}N` : ""}`} h={p.makkah} />
            <HotelLine city={`Madinah${p.madinahNights != null ? ` · ${p.madinahNights}N` : ""}`} h={p.madinah} />
            <div className="mt-2 space-y-0.5 text-[11px] text-muted-foreground">{p.flights.map((f) => <p key={f}>✈ {f}</p>)}</div>
            <div className="mt-4 grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Select room occupancy">
              {OCCS.map((o) => (
                <button key={o.key} type="button" role="radio" aria-checked={o.key === occ} aria-label={`Select ${o.label} — PKR ${p.prices[o.key].toLocaleString("en-US")}`} onClick={() => setOcc(o.key)} className={`min-h-11 rounded-md border px-2 py-2 text-center transition-all hover:border-gold focus-visible:outline-3 focus-visible:outline-[var(--primary)] ${o.key === occ ? "border-gold bg-gold-gradient text-[var(--midnight)] shadow-gold ring-2 ring-[var(--primary)]" : "border-control bg-secondary text-muted-foreground hover:bg-accent hover:text-foreground"}`}>
                  <div className="text-[11px] uppercase tracking-wider">{o.key === occ ? "✓ " : ""}{o.label.split(" ")[0]}</div>
                  <div className="text-xs font-bold tabular-nums">{p.prices[o.key].toLocaleString("en-US")}</div>
                </button>
              ))}
            </div>
            <div className="mt-4 flex items-end justify-between">
              <div><p className="text-[11px] font-bold tracking-widest text-muted-foreground">PER HEAD</p><p className="font-display text-xl tabular-nums text-gold-deep">{fmtPKR(p.prices[occ])}</p></div>
              <div className="flex gap-2"><button type="button" onClick={() => setFlyer(p)} className="inline-flex min-h-10 items-center gap-1 rounded-md border border-control bg-card px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm transition-colors hover:border-gold hover:bg-secondary"><ImageIcon className="size-3.5" />View Flyer</button><button type="button" onClick={() => book(p)} className="btn-book inline-flex min-h-10 items-center gap-1 rounded-md bg-[#25D366] px-3 py-1.5 text-xs font-bold text-[var(--midnight)]"><MessageCircle className="size-3.5" />Book Now</button></div>
            </div>
            <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 border-t border-control pt-3">
              {FEATURES.map(({ icon: I, label }) => <span key={label} className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"><I className="size-3 text-gold" />{label}</span>)}
            </div>
          </div>
        ))}
      </div>
      {flyer && <Flyer p={flyer} initialOcc={occ} onClose={() => setFlyer(null)} onBook={(sel) => { setFlyer(null); setOcc(sel); book(flyer, sel); }} />}
      <p className="mt-6 text-center text-[11px] text-muted-foreground">Prices in PKR, non-refundable · If taxes or fuel charges change, the difference is charged accordingly · If a case has to be sent to the embassy/operator for extra processing, any extra charge is confirmed with you at the prevailing rate before booking</p>
    </div>
  );
}

function Flyer({ p, initialOcc, onClose, onBook }: { p: UmrahPkg; initialOcc: Occ; onClose: () => void; onBook: (sel: Occ) => void }) {
  const [sel, setSel] = useState<Occ>(initialOcc ?? "sharing");
  const dialogRef = useModalA11y(onClose);
  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[rgba(11,37,69,0.55)] backdrop-blur-sm" onClick={onClose} />
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={`Umrah Package ${p.no} flyer`} className="relative max-h-[92dvh] w-full max-w-sm overflow-y-auto overscroll-contain rounded-md border border-control bg-card text-foreground shadow-elev outline-none">
        <button onClick={onClose} aria-label="Close flyer" className="absolute right-2 top-2 z-10 flex size-11 items-center justify-center rounded-md text-[var(--midnight)] transition-colors hover:bg-white/25"><X className="size-5" /></button>
        <div className="bg-gold-gradient py-4 text-center text-[var(--midnight)]"><p className="text-[11px] tracking-[0.3em] font-bold">AL BAHR HORIZON · UMRAH 1448 H</p><p className="font-display text-3xl">Package {p.no}</p><p className="text-xs font-semibold">{p.nightsLabel ?? "Umrah Package"} · {p.monthLabel || "Departure on request"} · From {p.departureCity ?? "Lahore"}</p></div>
        <div className="p-5 space-y-3 text-sm">
          {p.posterNo && <p className="text-center text-[11px] font-semibold text-gold">{p.posterNo}{p.sourceRef ? ` · Ref ${p.sourceRef}` : ""}</p>}
          <p className="flex gap-2"><Plane className="mt-0.5 size-4 shrink-0 text-gold" />{p.airline.toUpperCase()}</p>
          <div className="space-y-0.5 text-[11px] text-muted-foreground">{p.flights.map((f) => <p key={f}>✈ {f}</p>)}</div>
          <HotelLine city={`Makkah${p.makkahNights != null ? ` · ${p.makkahNights}N` : ""}`} h={p.makkah} />
          <HotelLine city={`Madinah${p.madinahNights != null ? ` · ${p.madinahNights}N` : ""}`} h={p.madinah} />
          <p className="text-center text-[11px] font-semibold text-muted-foreground">Select your room type:</p>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Select room occupancy">{OCCS.map((o) => <button key={o.key} type="button" role="radio" aria-checked={sel === o.key} onClick={() => setSel(o.key)} className={`min-h-11 rounded-md border p-2 text-center transition-all hover:border-gold focus-visible:outline-3 focus-visible:outline-[var(--primary)] ${sel === o.key ? "border-gold bg-gold-gradient text-[var(--midnight)] shadow-gold ring-2 ring-[var(--primary)]" : "border-control bg-secondary hover:bg-accent"}`}><p className={`text-[11px] font-bold uppercase tracking-wider ${sel === o.key ? "text-[var(--midnight)]" : "text-gold"}`}>{sel === o.key ? "✓ Selected · " : ""}{o.label}</p><p className="font-bold tabular-nums">{fmtPKR(p.prices[o.key])}</p></button>)}</div>
          <p className="text-center text-[11px] text-muted-foreground">Visa · Ticket · Hotels · Transport · Ziarat · Per person rates</p>
          <button onClick={() => onBook(sel)} className="btn-book inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-[#25D366] py-2.5 font-bold text-[var(--midnight)]"><MessageCircle className="size-4" />Book Now — {OCCS.find((o) => o.key === sel)!.label} · {fmtPKR(p.prices[sel])}</button>
          <p className="text-center text-[11px] text-muted-foreground">03434762264 · 03257938125</p>
        </div>
      </div>
    </div>
  );
}

function HotelLine({ city, h }: { city: string; h: HotelT }) {
  return (
    <p className="flex items-start gap-2 text-sm mb-1.5">
      <Hotel className="mt-0.5 size-4 shrink-0 text-gold" />
      <span><span className="text-xs font-semibold text-muted-foreground">{city}: </span>{h.name} <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-gold"><BadgeCheck className="size-3" />{h.dist}</span>{h.note && <span className="block text-[11px] text-muted-foreground">{h.note}</span>}</span>
    </p>
  );
}

function Custom({ onBook }: { onBook: (s: Summary) => void }) {
  const [step, setStep] = useState(1);
  const [mk, setMk] = useState<HotelT | null>(null);
  const [md, setMd] = useState<HotelT | null>(null);
  const [dur, setDur] = useState("21 Days");
  const [nights, setNights] = useState("");
  const [occ, setOcc] = useState<Occ>("quad");
  const duration = dur === "Custom" ? `${nights || "?"} Nights (custom)` : dur;
  const pick = (h: HotelT, sel: HotelT | null, set: (h: HotelT) => void) => (
    <button key={h.name} onClick={() => { set(h); setStep((s) => s + 1); }} className={`min-h-11 rounded-md border p-3 text-left transition-colors ${sel?.name === h.name ? "border-gold bg-accent" : "border-control bg-card hover:border-gold hover:bg-secondary"}`}>
      <p className="font-semibold text-sm">{h.name}</p><p className="text-xs font-semibold text-gold">{h.dist}</p>{h.note && <p className="text-[11px] text-muted-foreground">{h.note}</p>}
    </button>
  );
  return (
    <div className="rounded-md border border-control bg-card p-5 shadow-sm">
      <div className="flex gap-2 mb-5">{[1, 2, 3, 4].map((n) => <button key={n} onClick={() => setStep(n)} className={`relative h-11 flex-1 rounded-md after:absolute after:inset-x-0 after:top-1/2 after:h-1.5 after:-translate-y-1/2 after:rounded-full ${n <= step ? "after:bg-[#d4af37]" : "after:bg-[#c3cedb]"}`} aria-label={`Step ${n}`} />)}</div>
      <p className="mb-3 text-[11px] font-bold tracking-[1.6px] text-gold">STEP {step} OF 4</p>
      {step === 1 && <><h3 className="font-display text-xl mb-3">Choose your Makkah hotel</h3><div className="grid sm:grid-cols-2 gap-2">{MAKKAH_HOTELS.map((h) => pick(h, mk, setMk))}</div></>}
      {step === 2 && <><h3 className="font-display text-xl mb-3">Choose your Madinah hotel</h3><div className="grid sm:grid-cols-2 gap-2">{MADINAH_HOTELS.map((h) => pick(h, md, setMd))}</div></>}
      {step === 3 && <div className="space-y-4">
        <h3 className="font-display text-xl">Room type &amp; duration</h3>
        <Chips label="DURATION" value={dur} onChange={setDur} options={[{ key: "15 Days", label: "15 Days" }, { key: "21 Days", label: "21 Days" }, { key: "Custom", label: "Custom Nights" }]} />
        {dur === "Custom" && <input type="number" min={5} max={40} value={nights} onChange={(e) => setNights(e.target.value)} placeholder="Total nights" className="min-h-11 w-40 rounded-md border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/30" />}
        <Chips label="OCCUPANCY" value={occ} onChange={setOcc} options={OCCS} />
        <button onClick={() => setStep(4)} className="min-h-11 rounded-md bg-gold-gradient px-5 py-2.5 text-sm font-bold text-[var(--midnight)] shadow-gold transition-opacity hover:opacity-90">See summary</button>
      </div>}
      {step === 4 && <div>
        <h3 className="font-display text-xl mb-3">Your custom package</h3>
        <ul className="space-y-1.5 text-sm mb-4">
          <li><Check className="inline size-4 text-gold" /> Makkah: {mk ? `${mk.name} (${mk.dist})` : "Not selected"}</li>
          <li><Check className="inline size-4 text-gold" /> Madinah: {md ? `${md.name} (${md.dist})` : "Not selected"}</li>
          <li><Check className="inline size-4 text-gold" /> Duration: {duration}</li>
          <li><Check className="inline size-4 text-gold" /> Room: {OCCS.find((o) => o.key === occ)!.label}</li>
        </ul>
        <div className="mb-4 rounded-md border border-[#ecdc9f] bg-[#fdf8e7] p-4"><p className="text-[11px] font-bold tracking-widest text-[#5c4a08]">ESTIMATED RATE</p><p className="font-display text-lg">Final quote on WhatsApp</p><p className="text-xs leading-relaxed text-muted-foreground">Our consultant confirms today's hotel &amp; airline rates for your exact selection.</p></div>
        <button disabled={!mk || !md} onClick={() => onBook({ type: "Custom Package", ref: "Custom Package Builder", date: "Flexible", airline: "Custom", makkah: `${mk!.name} (${mk!.dist})`, madinah: `${md!.name} (${md!.dist})`, occ: `${OCCS.find((o) => o.key === occ)!.label} · ${duration}`, rate: "Quote requested" })} className="btn-book min-h-12 w-full rounded-md bg-[#25D366] py-3 font-bold text-[var(--midnight)] disabled:opacity-40">Request this package</button>
      </div>}
    </div>
  );
}

function BookingModal({ s, onClose }: { s: Summary; onClose: () => void }) {
  const [f, setF] = useState({ name: "", phone: "", city: "", date: "", pax: "1" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const [to, setTo] = useState(WA);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [waFallback, setWaFallback] = useState<string | null>(null);
  const dialogRef = useModalA11y<HTMLFormElement>(onClose);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim() || !f.phone.trim() || !f.city.trim()) return toast.error("Please fill name, WhatsApp number and city.");
    if (turnstileEnabled && !turnstileToken) return toast.error(TURNSTILE_REQUIRED_MESSAGE);
    const msg = `Assalamualaikum AL BAHR HORIZON, I am interested in Umrah Package ${s.ref}, departing on ${s.date === "On request" ? "a flexible date" : s.date}. Please confirm the current rate and availability.\n\n📌 PACKAGE SUMMARY:\n- Package: ${s.type}\n- Airline: ${s.airline}\n- Makkah Hotel: ${s.makkah}\n- Madinah Hotel: ${s.madinah}\n- Room Occupancy: ${s.occ}\n- Advertised Rate: ${s.rate === "Quote requested" ? s.rate : `PKR ${s.rate}/-`}\n\n👤 CLIENT INFO:\n- Name: ${f.name}\n- Phone: ${f.phone}\n- City: ${f.city}\n- Preferred Travel Date: ${f.date || "Flexible"}\n- Total Persons: ${f.pax}\n\nKripya Mujhse Jald Rabta Karein.`;
    const waUrl = `https://wa.me/${to}?text=${encodeURIComponent(msg)}`;
    if (!turnstileEnabled) {
      window.open(waUrl, "_blank", "noopener,noreferrer");
      // Honest wording: nothing is sent until the user presses Send
      // in WhatsApp. Keep the form open so details are not lost if
      // the WhatsApp tab was blocked or closed.
      toast.info("WhatsApp opened — press Send there to complete your booking request.");
      return;
    }
    // Turnstile on: the token must be verified server-side before we
    // hand over to WhatsApp. Open the tab inside the click gesture
    // (popup blockers), verify, then navigate it — or close it and
    // ask for a fresh security check.
    const opened = window.open("about:blank", "_blank");
    const verified = await verifyTurnstileTokenClient(turnstileToken, "umrah-booking");
    setTurnstileReset((n) => n + 1); // token is single-use
    if (!verified) {
      opened?.close();
      return toast.error(TURNSTILE_FAILED_MESSAGE);
    }
    if (opened) {
      opened.opener = null;
      opened.location.href = waUrl;
      toast.info("WhatsApp opened — press Send there to complete your booking request.");
    } else {
      setWaFallback(waUrl);
      toast.error("WhatsApp could not open automatically — please use the button below.");
    }
  };
  const inp = "min-h-11 w-full rounded-md border border-input bg-background px-3 py-2.5 text-base text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-ring/30";
  return (
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-[rgba(11,37,69,0.55)]" onClick={onClose} />
      <form ref={dialogRef} role="dialog" aria-modal="true" aria-label={`Confirm booking — ${s.type}`} onSubmit={submit} className="relative max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-md border border-control bg-card p-6 text-foreground shadow-elev outline-none sm:max-w-md sm:rounded-md">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-md border border-control bg-card text-foreground shadow-sm transition-colors hover:bg-secondary"><X className="size-5" /></button>
        <p className="text-[11px] font-bold tracking-[1.6px] text-gold">CONFIRM BOOKING</p>
        <h3 className="font-display text-xl mt-1">{s.type}</h3>
        <p className="text-xs leading-relaxed text-muted-foreground mt-1">{s.ref} · {s.occ} · {s.rate === "Quote requested" ? s.rate : `PKR ${s.rate}/-`}</p>
        <div className="grid gap-3 mt-5">
          <input className={inp} placeholder="Full Name *" value={f.name} onChange={set("name")} required maxLength={80} />
          <input className={inp} placeholder="WhatsApp Number *" value={f.phone} onChange={set("phone")} required maxLength={20} inputMode="tel" />
          <input className={inp} placeholder="City / Location *" value={f.city} onChange={set("city")} required maxLength={60} />
          <div className="grid grid-cols-2 gap-3">
            <input className={inp} type="date" value={f.date} onChange={set("date")} aria-label="Expected travel date" />
            <input className={inp} type="number" min={1} max={50} value={f.pax} onChange={set("pax")} aria-label="Total passengers" />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 text-xs">{[["923434762264", "Office 03434762264"], ["923257938125", "CEO 03257938125"]].map(([n, l]) => <button key={n} type="button" onClick={() => setTo(n)} className={`min-h-11 rounded-md border px-2 py-2 font-semibold transition-colors ${to === n ? "border-gold bg-accent text-foreground" : "border-control bg-card text-muted-foreground hover:border-gold hover:text-foreground"}`}>{l}</button>)}</div>
        <TurnstileWidget action="umrah-booking" onToken={setTurnstileToken} resetSignal={turnstileReset} className="mt-3" />
        <button type="submit" className="btn-book mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-[#25D366] py-3 font-bold text-[var(--midnight)]"><MessageCircle className="size-5" />Confirm &amp; Send on WhatsApp</button>
        {waFallback && (
          <a href={waFallback} target="_blank" rel="noopener noreferrer" className="btn-book mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-control bg-card px-4 py-2.5 text-sm font-bold text-foreground">
            <MessageCircle className="size-4" /> Open WhatsApp
          </a>
        )}
      </form>
    </div>
  );
}
