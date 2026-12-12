import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

const INTRO_STORAGE_KEY = "screenwell.intro-seen";
const LEGACY_INTRO_STORAGE_KEY = "launch-studio.intro-seen";

export function hasSeenIntro(): boolean {
  try {
    return (
      window.localStorage.getItem(INTRO_STORAGE_KEY) === "1" ||
      window.localStorage.getItem(LEGACY_INTRO_STORAGE_KEY) === "1"
    );
  } catch {
    return true;
  }
}

function rememberIntro(): void {
  try {
    window.localStorage.setItem(INTRO_STORAGE_KEY, "1");
  } catch {
    // Storage can be unavailable (private mode); the intro then simply shows again.
  }
}

interface LandingOverlayProps {
  onStart: () => void;
}

/**
 * First run: one sentence about what the studio makes, one action. Nothing is gated behind it and
 * it never repeats once dismissed (G001–G005).
 */
export function LandingOverlay({ onStart }: LandingOverlayProps) {
  const [closing, setClosing] = useState(false);
  const startRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    startRef.current?.focus();
  }, []);

  const start = () => {
    rememberIntro();
    setClosing(true);
    onStart();
  };

  return (
    <div
      className={`landing-overlay${closing ? " is-closing" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="Welcome"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          start();
        }
      }}
    >
      <div className="landing-card">
        <div className="landing-brand">
          <span className="landing-logo" aria-hidden="true">
            <Icon name="image" size={18} />
          </span>
          <span>Screenwell</span>
        </div>
        <h1>Create Amazing Mockups</h1>
        <button ref={startRef} className="landing-start" type="button" onClick={start}>
          Start Creating
        </button>
      </div>
    </div>
  );
}
