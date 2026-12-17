import React, { useState } from "react";

import { useKeyboardSetting } from "../../hooks/useKeyboardSetting";
import { useToast } from "../../hooks/useToast";
import { useScan, useScanner } from "../../scanner/ScannerContext";
import { DEFAULT_CONFIG, DEVICE_DEFAULTS, DeviceConfig, DriverKind, isSerialPortPicked } from "../../scanner/config";
import { DRIVER_INFO } from "../../scanner/drivers";
import { pickWCopyReader } from "../../scanner/drivers/wcopy";
import { describePort, pickSerialPort } from "../../scanner/drivers/webSerial";
import { DriverStatus, SCAN_ROLES, Scan, ScanRole } from "../../scanner/types";
import styles from "./ScannerSettings.module.css";

const ROLE_LABELS: Record<ScanRole, { title: string; name: string; use: string }> = {
  barcode: { title: "Strekkodeleser", name: "strekkodeleseren", use: "Velger varer i kassa." },
  nfc: { title: "Kortleser (NFC/RFID)", name: "kortleseren", use: "Velger hvem som kjøper eller setter inn penger." },
};

const STATUS_LABELS: Record<DriverStatus["state"], string> = {
  off: "Av",
  ready: "Klar",
  connecting: "Kobler til",
  "needs-permission": "Må velges",
  unsupported: "Ikke støttet",
  error: "Feil",
};

const StatusBadge = ({ status }: { status: DriverStatus }) => (
  <span className={styles.status} data-state={status.state}>
    {STATUS_LABELS[status.state]}
  </span>
);

type DeviceOptionsProps = {
  device: DeviceConfig;
  onChange: (device: DeviceConfig) => void;
};

const DeviceOptions = ({ device, onChange }: DeviceOptionsProps) => {
  const { showToast } = useToast();

  if (device.driver === "serial") {
    const pick = async () => {
      try {
        onChange({ ...device, ...(await pickSerialPort()) });
      } catch (error) {
        // Closing the browser's port picker without choosing also lands here
        if (error instanceof Error && error.name !== "NotFoundError") showToast(error.message, "danger");
      }
    };
    return (
      <>
        <div className={styles.row}>
          <button type="button" onClick={pick}>
            {isSerialPortPicked(device) ? "Velg en annen enhet" : "Velg enhet"}
          </button>
          {isSerialPortPicked(device) && <span>{describePort(device)}</span>}
        </div>
        <label>
          Baudrate
          <input
            type="number"
            min={300}
            defaultValue={device.baudRate}
            onBlur={(event) => onChange({ ...device, baudRate: Number(event.target.value) || 57600 })}
          />
        </label>
      </>
    );
  }

  if (device.driver === "wcopy") {
    const pick = async () => {
      try {
        await pickWCopyReader();
        // Restarts the driver, which then finds the reader
        onChange({ ...device });
      } catch (error) {
        if (error instanceof Error && error.name !== "NotFoundError") showToast(error.message, "danger");
      }
    };
    return (
      <>
        <div className={styles.row}>
          <button type="button" onClick={pick}>
            Velg leser
          </button>
        </div>
        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={device.beep}
            onChange={(event) => onChange({ ...device, beep: event.target.checked })}
          />
          Pip når et kort leses
        </label>
      </>
    );
  }

  if (device.driver === "websocket") {
    return (
      <label>
        Adresse
        <input defaultValue={device.url} onBlur={(event) => onChange({ ...device, url: event.target.value.trim() })} />
      </label>
    );
  }

  return null;
};

const ScannerSettings = (): React.JSX.Element => {
  const { config, setConfig, status } = useScanner();
  const [onScreenKeyboard, setOnScreenKeyboard] = useKeyboardSetting();
  const [recent, setRecent] = useState<(Scan & { at: Date })[]>([]);

  useScan((scan) => setRecent((current) => [{ ...scan, at: new Date() }, ...current].slice(0, 8)));

  const setDevice = (role: ScanRole, device: DeviceConfig) =>
    setConfig({ ...config, devices: { ...config.devices, [role]: device } });

  const keyboards = SCAN_ROLES.flatMap((role) => {
    const device = config.devices[role];
    return device.driver === "keyboard" ? [{ role, device }] : [];
  });
  const hasPrefix = keyboards.some(({ device }) => device.prefix);
  const { maxKeyIntervalMs, minLength } = config.keyboard;
  const keyboardChanged =
    hasPrefix ||
    maxKeyIntervalMs !== DEFAULT_CONFIG.keyboard.maxKeyIntervalMs ||
    minLength !== DEFAULT_CONFIG.keyboard.minLength;

  return (
    <div className={styles.page}>
      <h2>Skanneroppsett</h2>
      <p className={styles.intro}>
        Hvilke lesere som er koblet til denne maskinen, og hvordan. Innstillingene lagres i denne nettleseren. Alt
        fungerer uten lesere også: da velger man person og varer ved å trykke.
      </p>

      <div className={styles.devices}>
        {SCAN_ROLES.map((role) => {
          const device = config.devices[role];
          const state = status[role];
          return (
            <section key={role} className={styles.box}>
              <header>
                <div className={styles.title}>
                  <h3>{ROLE_LABELS[role].title}</h3>
                  <StatusBadge status={state} />
                </div>
                <p className={styles.muted}>{ROLE_LABELS[role].use}</p>
                {/* A keyboard has nothing to say beyond being ready */}
                {device.driver !== "keyboard" && "detail" in state && state.detail && (
                  <p className={styles.detail} data-state={state.state}>
                    {state.detail}
                  </p>
                )}
              </header>
              <label>
                Tilkobling
                <select
                  value={device.driver}
                  onChange={(event) => setDevice(role, DEVICE_DEFAULTS[event.target.value as DriverKind])}
                >
                  {(Object.keys(DRIVER_INFO) as DriverKind[]).map((kind) => (
                    <option key={kind} value={kind}>
                      {DRIVER_INFO[kind].label}
                    </option>
                  ))}
                </select>
                <small>{DRIVER_INFO[device.driver].description}</small>
              </label>
              {/* key: show the saved values again after switching driver or resetting */}
              <DeviceOptions key={JSON.stringify(device)} device={device} onChange={(next) => setDevice(role, next)} />
            </section>
          );
        })}
      </div>

      <section className={styles.box}>
        <header>
          <h3>Skjermtastatur</h3>
          <p className={styles.muted}>
            For en berøringsskjerm uten tastatur. Det kommer opp når du trykker på et felt du kan skrive i.
          </p>
        </header>
        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={onScreenKeyboard}
            onChange={(event) => setOnScreenKeyboard(event.target.checked)}
          />
          Vis tastatur på skjermen
        </label>
      </section>

      <section className={styles.box}>
        <header>
          <h3>Test</h3>
          <p className={styles.muted}>Skann noe for å se hva BBS mottar.</p>
        </header>
        {recent.length ? (
          <ul className={styles.recent}>
            {recent.map((scan) => (
              <li key={scan.at.getTime() + scan.code}>
                <span className={styles.muted}>{scan.at.toLocaleTimeString("nb")}</span>
                <code>{scan.code}</code>
                <span>{scan.role ? ROLE_LABELS[scan.role].title : "Ukjent leser"}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>Ingen skanninger ennå.</p>
        )}
      </section>

      {keyboards.length > 0 && (
        <details className={styles.box} open={keyboardChanged}>
          <summary>Flere valg for USB-tastatur</summary>
          {/* key: show the saved values again after resetting */}
          <div className={styles.keyboard} key={JSON.stringify([config.keyboard, keyboards])}>
            {keyboards.length > 1 && !hasPrefix && (
              <p className={styles.wide}>
                Begge leserne er tastatur, så BBS ser ikke hvilken som skannet. Den sjekker først om koden er en vare,
                ellers om den er et kort. Det holder som regel.
              </p>
            )}
            {keyboards.map(({ role, device }) => (
              <label key={role}>
                Prefiks for {ROLE_LABELS[role].name} (valgfritt)
                <input
                  defaultValue={device.prefix}
                  onBlur={(event) => setDevice(role, { ...device, prefix: event.target.value })}
                  placeholder="Ingen"
                />
                <small>
                  Tegn leseren sender før hver kode. Trengs bare for å skille to lesere som begge er tastatur.
                </small>
              </label>
            ))}
            <label>
              Maks snittid mellom tegn (ms)
              <input
                type="number"
                min={5}
                defaultValue={maxKeyIntervalMs}
                onBlur={(event) =>
                  setConfig({
                    ...config,
                    keyboard: { ...config.keyboard, maxKeyIntervalMs: Number(event.target.value) || 30 },
                  })
                }
              />
              <small>
                Tastetrykk som i snitt kommer raskere enn dette, regnes som en skanning. Øk om skanninger ikke blir
                oppdaget.
              </small>
            </label>
            <label>
              Minste lengde
              <input
                type="number"
                min={1}
                defaultValue={minLength}
                onBlur={(event) =>
                  setConfig({ ...config, keyboard: { ...config.keyboard, minLength: Number(event.target.value) || 4 } })
                }
              />
              <small>Kortere koder enn dette regnes ikke som en skanning.</small>
            </label>
          </div>
        </details>
      )}

      <button type="button" onClick={() => setConfig(DEFAULT_CONFIG)}>
        Tilbakestill
      </button>
    </div>
  );
};

export default ScannerSettings;
