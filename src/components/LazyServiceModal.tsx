import { Suspense, lazy, useEffect, useState } from "react";
import type { ServiceKey } from "./ServicePills";

// ServiceModal pulls in motion, the lead form, the Umrah engine and the
// country picker. It was statically imported by BurgerMenu (every page) and
// PortalSections (home), so all of that rode in the main bundle for every
// visitor (re-audit P1: 299 KB gz JS site-wide). Load it on first open
// instead; once opened it stays mounted so the exit animation still works.
const ServiceModal = lazy(() =>
  import("./ServiceModal").then((m) => ({ default: m.ServiceModal })),
);

export function LazyServiceModal({
  service,
  onClose,
}: {
  service: { key: ServiceKey; label: string } | null;
  onClose: () => void;
}) {
  const [everOpened, setEverOpened] = useState(false);
  useEffect(() => {
    if (service) setEverOpened(true);
  }, [service]);
  if (!service && !everOpened) return null;
  return (
    <Suspense fallback={null}>
      <ServiceModal service={service} onClose={onClose} />
    </Suspense>
  );
}
