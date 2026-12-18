import { useEffect, useRef } from "react";

/**
 * Mobile Back-button support for the in-app screens.
 *
 * The app screens are React state, not routes, so without this the
 * phone Back button has no history entry to return to and closes the
 * whole installed app. This hook mirrors one screen-state value into
 * the browser history stack:
 *
 *  - the first screen replaces the current entry (Back from there
 *    leaves the app, as it should);
 *  - every later screen change pushes an entry;
 *  - Back / Forward (popstate) restores the previous screen.
 *
 * Several scopes can share one entry (e.g. the unified shell screen
 * plus the customer tab inside it): each scope keeps its own key in
 * `history.state.albahr`, and a scope only reacts to entries that
 * carry its key.
 */
type HistoryBag = Record<string, string>;

function readBag(): HistoryBag {
  const state = window.history.state as { albahr?: HistoryBag } | null;
  return state?.albahr ?? {};
}

function writeBag(bag: HistoryBag, push: boolean) {
  const state = { ...(window.history.state ?? {}), albahr: bag };
  if (push) window.history.pushState(state, "", window.location.href);
  else window.history.replaceState(state, "", window.location.href);
}

export function useHistoryScreen(
  scope: string,
  value: string,
  apply: (value: string) => void,
  options?: { seedValues?: readonly string[] },
) {
  const applyRef = useRef(apply);
  applyRef.current = apply;
  const valueRef = useRef(value);
  const restoringRef = useRef(false);
  const seededRef = useRef(false);
  const seedValues = options?.seedValues;

  // Restore on Back / Forward.
  useEffect(() => {
    const onPopState = () => {
      const restored = readBag()[scope];
      if (!restored || restored === valueRef.current) return;
      restoringRef.current = true;
      valueRef.current = restored;
      applyRef.current(restored);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [scope]);

  // Mirror screen changes into history.
  useEffect(() => {
    valueRef.current = value;
    if (restoringRef.current) {
      restoringRef.current = false;
      seededRef.current = true;
      return;
    }
    const bag = readBag();
    if (bag[scope] === value) {
      seededRef.current = true;
      return;
    }
    const isSeed =
      !seededRef.current || (seedValues?.includes(value) ?? false);
    writeBag({ ...bag, [scope]: value }, !isSeed);
    seededRef.current = true;
  }, [scope, value, seedValues]);
}
