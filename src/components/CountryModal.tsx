import { useState } from "react";
import { X } from "lucide-react";
import { WORLD_COUNTRIES } from "@/lib/countries";
import { LeadForm } from "./LeadForm";
import { CountryPicker } from "./CountryPicker";

type Props = {
  sourceType: "foreign_countries" | "airline_ticket" | null;
  onClose: () => void;
};

export function CountryModal({ sourceType, onClose }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const open = sourceType !== null;

  if (!open) return null;

  const heading =
    sourceType === "airline_ticket"
      ? "Select destination for your ticket"
      : "Select your foreign destination";

  const close = () => {
    setSelected(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[rgba(11,37,69,0.55)] backdrop-blur-sm" onClick={close} />
      <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-md border border-border bg-card p-6 text-foreground shadow-elev sm:p-10">
        <button
          aria-label="Close"
          onClick={close}
          className="absolute right-4 top-4 flex size-11 items-center justify-center rounded-md border border-border bg-card text-foreground shadow-sm transition-colors hover:bg-secondary"
        >
          <X className="size-5" />
        </button>

        {!selected ? (
          <>
            <div className="mb-6">
              <p className="text-xs tracking-[0.3em] text-gold mb-2">STEP 1 OF 2</p>
              <h2 className="font-display text-[29px] leading-tight sm:text-[35px]">{heading}</h2>
              <p className="text-muted-foreground mt-2 text-sm">
                Choose a country — our consultant will reply during office hours (Mon–Fri 10 AM–7 PM, Sat 10 AM–5 PM).
              </p>
            </div>

            <CountryPicker countries={WORLD_COUNTRIES} onSelect={setSelected} />
          </>
        ) : (
          <LeadForm
            subject={selected}
            sourceType={sourceType!}
            serviceKey={sourceType === "airline_ticket" ? "flight" : undefined}
            requirePassport
            onBack={() => setSelected(null)}
            onDone={close}
          />
        )}
      </div>
    </div>
  );
}
