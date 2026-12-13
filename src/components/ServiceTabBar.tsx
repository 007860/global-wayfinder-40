import { motion } from "motion/react";
import { Stethoscope, Globe2, Plane, Hotel } from "lucide-react";
import type { ServiceKey } from "./ServicePills";

const TABS: { key: ServiceKey; label: string; short: string; icon: typeof Plane }[] = [
  { key: "flight", label: "Air Ticket", short: "Air", icon: Plane },
  { key: "medical", label: "Medical Appointment", short: "Med", icon: Stethoscope },
  { key: "visa", label: "Visa Booking", short: "Visa", icon: Globe2 },
  { key: "hotel", label: "Hotel Stay", short: "Stay", icon: Hotel },
];

type Props = {
  active: ServiceKey;
  onChange: (k: ServiceKey) => void;
};

export function ServiceTabBar({ active, onChange }: Props) {
  return (
    <div className="relative mb-6">
      <div className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-md border border-border bg-secondary p-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          const isActive = active === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => onChange(t.key)}
              className={`relative z-10 flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-4 py-2.5 text-xs font-semibold transition-colors sm:px-5 sm:text-sm
                ${isActive ? "text-[var(--midnight)]" : "text-foreground/70 hover:text-foreground"}`}
            >
              {isActive && (
                <motion.span
                  layoutId="tab-pill"
                  className="absolute inset-0 rounded-md bg-gold-gradient shadow-gold"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                />
              )}
              <Icon className="relative size-4" strokeWidth={2.2} />
              <span className="relative hidden sm:inline">{t.label}</span>
              <span className="relative sm:hidden">{t.short}</span>
            </button>
          );
        })}
      </div>
      <style>{`.no-scrollbar::-webkit-scrollbar{display:none}.no-scrollbar{scrollbar-width:none}`}</style>
    </div>
  );
}
