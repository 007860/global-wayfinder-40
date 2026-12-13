import { useMemo, useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Hotel, Plane, ShieldCheck, Bus, BookOpen, BedDouble, X, MessageCircle, Check } from "lucide-react";
import { OCCS, DISTANCE_BANDS, MAKKAH_HOTELS, MADINAH_HOTELS, fmtPKR, type Occ, type UmrahPkg, type Hotel as HotelT } from "@/lib/umrah-packages";
import { umrahPackagesQuery, toUmrahPkg, fmtDate } from "@/lib/listings";

const WA = "923434762264";
const FEATURES = [
  { icon: ShieldCheck, label: "Visa & Insurance" },
  { icon: Plane, label: "Return Ticket" },
  { icon: BedDouble, label: "Accommodation" },
  { icon: Bus, label: "KSA Transport" },
  { icon: BookOpen, label: "Ziarat & Guidance" },
];

type Summary = { type: string; ref: string; date: string; airline: string; makkah: string; madinah: string; occ: string; rate: string };

export function UmrahEngine({ packages: staticPackages }: { packages?: UmrahPkg[] }) {
  const { data: rows } = useQuery({ ...umrahPackagesQuery, enabled: !staticPackages });
  const allPackages = staticPackages ?? (rows ?? []).map(toUmrahPkg);
  // Fallback only: the server already auto-deletes expired packages from the
  // database (see getUmrahPackages in listings.functions.ts), so departed
  // packages never reach the page. This filter covers cached/stale data.
  // Packages with no date stay visible as "departure on request".
  const today = new Date().toISOString().slice(0, 10);
  const packages = allPackages.filter((p) => !p.departureDate || p.departureDate >= today);
  const [tab, setTab] = useState<"standard" | "custom">("standard");
  const [booking, setBooking] = useState<Summary | null>(null);
  return (
    <section className="relative bg-midnight border-y border-white/10 text-foreground px-6 py-14">
      <div className="mx-auto max-w-7xl">
      <div className="text-center mb-8">
        <p className="text-[11px] tracking-[0.35em] text-gold">UMRAH 1448 H · FROM LAHORE &amp; ISLAMABAD</p>
        <h2 className="font-display text-3xl sm:text-4xl mt-2">Umrah &amp; Hajj <span className="text-gold">Booking Engine</span></h2>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6 justify-start sm:justify-center">
        {([["standard", `Verified Packages (${packages.length})`], ["custom", "Custom Package Builder"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold border transition ${tab === k ? "bg-gold-gradient text-midnight border-gold shadow-gold" : "border-white/10 bg-white/5 text-foreground/80 hover:border-gold/60"}`}>{l}</button>
        ))}
      </div>
      {tab === "standard" ? <Standard packages={packages} onBook={setBooking} /> : <Custom onBook={setBooking} />}
      {booking && <BookingModal s={booking} onClose={() => setBooking(null)} />}
      {staticPackages === undefined && packages.length === 0 && (
        <p className="text-center text-muted-foreground py-4 text-sm">Loading packages…</p>
      )}
      </div>
    </section>
  );
}

function Chips<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { key: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="text-[10px] tracking-[0.25em] text-gold mb-2">{label}</p>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {options.map((o) => (
          <button key={o.key} onClick={() => onChange(o.key)} className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-medium border transition-colors ${value === o.key ? "bg-gold/20 border-gold text-gold" : "border-white/10 bg-white/5 text-muted-foreground hover:border-gold/60"}`}>{o.label}</button>
        ))}
      </div>
    </div>
  );
}

function Standard({ packages, onBook }: { packages: UmrahPkg[]; onBook: (s: Summary) => void }) {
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

  const book = (p: UmrahPkg) => onBook({
    type: `Umrah Package ${p.no} (${p.monthLabel ?? "Departure on request"})`,
    ref: p.posterNo ? `#${p.posterNo}${p.sourceRef ? ` · Ref ${p.sourceRef}` : ""}` : p.sourceRef ? `Ref ${p.sourceRef}` : `Package ${p.no}`,
    date: p.departureDate ? fmtDate(p.departureDate) : "On request",
    airline: p.airline,
    makkah: `${p.makkah.name} (${p.makkah.dist})${p.makkahNights != null ? ` · ${p.makkahNights}N` : ""}`,
    madinah: `${p.madinah.name} (${p.madinah.dist})${p.madinahNights != null ? ` · ${p.madinahNights}N` : ""}`,
    occ: OCCS.find((o) => o.key === occ)!.label,
    rate: p.prices[occ].toLocaleString("en-US"),
  });

  return (
    <div>
      <div className="glass grid gap-4 rounded-2xl p-5 mb-6">
        <Chips label="MAKKAH HOTEL DISTANCE" value={mk} onChange={setMk} options={bands} />
        <Chips label="MADINAH HOTEL DISTANCE" value={md} onChange={setMd} options={bands} />
        <Chips label="ROOM OCCUPANCY" value={occ} onChange={setOcc} options={OCCS} />
      </div>
      {packages.length === 0 && <p className="text-center text-muted-foreground py-8">No packages are published right now — new verified packages are added regularly. Ask us on WhatsApp for the latest departures.</p>}
      {packages.length > 0 && list.length === 0 && <p className="text-center text-muted-foreground py-8">No package matches these distances — try another filter.</p>}
      <div className="grid md:grid-cols-2 gap-4">
        {list.map((p) => (
          <div key={p.id} className="glass text-left rounded-2xl p-5 border-gold/30 hover:border-gold/60 transition-colors group">
            <div className="flex items-center justify-between mb-3">
              <span className="font-display text-2xl text-gold">Package {p.no}</span>
              <span className="text-[10px] tracking-widest rounded-full bg-gold/15 text-gold px-2.5 py-1">{p.airline.toUpperCase()}</span>
            </div>
            <p className="text-[11px] text-muted-foreground mb-2">
              {p.departureDate ? `Depart ${fmtDate(p.departureDate)}` : "Departure on request"}
              {p.returnDate ? ` · Return ${fmtDate(p.returnDate)}` : ""}
              {p.nightsLabel ? ` · ${p.nightsLabel}` : ""}
              {p.posterNo ? ` · ${p.posterNo}` : ""}
            </p>
            <HotelLine city={`Makkah${p.makkahNights != null ? ` · ${p.makkahNights}N` : ""}`} h={p.makkah} />
            <HotelLine city={`Madinah${p.madinahNights != null ? ` · ${p.madinahNights}N` : ""}`} h={p.madinah} />
            <div className="mt-2 text-[11px] text-muted-foreground space-y-0.5">{p.flights.map((f) => <p key={f}>✈ {f}</p>)}</div>
            <div className="mt-4 grid grid-cols-4 gap-1.5">
              {OCCS.map((o) => (
                <div key={o.key} className={`min-w-0 rounded-lg px-1.5 py-2 text-center ${o.key === occ ? "bg-gold-gradient text-midnight" : "bg-white/5 text-muted-foreground"}`}>
                  <div className="text-[9px] uppercase tracking-wider">{o.label.split(" ")[0]}</div>
                  <div className="text-[11px] sm:text-xs font-bold tabular-nums">{p.prices[o.key].toLocaleString("en-US")}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
              <div><p className="text-[10px] tracking-widest text-muted-foreground">PER HEAD</p><p className="font-display text-xl text-gold tabular-nums">{fmtPKR(p.prices[occ])}</p></div>
              <div className="flex gap-2"><button type="button" onClick={() => setFlyer(p)} className="inline-flex items-center gap-1 rounded-full border border-gold/60 text-gold px-4 py-2.5 text-xs font-semibold hover:bg-gold/10 transition-colors"><ImageIcon className="size-3.5" />View Flyer</button><button type="button" onClick={() => book(p)} className="btn-book inline-flex items-center gap-1 rounded-full bg-[#25D366] text-midnight px-4 py-2.5 text-xs font-bold"><MessageCircle className="size-3.5" />Book Now</button></div>
            </div>
            <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap gap-x-3 gap-y-1">
              {FEATURES.map(({ icon: I, label }) => <span key={label} className="inline-flex items-center gap-1 text-[10px] text-muted-foreground"><I className="size-3 text-gold" />{label}</span>)}
            </div>
          </div>
        ))}
      </div>
      {flyer && <Flyer p={flyer} onClose={() => setFlyer(null)} onBook={() => { setFlyer(null); book(flyer); }} />}
      <p className="mt-6 text-center text-[11px] text-muted-foreground">Packages in PKR &amp; non-refundable · New tax/fuel charged accordingly · Embassy-sent cases charged at market rate</p>
    </div>
  );
}

function Flyer({ p, onClose, onBook }: { p: UmrahPkg; onClose: () => void; onBook: () => void }) {
  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-sm max-h-[92vh] overflow-y-auto rounded-2xl border-2 border-gold bg-gradient-to-b from-midnight to-midnight-light text-foreground shadow-elev">
        <button onClick={onClose} aria-label="Close flyer" className="absolute top-2 right-2 p-2 z-10"><X className="size-5" /></button>
        <div className="bg-gold-gradient text-midnight text-center py-3 px-4"><p className="text-[10px] tracking-[0.3em] font-bold">AL BAHR HORIZON · UMRAH 1448 H</p><p className="font-display text-3xl">Package {p.no}</p><p className="text-xs font-semibold">{p.nightsLabel ?? "Umrah Package"} · {p.monthLabel || "Departure on request"} · From {p.departureCity ?? "Lahore"}</p></div>
        <div className="p-5 space-y-3 text-sm">
          {p.posterNo && <p className="text-center text-[11px] text-gold">{p.posterNo}{p.sourceRef ? ` · Ref ${p.sourceRef}` : ""}</p>}
          <p className="flex gap-2"><Plane className="size-4 text-gold shrink-0 mt-0.5" />{p.airline.toUpperCase()}</p>
          <div className="text-[11px] text-muted-foreground space-y-0.5">{p.flights.map((f) => <p key={f}>✈ {f}</p>)}</div>
          <HotelLine city={`Makkah${p.makkahNights != null ? ` · ${p.makkahNights}N` : ""}`} h={p.makkah} />
          <HotelLine city={`Madinah${p.madinahNights != null ? ` · ${p.madinahNights}N` : ""}`} h={p.madinah} />
          <div className="grid grid-cols-2 gap-2">{OCCS.map((o) => <div key={o.key} className="rounded-lg border border-white/10 bg-white/5 p-2 text-center"><p className="text-[10px] uppercase tracking-wider text-gold">{o.label}</p><p className="font-bold tabular-nums">{fmtPKR(p.prices[o.key])}</p></div>)}</div>
          <p className="text-[10px] text-muted-foreground text-center">Visa · Ticket · Hotels · Transport · Ziarat · Per person rates</p>
          <button onClick={onBook} className="btn-book w-full rounded-full bg-[#25D366] text-midnight font-bold py-3 inline-flex items-center justify-center gap-2"><MessageCircle className="size-4" />Book Now</button>
          <p className="text-center text-[11px] text-muted-foreground">03434762264 · 03257938125</p>
        </div>
      </div>
    </div>
  );
}

function HotelLine({ city, h }: { city: string; h: HotelT }) {
  return (
    <p className="flex items-start gap-2 text-sm mb-1.5">
      <Hotel className="size-4 text-gold mt-0.5 shrink-0" />
      <span><span className="text-muted-foreground text-xs">{city}: </span>{h.name} <span className="inline-flex items-center gap-0.5 text-[11px] text-gold"><BadgeCheck className="size-3" />{h.dist}</span>{h.note && <span className="block text-[11px] text-muted-foreground">{h.note}</span>}</span>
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
    <button key={h.name} onClick={() => { set(h); setStep((s) => s + 1); }} className={`text-left rounded-xl border p-4 transition-colors ${sel?.name === h.name ? "border-gold bg-gold/10" : "border-white/10 bg-white/5 hover:border-gold/60"}`}>
      <p className="font-semibold text-sm">{h.name}</p><p className="text-xs text-gold">{h.dist}</p>{h.note && <p className="text-[11px] text-muted-foreground">{h.note}</p>}
    </button>
  );
  return (
    <div className="glass rounded-2xl p-5 sm:p-6">
      <div className="flex gap-2 mb-5">{[1, 2, 3, 4].map((n) => <button key={n} onClick={() => setStep(n)} className={`flex-1 h-2 rounded-full transition-colors ${n <= step ? "bg-gold-gradient" : "bg-white/10"}`} aria-label={`Step ${n}`} />)}</div>
      <p className="text-[10px] tracking-[0.3em] text-gold mb-3">STEP {step} OF 4</p>
      {step === 1 && <><h3 className="font-display text-xl mb-3">Choose your Makkah hotel</h3><div className="grid sm:grid-cols-2 gap-2">{MAKKAH_HOTELS.map((h) => pick(h, mk, setMk))}</div></>}
      {step === 2 && <><h3 className="font-display text-xl mb-3">Choose your Madinah hotel</h3><div className="grid sm:grid-cols-2 gap-2">{MADINAH_HOTELS.map((h) => pick(h, md, setMd))}</div></>}
      {step === 3 && <div className="space-y-4">
        <h3 className="font-display text-xl">Room type &amp; duration</h3>
        <Chips label="DURATION" value={dur} onChange={setDur} options={[{ key: "15 Days", label: "15 Days" }, { key: "21 Days", label: "21 Days" }, { key: "Custom", label: "Custom Nights" }]} />
        {dur === "Custom" && <input type="number" min={5} max={40} value={nights} onChange={(e) => setNights(e.target.value)} placeholder="Total nights" className="w-44 max-w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-gold outline-none [color-scheme:dark]" />}
        <Chips label="OCCUPANCY" value={occ} onChange={setOcc} options={OCCS} />
        <button onClick={() => setStep(4)} className="rounded-full bg-gold-gradient text-midnight font-bold px-6 py-3 text-sm shadow-gold hover:opacity-95 transition-opacity">See summary</button>
      </div>}
      {step === 4 && <div>
        <h3 className="font-display text-xl mb-3">Your custom package</h3>
        <ul className="space-y-1.5 text-sm mb-4">
          <li><Check className="inline size-4 text-gold" /> Makkah: {mk ? `${mk.name} (${mk.dist})` : "Not selected"}</li>
          <li><Check className="inline size-4 text-gold" /> Madinah: {md ? `${md.name} (${md.dist})` : "Not selected"}</li>
          <li><Check className="inline size-4 text-gold" /> Duration: {duration}</li>
          <li><Check className="inline size-4 text-gold" /> Room: {OCCS.find((o) => o.key === occ)!.label}</li>
        </ul>
        <div className="rounded-xl border border-gold/40 bg-gold/10 p-4 mb-4"><p className="text-[10px] tracking-widest text-gold">ESTIMATED RATE</p><p className="font-display text-lg">Final quote on WhatsApp</p><p className="text-xs text-muted-foreground">Our consultant confirms today's hotel &amp; airline rates for your exact selection.</p></div>
        <button disabled={!mk || !md} onClick={() => onBook({ type: "Custom Package", ref: "Custom Package Builder", date: "Flexible", airline: "Custom", makkah: `${mk!.name} (${mk!.dist})`, madinah: `${md!.name} (${md!.dist})`, occ: `${OCCS.find((o) => o.key === occ)!.label} · ${duration}`, rate: "Quote requested" })} className="btn-book w-full rounded-full bg-[#25D366] text-midnight font-bold py-3 disabled:opacity-40">Request this package</button>
      </div>}
    </div>
  );
}

function BookingModal({ s, onClose }: { s: Summary; onClose: () => void }) {
  const [f, setF] = useState({ name: "", phone: "", city: "", date: "", pax: "1" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const [to, setTo] = useState(WA);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim() || !f.phone.trim() || !f.city.trim()) return toast.error("Please fill name, WhatsApp number and city.");
    const msg = `Assalamualaikum AL BAHR HORIZON, I am interested in Umrah Package ${s.ref}, departing on ${s.date === "On request" ? "a flexible date" : s.date}. Please confirm the current rate and availability.\n\n📌 PACKAGE SUMMARY:\n- Package: ${s.type}\n- Airline: ${s.airline}\n- Makkah Hotel: ${s.makkah}\n- Madinah Hotel: ${s.madinah}\n- Room Occupancy: ${s.occ}\n- Advertised Rate: ${s.rate === "Quote requested" ? s.rate : `PKR ${s.rate}/-`}\n\n👤 CLIENT INFO:\n- Name: ${f.name}\n- Phone: ${f.phone}\n- City: ${f.city}\n- Preferred Travel Date: ${f.date || "Flexible"}\n- Total Persons: ${f.pax}\n\nKripya Mujhse Jald Rabta Karein.`;
    window.open(`https://wa.me/${to}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
    toast.success("Booking sent on WhatsApp — our team will contact you soon.");
    onClose();
  };
  const inp = "w-full min-w-0 rounded-xl bg-white/5 border border-white/10 px-3 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-gold outline-none [color-scheme:dark]";
  return (
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <form onSubmit={submit} className="relative w-full sm:max-w-md bg-midnight-light border border-gold/40 rounded-t-3xl sm:rounded-3xl p-6 max-h-[92vh] overflow-y-auto text-foreground shadow-elev">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute top-3 right-3 p-2"><X className="size-5" /></button>
        <p className="text-[10px] tracking-[0.3em] text-gold">CONFIRM BOOKING</p>
        <h3 className="font-display text-xl mt-1">{s.type}</h3>
        <p className="text-xs text-muted-foreground mt-1">{s.ref} · {s.occ} · {s.rate === "Quote requested" ? s.rate : `PKR ${s.rate}/-`}</p>
        <div className="grid gap-3 mt-5">
          <input className={inp} placeholder="Full Name *" value={f.name} onChange={set("name")} required maxLength={80} />
          <input className={inp} placeholder="WhatsApp Number *" value={f.phone} onChange={set("phone")} required maxLength={20} inputMode="tel" />
          <input className={inp} placeholder="City / Location *" value={f.city} onChange={set("city")} required maxLength={60} />
          <div className="grid grid-cols-2 gap-3">
            <input className={inp} type="date" value={f.date} onChange={set("date")} aria-label="Expected travel date" />
            <input className={inp} type="number" min={1} max={50} value={f.pax} onChange={set("pax")} aria-label="Total passengers" />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 text-xs">{[["923434762264", "Office 03434762264"], ["923257938125", "CEO 03257938125"]].map(([n, l]) => <button key={n} type="button" onClick={() => setTo(n)} className={`rounded-full border px-2 py-2.5 font-medium break-words ${to === n ? "border-gold bg-gold/20 text-gold" : "border-white/10 bg-white/5 text-muted-foreground hover:border-gold/60"}`}>{l}</button>)}</div>
        <button type="submit" className="btn-book mt-3 w-full rounded-full bg-[#25D366] text-midnight font-bold py-3.5 inline-flex items-center justify-center gap-2"><MessageCircle className="size-5" />Confirm &amp; Send on WhatsApp</button>
      </form>
    </div>
  );
}
