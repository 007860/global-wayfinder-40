import { Stethoscope, Globe2, Plane, Hotel, Moon } from "lucide-react";

export type ServiceKey = "medical" | "visa" | "flight" | "hotel" | "umrah";

export const SERVICES: {
  key: ServiceKey;
  icon: typeof Stethoscope;
  label: string;
}[] = [
  { key: "medical", icon: Stethoscope, label: "Medical Appointment Booking" },
  { key: "visa", icon: Globe2, label: "Visa Services" },
  { key: "flight", icon: Plane, label: "Flight Booking" },
  { key: "hotel", icon: Hotel, label: "Hotel Booking" },
  { key: "umrah", icon: Moon, label: "Hajj & Umrah Packages" },
];


type Props = {
  onSelect: (key: ServiceKey, label: string) => void;
};

export function ServicePills({ onSelect }: Props) {
  return (
    <div className="flex flex-wrap gap-3 justify-center">
      {SERVICES.map(({ key, icon: Icon, label }) => (
        <button
          type="button"
          key={key}
          onClick={() => onSelect(key, label)}
          className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground shadow-sm transition-colors hover:border-primary hover:bg-secondary"
        >
          <Icon className="size-4 text-gold" strokeWidth={2.2} />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
