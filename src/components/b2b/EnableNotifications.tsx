// "Notifications ON karein" button + guidance, shared by the agent portal
// and the admin panel. Handles every push state: subscribed, default,
// denied, unsupported, and iPhone-needs-Add-to-Home-Screen.

import { useCallback, useEffect, useState } from "react";
import { Bell, BellOff, BellRing, Share, SquarePlus } from "lucide-react";
import { disablePush, enablePush, getPushState } from "@/lib/push";
import type { PushState } from "@/lib/push";

export function EnableNotifications({
  agentId,
}: {
  agentId?: string | null;
}) {
  const [state, setState] = useState<PushState | "loading">("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showIosSteps, setShowIosSteps] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setState(await getPushState());
    } catch {
      setState("unsupported");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function handleEnable() {
    setBusy(true);
    setError(null);
    try {
      setState(await enablePush(agentId));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Notifications could not be enabled on this device.",
      );
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDisable() {
    setBusy(true);
    setError(null);
    try {
      setState(await disablePush());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Notifications could not be turned off.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading" || state === "unsupported") return null;

  return (
    <div className="b2b-notify-wrap">
      {state === "subscribed" ? (
        <span className="b2b-notify-on">
          <BellRing size={15} aria-hidden="true" /> Notifications ON
          <button
            type="button"
            className="b2b-notify-off-btn"
            onClick={() => void handleDisable()}
            disabled={busy}
          >
            Turn off
          </button>
        </span>
      ) : state === "ios-needs-install" ? (
        <button
          type="button"
          className="b2b-btn b2b-btn-gold b2b-btn-sm"
          onClick={() => setShowIosSteps((prev) => !prev)}
          aria-expanded={showIosSteps}
        >
          <Bell size={15} aria-hidden="true" /> Notifications ON karein
        </button>
      ) : state === "denied" ? (
        <span className="b2b-notify-denied">
          <BellOff size={15} aria-hidden="true" /> Notifications blocked — browser
          settings mein is site ke liye Notifications "Allow" karein, phir page
          refresh karein.
        </span>
      ) : (
        <button
          type="button"
          className="b2b-btn b2b-btn-gold b2b-btn-sm"
          onClick={() => void handleEnable()}
          disabled={busy}
        >
          <Bell size={15} aria-hidden="true" />
          {busy ? "Please wait…" : "Notifications ON karein"}
        </button>
      )}

      {state === "ios-needs-install" && showIosSteps ? (
        <div className="b2b-ios-guide" role="note">
          <p>
            <strong>iPhone par notifications ke liye pehle ye karein:</strong>
          </p>
          <ol>
            <li>
              Neeche <Share size={13} aria-hidden="true" /> <strong>Share</strong>{" "}
              button dabayein.
            </li>
            <li>
              <SquarePlus size={13} aria-hidden="true" />{" "}
              <strong>Add to Home Screen</strong> choose karein, phir{" "}
              <strong>Add</strong>.
            </li>
            <li>
              Home screen par bane <strong>Al Bahr</strong> icon se portal
              kholein aur login karein.
            </li>
            <li>
              Phir <strong>Notifications ON karein</strong> dabayein aur{" "}
              <strong>Allow</strong> karein.
            </li>
          </ol>
          <p>Us ke baad request/quote ki notification seedha phone par aayegi.</p>
        </div>
      ) : null}

      {error ? <p className="b2b-notify-error">{error}</p> : null}
    </div>
  );
}
