// Slice 4: Flight Day Mode (mockup v3 Flows 5–8) + reminders UI.
// Opens on the flight day (trip flight_departure_at, else travel_date),
// stays open until return/completed, then welcome home + review.
// Admin can open it early (flight_day_preview); customer can preview
// locally any time. Navy/gold/white, one gold primary button, English.
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  Car,
  Check,
  Clock,
  FileWarning,
  HeartPulse,
  Hotel,
  LifeBuoy,
  Luggage,
  MapPin,
  MessageCircle,
  Phone,
  Plane,
  PlaneLanding,
  PlaneTakeoff,
  Plus,
  ShieldCheck,
  Ticket,
  Trash2,
} from "lucide-react";
import destinationsGrid from "@/assets/destinations-grid.jpg";
import {
  customerDb,
  fetchReminders,
  fetchTripDetails,
  friendlyCustomerError,
  type CustomerReminder,
  type CustomerRequest,
  type SupportCategory,
  type TripDetails,
} from "@/lib/customer";
import { ReviewForm } from "@/components/customer/CustomerSupport";

const DAY_MS = 24 * 60 * 60 * 1000;

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}
function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function fmtTime(d: Date | null) {
  return d ? d.toLocaleTimeString("en-PK", { hour: "numeric", minute: "2-digit" }) : "—";
}
function fmtDay(d: Date | null) {
  return d
    ? d.toLocaleDateString("en-PK", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";
}

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now;
}

function Countdown({ target, now }: { target: Date; now: Date }) {
  const diff = Math.max(0, target.getTime() - now.getTime());
  const days = Math.floor(diff / DAY_MS);
  const hours = Math.floor((diff % DAY_MS) / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  const secs = Math.floor((diff % 60_000) / 1000);
  const cells: [number, string][] =
    days > 0
      ? [
          [days, "DAYS"],
          [hours, "HOURS"],
          [mins, "MINS"],
        ]
      : [
          [hours, "HOURS"],
          [mins, "MINS"],
          [secs, "SECS"],
        ];
  return (
    <div className="capp-countdown" aria-label="Countdown to flight">
      {cells.map(([n, label]) => (
        <span key={label}>
          <strong>{String(n).padStart(2, "0")}</strong>
          <small>{label}</small>
        </span>
      ))}
    </div>
  );
}

/* Local checklist (airport / return) persisted per request. */
function useLocalChecks(key: string) {
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      if (typeof window === "undefined") return {};
      return JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, boolean>;
    } catch {
      return {};
    }
  });
  const toggle = (id: string) =>
    setChecked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  return { checked, toggle };
}

function StepList({
  steps,
  checked,
  onToggle,
}: {
  steps: { id: string; title: string; detail: string }[];
  checked: Record<string, boolean>;
  onToggle: (id: string) => void;
}) {
  return (
    <ol className="capp-flight-steps">
      {steps.map((s, i) => (
        <li key={s.id} className={checked[s.id] ? "done" : ""}>
          <button
            type="button"
            className="capp-flight-step-btn"
            aria-pressed={!!checked[s.id]}
            onClick={() => onToggle(s.id)}
          >
            <span className="capp-flight-step-num">
              {checked[s.id] ? <Check size={15} /> : i + 1}
            </span>
            <span>
              <strong>{s.title}</strong>
              <small>{s.detail}</small>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

const AIRPORT_STEPS = [
  { id: "reach", title: "Reach the airport", detail: "Keep passport and ticket in hand." },
  {
    id: "counter",
    title: "Check-in counter",
    detail: "Show passport + visa. Collect boarding pass and baggage tags.",
  },
  {
    id: "immigration",
    title: "Immigration",
    detail: "Answer simply: your purpose and hotel name are on your voucher.",
  },
  { id: "security", title: "Security check", detail: "Liquids and power bank rules apply." },
  {
    id: "gate",
    title: "Boarding gate",
    detail: "Gate number is on your boarding pass — reach 45 minutes early.",
  },
];
const LANDING_STEPS = [
  {
    id: "land-immigration",
    title: "Immigration & baggage",
    detail: "Collect your bags from the belt shown on the screens.",
  },
  {
    id: "land-driver",
    title: "Meet your driver",
    detail: "He will be waiting at the arrival exit with your name board.",
  },
  { id: "land-drive", title: "Drive to your hotel", detail: "Rest, keep your documents safe." },
  {
    id: "land-checkin",
    title: "Hotel check-in",
    detail: "Show your hotel voucher at reception.",
  },
];
const RETURN_STEPS = [
  {
    id: "ret-checkout",
    title: "Check out and clear hotel dues",
    detail: "Check the room once more before leaving.",
  },
  {
    id: "ret-baggage",
    title: "Zamzam and baggage within airline limit",
    detail: "Weigh bags before leaving the hotel.",
  },
  {
    id: "ret-docs",
    title: "Passport, ticket and visa in hand carry",
    detail: "Never in checked baggage.",
  },
  {
    id: "ret-pickup",
    title: "Driver pickup from hotel lobby",
    detail: "Be in the lobby before pickup time.",
  },
];

const HELP_CATEGORIES: {
  value: SupportCategory;
  label: string;
  hint: string;
  Icon: typeof Hotel;
}[] = [
  { value: "hotel", label: "Hotel problem", hint: "Room, check-in, facilities", Icon: Hotel },
  { value: "transport", label: "Transport / driver", hint: "Pickup, timing, vehicle", Icon: Car },
  {
    value: "health",
    label: "Health / emergency",
    hint: "Nearest hospital guidance",
    Icon: HeartPulse,
  },
  {
    value: "lost_document",
    label: "Lost document",
    hint: "Passport, visa or ticket",
    Icon: FileWarning,
  },
  { value: "flight", label: "Flight problem", hint: "Delay, missed flight, baggage", Icon: Plane },
];

type FlightDayPhase = "before" | "live" | "return" | "home";

function flightDayPhase(
  request: CustomerRequest,
  trip: TripDetails | null,
  now: Date,
): { phase: FlightDayPhase; departure: Date | null; returnAt: Date | null } {
  const departure =
    parseDate(trip?.flight_departure_at) ??
    (request.travel_date ? startOfDay(new Date(`${request.travel_date}T12:00:00`)) : null);
  const returnAt =
    parseDate(trip?.flight_return_at) ??
    (request.return_date
      ? new Date(startOfDay(new Date(`${request.return_date}T12:00:00`)).getTime() + DAY_MS - 1)
      : null);
  if (request.status === "completed") return { phase: "home", departure, returnAt };
  if (returnAt && now > returnAt && request.status === "documents_ready")
    return { phase: "home", departure, returnAt };
  if (!departure) return { phase: "before", departure, returnAt };
  if (now < startOfDay(departure)) return { phase: "before", departure, returnAt };
  if (returnAt && startOfDay(now).getTime() === startOfDay(returnAt).getTime())
    return { phase: "return", departure, returnAt };
  return { phase: "live", departure, returnAt };
}

/* Mockup V8 frame 30: packing checklist with progress + own items. */
const PACKING_DEFAULTS = [
  "Passport + visa print",
  "Ticket + hotel vouchers",
  "Ihram (2 sets) + belt",
  "Daily medicines in hand carry",
  "Phone charger + power bank",
  "Saudi SIM / roaming plan",
  "Cash and card kept separately",
];

export function PackingChecklist({ request }: { request: CustomerRequest }) {
  const key = `albahr-packing-${request.id}`;
  const [items, setItems] = useState<string[]>(() => {
    try {
      if (typeof window === "undefined") return PACKING_DEFAULTS;
      const saved = JSON.parse(localStorage.getItem(`${key}-items`) ?? "null") as string[] | null;
      return saved?.length ? saved : PACKING_DEFAULTS;
    } catch {
      return PACKING_DEFAULTS;
    }
  });
  const [draft, setDraft] = useState("");
  const { checked, toggle } = useLocalChecks(key);
  const done = items.filter((item) => checked[item]).length;

  function saveItems(next: string[]) {
    setItems(next);
    try {
      localStorage.setItem(`${key}-items`, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="capp-doc-traveller" aria-label="Packing checklist">
      <h3 className="capp-h3">
        <Luggage size={17} /> Packing checklist
      </h3>
      {items.map((item) => (
        <div className="capp-row-between" key={item}>
          <label className="capp-check capp-check-grow">
            <input type="checkbox" checked={!!checked[item]} onChange={() => toggle(item)} />
            <span>{item}</span>
          </label>
          {!PACKING_DEFAULTS.includes(item) ? (
            <button
              type="button"
              className="capp-text-btn"
              aria-label={`Remove ${item}`}
              onClick={() => saveItems(items.filter((i) => i !== item))}
            >
              <Trash2 size={16} />
            </button>
          ) : null}
        </div>
      ))}
      <div
        className="capp-progress"
        role="progressbar"
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={items.length}
        aria-label="Packing progress"
      >
        <span style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }} />
      </div>
      <p className="capp-hint">
        {done} of {items.length} packed
        {done === items.length ? " — all packed, Alhamdulillah!" : " — keep going!"}
      </p>
      <form
        className="capp-doc-actions"
        onSubmit={(e) => {
          e.preventDefault();
          const value = draft.trim();
          if (!value || items.includes(value)) return;
          saveItems([...items, value]);
          setDraft("");
        }}
      >
        <input
          className="capp-input"
          value={draft}
          maxLength={80}
          placeholder="Add my own item…"
          aria-label="Add my own packing item"
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className="capp-btn-outline capp-btn-small" disabled={!draft.trim()}>
          <Plus size={15} /> Add My Own Item
        </button>
      </form>
    </div>
  );
}

export function FlightDayMode({
  request,
  onHelp,
  onOpenDocuments,
}: {
  request: CustomerRequest;
  onHelp: (category: SupportCategory) => void;
  onOpenDocuments?: () => void;
}) {
  const [trip, setTrip] = useState<TripDetails | null>(null);
  const [preview, setPreview] = useState(false);
  const now = useNow();
  const airport = useLocalChecks(`albahr-flightday-airport-${request.id}`);
  const landing = useLocalChecks(`albahr-flightday-landing-${request.id}`);
  const returning = useLocalChecks(`albahr-flightday-return-${request.id}`);

  useEffect(() => {
    void fetchTripDetails(request.id)
      .then(setTrip)
      .catch(() => undefined);
  }, [request.id]);

  const { phase, departure, returnAt } = useMemo(
    () => flightDayPhase(request, trip, now),
    [request, trip, now],
  );
  const open = phase !== "before" || preview || !!trip?.flight_day_preview;
  const isToday = departure && startOfDay(now).getTime() === startOfDay(departure).getTime();
  const leaveHome =
    parseDate(trip?.leave_home_at) ??
    (departure && trip?.flight_departure_at ? new Date(departure.getTime() - 4 * 3_600_000) : null);
  const reachAirport =
    departure && trip?.flight_departure_at ? new Date(departure.getTime() - 3 * 3_600_000) : null;
  const countdownTarget =
    departure && now < departure ? departure : returnAt && now < returnAt ? returnAt : null;

  const hotelCard = (
    label: string,
    name: string | null | undefined,
    address: string | null | undefined,
    maps: string | null | undefined,
  ) =>
    name ? (
      <div className="capp-doc-row" key={label}>
        <span>
          <Hotel size={16} /> <strong>{label}:</strong> {name}
          {address ? ` — ${address}` : ""}
        </span>
        {maps ? (
          <a
            className="capp-btn-outline capp-btn-small"
            href={maps}
            target="_blank"
            rel="noreferrer"
          >
            <MapPin size={14} /> Open in Maps
          </a>
        ) : null}
        <small className="capp-doc-hint">
          Save this location offline. If you lose your way, show this screen to any taxi driver.
        </small>
      </div>
    ) : null;

  return (
    <section className="capp-card capp-form capp-flightday" aria-label="Flight Day Mode">
      <div
        className="capp-flightday-head"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(11,37,69,.35), rgba(11,37,69,.92)), url(${destinationsGrid})`,
        }}
      >
        <span className="capp-eyebrow capp-eyebrow-light">
          <Plane size={14} /> Flight Day Mode
          {phase === "live" || phase === "return"
            ? " · Live"
            : phase === "home"
              ? " · Complete"
              : ""}
        </span>
        <h3>
          {phase === "home"
            ? "Welcome home"
            : phase === "return"
              ? "Return day — safe journey home"
              : isToday
                ? "Today is your flight day"
                : phase === "live"
                  ? "You are on your journey"
                  : "Your flight day companion"}
        </h3>
        <p>
          {phase === "home"
            ? "Your trip is complete. Flight Day Mode is now closed and your documents are saved safely in the app."
            : "We are with you at every step — countdown, airport guidance, hotel, driver and help in one place."}
        </p>
        {countdownTarget && phase !== "home" ? (
          <>
            <Countdown target={countdownTarget} now={now} />
            <p className="capp-flightday-sub">
              {departure && now < departure ? "until your flight" : "until your return flight"} ·{" "}
              {fmtDay(countdownTarget)}
            </p>
          </>
        ) : null}
      </div>

      {!open ? (
        <>
          <p className="capp-note">
            Flight Day Mode opens automatically on your flight day
            {departure ? ` (${fmtDay(departure)})` : ""} and stays open until you return home.
          </p>
          <button type="button" className="capp-btn-primary" onClick={() => setPreview(true)}>
            Preview Flight Day Mode
          </button>
        </>
      ) : (
        <>
          {phase === "before" ? (
            <p className="capp-alert capp-alert-info">
              Preview — this section opens fully on your flight day.
              <button type="button" className="capp-text-btn" onClick={() => setPreview(false)}>
                {" "}
                Close preview
              </button>
            </p>
          ) : null}

          {/* Boarding-pass style flight card */}
          <div className="capp-ticket" aria-label="Your flight">
            <div className="capp-ticket-head">
              <div>
                <span className="capp-eyebrow">YOUR FLIGHT · {request.reference}</span>
                <h3>
                  {trip?.route_from || "Departure"} → {trip?.route_to || "Destination"}
                </h3>
                <p>
                  {trip?.flight_number ? `${trip.flight_number} · ` : ""}
                  {departure
                    ? `${fmtDay(departure)} · Departs ${fmtTime(trip?.flight_departure_at ? departure : null)}`
                    : "Flight details will appear here"}
                </p>
              </div>
              <PlaneTakeoff size={34} aria-hidden="true" />
            </div>
            <div className="capp-ticket-body">
              {leaveHome ? (
                <div className="capp-line">
                  <span>
                    <Clock size={15} /> Leave home by{trip?.leave_home_at ? "" : " (suggested)"}
                  </span>
                  <strong>{fmtTime(leaveHome)}</strong>
                </div>
              ) : null}
              {reachAirport ? (
                <div className="capp-line">
                  <span>Reach airport by (suggested)</span>
                  <strong>{fmtTime(reachAirport)}</strong>
                </div>
              ) : null}
              {trip?.airport_name || trip?.terminal ? (
                <div className="capp-line">
                  <span>Airport / Terminal</span>
                  <strong>{[trip.airport_name, trip.terminal].filter(Boolean).join(" · ")}</strong>
                </div>
              ) : null}
              <div className="capp-line">
                <span>
                  <Luggage size={15} /> Baggage
                </span>
                <strong>{trip?.baggage_info || "As on your ticket"}</strong>
              </div>
              {trip?.flight_info ? <p className="capp-note">{trip.flight_info}</p> : null}
              <p className="capp-hint">
                Your ticket and visa are in Your Documents above — save them on your phone for
                offline use.
              </p>
            </div>
          </div>

          {/* Mockup V8 frame 31: one-tap ticket, visa and help. */}
          <div className="capp-quick-actions">
            <button
              type="button"
              className="capp-btn-outline capp-btn-small"
              onClick={onOpenDocuments}
            >
              <Ticket size={16} /> My Ticket
            </button>
            <button
              type="button"
              className="capp-btn-outline capp-btn-small"
              onClick={onOpenDocuments}
            >
              <ShieldCheck size={16} /> My Visa
            </button>
            <button
              type="button"
              className="capp-btn-primary capp-btn-small"
              onClick={() => onHelp("flight")}
            >
              <LifeBuoy size={16} /> I Need Help
            </button>
          </div>

          <PackingChecklist request={request} />

          <h3 className="capp-h3">At the airport</h3>
          <StepList steps={AIRPORT_STEPS} checked={airport.checked} onToggle={airport.toggle} />
          <p className="capp-hint">
            <MapPin size={14} /> Lost or confused? Tap a help topic below — our team will guide you
            in the app.
          </p>

          <h3 className="capp-h3">
            <PlaneLanding size={17} /> After landing
          </h3>
          <StepList steps={LANDING_STEPS} checked={landing.checked} onToggle={landing.toggle} />

          {trip?.driver_name ? (
            <div className="capp-doc-row">
              <span>
                <Car size={16} /> <strong>Your driver:</strong> {trip.driver_name}
                {trip.driver_vehicle ? ` · ${trip.driver_vehicle}` : ""}
                {trip.driver_phone ? ` · ${trip.driver_phone}` : ""}
              </span>
              {trip.driver_phone ? (
                <span className="capp-doc-actions">
                  <a className="capp-btn-primary capp-btn-small" href={`tel:${trip.driver_phone}`}>
                    <Phone size={15} /> Call Driver
                  </a>
                  <a className="capp-btn-outline capp-btn-small" href={`sms:${trip.driver_phone}`}>
                    <MessageCircle size={15} /> Message
                  </a>
                </span>
              ) : null}
            </div>
          ) : (
            <p className="capp-note">
              Driver name, number and vehicle will appear here before you land.
            </p>
          )}

          {hotelCard(
            "Makkah hotel",
            trip?.hotel_makkah,
            trip?.hotel_makkah_address,
            trip?.hotel_makkah_maps_url,
          )}
          {hotelCard(
            "Madinah hotel",
            trip?.hotel_madinah,
            trip?.hotel_madinah_address,
            trip?.hotel_madinah_maps_url,
          )}

          {trip?.daily_program ? (
            <div className="capp-doc-traveller">
              <strong>Daily program</strong>
              {trip.daily_program
                .split("\n")
                .filter(Boolean)
                .map((line, i) => (
                  <p className="capp-note" key={i}>
                    {line}
                  </p>
                ))}
            </div>
          ) : null}

          <h3 className="capp-h3">
            <LifeBuoy size={17} /> Need help?
          </h3>
          <p className="capp-note">
            Whatever the problem — hotel, transport, health or documents — choose a topic and
            message us in the app. Your trip details attach automatically.
          </p>
          <div className="capp-service-grid">
            {HELP_CATEGORIES.map(({ value, label, hint, Icon }) => (
              <button
                key={value}
                type="button"
                className="capp-service"
                onClick={() => onHelp(value)}
              >
                <Icon size={22} />
                <span>{label}</span>
                <small>{hint}</small>
              </button>
            ))}
          </div>
          {trip?.emergency_note ? (
            <p className="capp-alert capp-alert-info">{trip.emergency_note}</p>
          ) : null}
          <p className="capp-alert capp-alert-error">
            In a life emergency, call local emergency services first (Saudi Arabia: 911), then
            message us.
          </p>

          <h3 className="capp-h3">Return day</h3>
          {returnAt ? (
            <p className="capp-note">
              Return flight: {fmtDay(returnAt)}
              {trip?.flight_return_at ? ` · Departs ${fmtTime(returnAt)}` : ""}
              {trip?.return_leave_hotel_at
                ? ` · Leave hotel by ${fmtTime(parseDate(trip.return_leave_hotel_at))}`
                : ""}
            </p>
          ) : (
            <p className="capp-note">Return flight details will appear here.</p>
          )}
          <StepList steps={RETURN_STEPS} checked={returning.checked} onToggle={returning.toggle} />
          {trip?.driver_name && trip?.driver_phone ? (
            <a className="capp-btn-outline" href={`tel:${trip.driver_phone}`}>
              <Phone size={15} /> Call Pickup Driver — {trip.driver_name}
            </a>
          ) : null}

          {phase === "home" ? (
            <div className="capp-doc-traveller">
              <h3 className="capp-h3">Umrah Mubarak — welcome home</h3>
              <p className="capp-note">
                Jazakumullah khairan for trusting Al-Bahr. Your documents stay saved in the app.
              </p>
              <ReviewForm request={request} />
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

/* ---------------- Reminders UI ---------------- */
function relativeLabel(remindAt: string, now: Date) {
  const target = new Date(remindAt);
  const diffDays = Math.round((startOfDay(target).getTime() - startOfDay(now).getTime()) / DAY_MS);
  if (diffDays < 0)
    return {
      text: `${Math.abs(diffDays)} day${Math.abs(diffDays) > 1 ? "s" : ""} ago`,
      tone: "red" as const,
    };
  if (diffDays === 0) return { text: "Today", tone: "gold" as const };
  if (diffDays === 1) return { text: "Tomorrow", tone: "gold" as const };
  return { text: `In ${diffDays} days`, tone: "green" as const };
}

export function RemindersSection({ request }: { request: CustomerRequest }) {
  const [reminders, setReminders] = useState<CustomerReminder[]>([]);
  const [localSeen, setLocalSeen] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(
        localStorage.getItem(`albahr-reminders-seen-${request.id}`) ?? "{}",
      ) as Record<string, boolean>;
    } catch {
      return {};
    }
  });
  const [error, setError] = useState<string | null>(null);
  const now = useNow(60_000);

  const load = useCallback(async () => {
    try {
      const rows = await fetchReminders(request.id);
      setReminders(rows.filter((r) => r.status !== "cancelled"));
    } catch {
      setReminders([]);
    }
  }, [request.id]);
  useEffect(() => {
    void load();
  }, [load]);

  if (!reminders.length) return null;
  const departure = request.travel_date ? new Date(`${request.travel_date}T12:00:00`) : null;

  async function markSeen(r: CustomerReminder) {
    // Seen is recorded in the database (slice4 RPC); until that SQL is
    // applied it is kept on this phone so the UI still works honestly.
    const next = { ...localSeen, [r.id]: true };
    setLocalSeen(next);
    try {
      localStorage.setItem(`albahr-reminders-seen-${request.id}`, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    const { error: err } = await customerDb.rpc("customer_mark_reminder_seen", {
      p_reminder_id: r.id,
    });
    if (err && !/does not exist/i.test(err.message)) {
      setError(friendlyCustomerError(err, "Could not mark this reminder as seen."));
    } else if (!err) {
      void load();
    }
  }

  return (
    <section className="capp-card capp-form" aria-label="Trip reminders">
      <div>
        <span className="capp-eyebrow">Trip Reminders</span>
        <h3 className="capp-h3">
          <Bell size={18} /> We will remind you
        </h3>
        {departure && departure > now ? (
          <>
            <Countdown target={startOfDay(departure)} now={now} />
            <p className="capp-hint">until your travel day · {fmtDay(departure)}</p>
          </>
        ) : null}
      </div>
      {reminders.map((r) => {
        const rel = relativeLabel(r.remind_at, now);
        const seen = !!r.seen_at || !!localSeen[r.id];
        return (
          <div className="capp-doc-row" key={r.id}>
            <div className="capp-row-between">
              <strong>
                <Bell size={15} /> {r.title}
              </strong>
              <span className={`capp-chip capp-chip-${seen ? "green" : rel.tone}`}>
                {seen ? "Seen" : rel.text}
              </span>
            </div>
            {r.body ? <p className="capp-note">{r.body}</p> : null}
            <small className="capp-doc-hint">
              {new Date(r.remind_at).toLocaleString("en-PK", {
                weekday: "short",
                day: "numeric",
                month: "short",
                hour: "numeric",
                minute: "2-digit",
              })}
            </small>
            {!seen ? (
              <button
                type="button"
                className="capp-btn-outline capp-btn-small"
                onClick={() => void markSeen(r)}
              >
                <Check size={14} /> Mark Seen
              </button>
            ) : null}
          </div>
        );
      })}
      {error ? (
        <p className="capp-alert capp-alert-error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}

/* ---------------- Alerts screen (mockup V8 bottom-nav tab) ----------------
   Every trip reminder across the customer's requests in one place, with
   the reminder schedule explained even before any reminder exists. */
export function AlertsScreen({
  requests,
  onOpenRequest,
}: {
  requests: CustomerRequest[];
  onOpenRequest: (request: CustomerRequest) => void;
}) {
  const [rows, setRows] = useState<{ request: CustomerRequest; reminder: CustomerReminder }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const now = useNow(60_000);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const perRequest = await Promise.all(
        requests.map(async (request) => {
          const reminders = await fetchReminders(request.id).catch(() => [] as CustomerReminder[]);
          return reminders
            .filter((r) => r.status !== "cancelled")
            .map((reminder) => ({ request, reminder }));
        }),
      );
      setRows(
        perRequest.flat().sort((a, b) => a.reminder.remind_at.localeCompare(b.reminder.remind_at)),
      );
    } catch {
      setError("Alerts could not be loaded. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [requests]);
  useEffect(() => {
    void load();
  }, [load]);

  async function markSeen(reminder: CustomerReminder) {
    const { error: err } = await customerDb.rpc("customer_mark_reminder_seen", {
      p_reminder_id: reminder.id,
    });
    if (err && !/does not exist/i.test(err.message)) {
      setError(friendlyCustomerError(err, "Could not mark this alert as seen."));
      return;
    }
    setRows((prev) =>
      prev.map((row) =>
        row.reminder.id === reminder.id
          ? { ...row, reminder: { ...row.reminder, seen_at: new Date().toISOString() } }
          : row,
      ),
    );
  }

  const unseen = rows.filter((r) => !r.reminder.seen_at).length;

  return (
    <div className="capp-form">
      <div>
        <span className="capp-eyebrow">Alerts</span>
        <h2 className="capp-h2">
          <Bell size={20} /> Trip reminders
        </h2>
        <p className="capp-note">
          {unseen > 0
            ? `${unseen} new alert${unseen > 1 ? "s" : ""} for you.`
            : "We will remind you here — and by app notification — before you travel."}
        </p>
      </div>

      {loading ? <p className="capp-muted capp-center">Loading alerts…</p> : null}
      {error ? (
        <p className="capp-alert capp-alert-error" role="alert">
          {error}
        </p>
      ) : null}

      {!loading && rows.length === 0 ? (
        <section className="capp-card capp-form" aria-label="No alerts yet">
          <h3 className="capp-h3">No alerts yet</h3>
          <p className="capp-note">
            Once your travel date is confirmed, your reminders will appear here on this schedule:
          </p>
          <ul className="capp-how">
            <li>
              <strong>7 days before:</strong> check passport, visa and ticket in Documents.
            </li>
            <li>
              <strong>3 days before:</strong> pack Ihram, medicines, chargers and copies.
            </li>
            <li>
              <strong>1 day before:</strong> weigh bags, keep documents in hand carry.
            </li>
            <li>
              <strong>Flight day:</strong> leave home on time — Flight Day Mode opens in the app.
            </li>
          </ul>
        </section>
      ) : null}

      {rows.map(({ request, reminder: r }) => {
        const rel = relativeLabel(r.remind_at, now);
        const seen = !!r.seen_at;
        return (
          <section className="capp-card capp-form" key={r.id} aria-label={r.title}>
            <div className="capp-row-between">
              <strong>
                <Bell size={15} /> {r.title}
              </strong>
              <span className={`capp-chip capp-chip-${seen ? "green" : rel.tone}`}>
                {seen ? "Seen" : rel.text}
              </span>
            </div>
            {r.body ? <p className="capp-note">{r.body}</p> : null}
            <small className="capp-doc-hint">
              {request.reference} ·{" "}
              {new Date(r.remind_at).toLocaleString("en-PK", {
                weekday: "short",
                day: "numeric",
                month: "short",
                hour: "numeric",
                minute: "2-digit",
              })}
            </small>
            <div className="capp-doc-actions">
              <button
                type="button"
                className="capp-btn-outline capp-btn-small"
                onClick={() => onOpenRequest(request)}
              >
                Open {request.reference}
              </button>
              {!seen ? (
                <button
                  type="button"
                  className="capp-btn-primary capp-btn-small"
                  onClick={() => void markSeen(r)}
                >
                  <Check size={14} /> Mark Seen
                </button>
              ) : null}
            </div>
          </section>
        );
      })}

      <button type="button" className="capp-btn-outline" onClick={() => void load()}>
        Refresh Alerts
      </button>
    </div>
  );
}
