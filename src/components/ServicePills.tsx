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
    <div className="flex flex-wrap gap-4 justify-center py-2">
      {SERVICES.map(({ key, icon: Icon, label }) => (
        <button
          type="button"
          key={key}
          onClick={() => onSelect(key, label)}
          className="service-pill flex min-h-11 cursor-pointer items-center gap-2.5 px-6 py-2.5 text-sm font-semibold"
        >
          <Icon className="size-4 text-gold" strokeWidth={2.2} />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
