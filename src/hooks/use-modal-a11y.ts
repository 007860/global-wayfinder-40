import { useEffect, useRef } from "react";

/**
 * Shared modal behaviour (audit M28): Escape closes, body scroll is locked
 * while open, focus moves into the dialog on open, Tab is trapped inside,
 * and focus returns to the element that opened it on close.
 * Pair with role="dialog" aria-modal="true" and an aria-label/labelledby
 * on the element the returned ref is attached to.
 */
// Stack of open dialogs: only the topmost one answers Escape/Tab, so a
// flyer/booking modal nested inside the service modal closes alone.
const dialogStack: symbol[] = [];
let savedOverflow: string | null = null;

export function useModalA11y<T extends HTMLElement = HTMLDivElement>(
  onClose: () => void,
  active = true,
) {
  const ref = useRef<T | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!active) return;
    const id = Symbol("dialog");
    dialogStack.push(id);
    const isTop = () => dialogStack[dialogStack.length - 1] === id;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    if (savedOverflow === null) savedOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const node = ref.current;
    const focusables = () =>
      node
        ? Array.from(
            node.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((el) => el.offsetParent !== null || el === document.activeElement)
        : [];
    // Focus the dialog itself first so screen readers announce its label;
    // fall back to the first control when the panel is not focusable.
    if (node) {
      if (!node.hasAttribute("tabindex")) node.setAttribute("tabindex", "-1");
      node.focus({ preventScroll: true });
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isTop()) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== "Tab" || !node) return;
      const items = focusables();
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === node)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      const i = dialogStack.indexOf(id);
      if (i >= 0) dialogStack.splice(i, 1);
      document.removeEventListener("keydown", onKeyDown, true);
      if (dialogStack.length === 0) {
        document.body.style.overflow = savedOverflow ?? "";
        savedOverflow = null;
      }
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [active]);

  return ref;
}
