import { useEffect, useState } from "react";
import { Activity, Radio, Signal, Zap } from "lucide-react";

type Node = {
  id: string;
  icon: typeof Radio;
  region: string;
  metric: string;
  value: () => string;
  tone: "green" | "gold";
};

const NODES: Node[] = [
  {
    id: "sa-med",
    icon: Activity,
    region: "Saudi Medical Center",
    metric: "Slot Occupancy",
    value: () => `${(78 + Math.floor(Math.random() * 15))}% Occupied`,
    tone: "green",
  },
  {
    id: "eu-visa",
    icon: Signal,
    region: "Europe Visa Pipeline",
    metric: "Consular Feed",
    value: () => (Math.random() > 0.15 ? "Processing Active" : "Queue Rebalancing"),
    tone: "green",
  },
  {
    id: "lhe-jed",
    icon: Zap,
    region: "Karachi ⇄ Jeddah Routing",
    metric: "Corridor Optimizer",
    value: () => (Math.random() > 0.2 ? "Live · Optimal" : "Live · Rerouting"),
    tone: "gold",
  },
  {
    id: "gcc-med",
    icon: Radio,
    region: "GCC Medical Fitness Grid",
    metric: "Uplink",
    value: () => `${(92 + Math.floor(Math.random() * 7))}.${Math.floor(Math.random() * 9)}% Uptime`,
    tone: "green",
  },
  {
    id: "sch-visa",
    icon: Signal,
    region: "Schengen Appointment Mesh",
    metric: "Latency",
    value: () => `${(120 + Math.floor(Math.random() * 60))}ms · Nominal`,
    tone: "green",
  },
  {
    id: "hotels",
    icon: Zap,
    region: "Makkah Hotel Inventory",
    metric: "Availability",
    value: () => `${(1200 + Math.floor(Math.random() * 400))} rooms live`,
    tone: "gold",
  },
];

export function LiveStatusTicker() {
  const [tick, setTick] = useState(0);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    const t = setInterval(() => setTick((n) => n + 1), 2200);
    return () => clearInterval(t);
  }, []);

  return (
    <section className="relative border-y border-border bg-secondary">
      {/* scanline overlay */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(to bottom, transparent 0, transparent 2px, rgba(22,137,79,0.55) 3px, transparent 4px)",
        }}
      />
      <div className="relative mx-auto max-w-[1280px] px-5 py-8 sm:px-8">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#16894f] opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#16894f] shadow-[0_0_10px_rgba(22,137,79,0.45)]" />
            </span>
            <p className="text-[11px] tracking-[0.35em] text-[#14532d] font-mono uppercase">
              Live Operational Status · Node Uplink
            </p>
          </div>
          <p className="text-[10px] tracking-[0.3em] text-muted-foreground font-mono hidden sm:block">
            SYS://al-bahr/ops · rev {tick.toString().padStart(4, "0")}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" key={tick}>
          {NODES.map((n) => {
            const Icon = n.icon;
            const dot =
              n.tone === "gold"
                ? "bg-gold shadow-[0_0_10px_rgba(212,175,55,0.55)]"
                : "bg-[#16894f] shadow-[0_0_10px_rgba(22,137,79,0.45)]";
            const line =
              n.tone === "gold" ? "text-gold" : "text-[#14532d]";
            return (
              <div
                key={n.id}
                className="bg-card shadow-sm rounded-md border border-border hover:border-primary transition-colors p-4 bg-card"
              >
                <div className="flex items-center gap-2 mb-3">
                  <span className="relative flex h-2 w-2">
                    <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${n.tone === "gold" ? "bg-gold" : "bg-[#16894f]"}`} />
                    <span className={`relative inline-flex rounded-full h-2 w-2 ${dot}`} />
                  </span>
                  <Icon className={`size-3.5 ${line}`} strokeWidth={2.2} />
                  <p className="text-[10px] tracking-[0.28em] uppercase font-mono text-muted-foreground">
                    {n.metric}
                  </p>
                </div>
                <p className="font-mono text-[13px] text-foreground/90 leading-tight truncate">
                  {n.region}
                </p>
                <p className={`mt-2 font-mono text-lg font-semibold tracking-tight ${line}`}>
                  {mounted ? n.value() : "—"}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
