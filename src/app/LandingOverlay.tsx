import { useEffect, useRef, useState } from "react";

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
 * First run: a small sample rail, one action, and privacy access (G001–G005).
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
            <i /><b /><em />
          </span>
          <span>Screenwell</span>
        </div>
        <h1>Create a mockup</h1>
        <div className="landing-demos" aria-label="Examples">
          <article className="landing-demo is-device"><span><i /><b /></span><strong>Device</strong></article>
          <article className="landing-demo is-browser"><span><i /><b /><em /></span><strong>Browser</strong></article>
          <article className="landing-demo is-type"><span>Aa</span><strong>Type</strong></article>
          <article className="landing-demo is-scene"><span><i /><b /></span><strong>Scene</strong></article>
        </div>
        <button ref={startRef} className="landing-start" type="button" onClick={start}>
          Open studio
        </button>
        <footer className="landing-footer"><a href="/privacy.html" target="_blank" rel="noreferrer">Privacy</a><span aria-hidden="true">·</span><a href="/terms.html" target="_blank" rel="noreferrer">Terms</a></footer>
      </div>
    </div>
  );
}
