import React, { useEffect, useRef, useState } from "react";

import { SIMULATED_SCAN } from "../../scanner/types";
import type { ScanRole, SimulatedScanMessage } from "../../scanner/types";
import styles from "./KasseSimulator.module.css";

const KASSE = { width: 1024, height: 768 };
const DISPLAY = { width: 800, height: 400 };
const GAP = 24;
const PADDING = 32;

/** The scale that fits both screens side by side in the browser window, never larger than life. */
const fitScale = () => Math.min(1, (window.innerWidth - 2 * PADDING - GAP) / (KASSE.width + DISPLAY.width));

/**
 * Both kasse screens at their real sizes in one page, for trying the kasse without the Posiflex. The frames
 * share this browser, so the customer display follows the kasse just as it does there. Test scans go to the
 * kasse; real readers work too when the kasse frame has focus.
 */
type Touch = { id: number; x: number; y: number };

const KasseSimulator = (): React.JSX.Element => {
  const kasse = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(fitScale);
  const [code, setCode] = useState("");
  const [showTouches, setShowTouches] = useState(true);
  const [touches, setTouches] = useState<Touch[]>([]);
  const nextTouch = useRef(0);

  useEffect(() => {
    document.title = "BBS kassesimulator";
    const onResize = () => setScale(fitScale());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const scan = (scanned: string, role: ScanRole | null) => {
    if (!scanned.trim()) return;
    const message: SimulatedScanMessage = { type: SIMULATED_SCAN, code: scanned.trim(), role };
    kasse.current?.contentWindow?.postMessage(message, window.location.origin);
  };

  // Marks each touch (or click) in the kasse with a fading ring, so touches show in screen recordings. The
  // kasse page is on the same origin, so its document can be listened to directly; it's a new document after
  // every load.
  const watchTouches = () => {
    const kasseWindow = kasse.current?.contentWindow;
    kasseWindow?.addEventListener(
      "pointerdown",
      (event) => {
        const touch = { id: nextTouch.current++, x: event.clientX, y: event.clientY };
        setTouches((shown) => [...shown, touch]);
      },
      { capture: true },
    );
  };
  const forgetTouch = (id: number) => setTouches((shown) => shown.filter((touch) => touch.id !== id));

  const frame = (size: { width: number; height: number }, label: string, src: string, ref?: typeof kasse) => (
    <figure className={styles.screen}>
      <figcaption>
        {label} · {size.width}×{size.height}
      </figcaption>
      <div className={styles.bezel} style={{ width: size.width * scale, height: size.height * scale }}>
        <iframe
          ref={ref}
          src={src}
          title={label}
          allow="serial; hid; fullscreen"
          onLoad={ref ? watchTouches : undefined}
          style={{ width: size.width, height: size.height, transform: `scale(${scale})` }}
        />
        {ref &&
          showTouches &&
          touches.map((touch) => (
            <span
              key={touch.id}
              className={styles.touch}
              style={{ left: touch.x * scale, top: touch.y * scale }}
              onAnimationEnd={() => forgetTouch(touch.id)}
            />
          ))}
      </div>
    </figure>
  );

  return (
    <div className={styles.simulator}>
      <header className={styles.header}>
        <h1>Kassesimulator</h1>
        <p>
          Kassen og kundeskjermen slik de ser ut på Posiflex-maskinen. Trykk i kassen som på berøringsskjermen.
          {scale < 1 && ` Vist i ${Math.round(scale * 100)} % størrelse for å få plass.`}
        </p>
        <label className={styles.option}>
          <input type="checkbox" checked={showTouches} onChange={(event) => setShowTouches(event.target.checked)} />
          Vis berøringer
        </label>
      </header>

      <div className={styles.screens} style={{ gap: GAP }}>
        {frame(KASSE, "Kasse (berøringsskjerm)", "/pos", kasse)}
        {frame(DISPLAY, "Kundeskjerm", "/customer-display")}
      </div>

      <section className={styles.scans}>
        <h2>Test-skanninger</h2>
        <form
          className={styles.row}
          onSubmit={(event) => {
            event.preventDefault();
            scan(code, null);
          }}
        >
          <input value={code} onChange={(event) => setCode(event.target.value)} placeholder="Strekkode eller kort-ID" />
          <button type="button" onClick={() => scan(code, "barcode")}>
            Som strekkode
          </button>
          <button type="button" onClick={() => scan(code, "nfc")}>
            Som kort
          </button>
        </form>
      </section>
    </div>
  );
};

export default KasseSimulator;
