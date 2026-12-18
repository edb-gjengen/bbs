import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isSerialPortPicked } from "./config.ts";
import { WedgeBuffer } from "./drivers/keyboardWedge.ts";
import { BEEP, FIND_CARD, buildFrame, parseResponse, uidFromFindCard } from "./drivers/wcopyProtocol.ts";
import { LineSplitter, describePort } from "./drivers/webSerial.ts";
import { normalizeScan, withoutScan } from "./normalize.ts";
import { routeKeyboardScan } from "./routing.ts";

const type = (buffer: WedgeBuffer, keys: string[], start: number, interval: number) =>
  keys.map((key, i) => buffer.key(key, start + i * interval));

describe("WedgeBuffer", () => {
  const settings = { maxKeyIntervalMs: 30, minLength: 4 };

  it("returns a fast burst ended by Enter", () => {
    const results = type(new WedgeBuffer(settings), [..."7044610873585", "Enter"], 1000, 5);
    assert.equal(results.at(-1), "7044610873585");
    assert.ok(results.slice(0, -1).every((result) => result === null));
  });

  it("accepts Tab as terminator and skips modifier keys", () => {
    const results = type(new WedgeBuffer(settings), ["Shift", ..."04A2", "Shift", ..."3BC1", "Tab"], 0, 3);
    assert.equal(results.at(-1), "04A23BC1");
  });

  it("ignores a person typing", () => {
    const results = type(new WedgeBuffer(settings), [..."1000", "Enter"], 0, 120);
    assert.equal(results.at(-1), null);
  });

  it("ignores fast human typing", () => {
    assert.equal(type(new WedgeBuffer(settings), [..."1000", "Enter"], 0, 70).at(-1), null);
  });

  it("tolerates one late keystroke within a scan", () => {
    const buffer = new WedgeBuffer(settings);
    const times = [0, 5, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130, 135, 140];
    const results = [..."7037120018601", "Enter"].map((key, i) => buffer.key(key, times[i]));
    assert.equal(results.at(-1), "7037120018601");
  });

  it("ignores short bursts", () => {
    assert.equal(type(new WedgeBuffer(settings), [..."12", "Enter"], 0, 5).at(-1), null);
  });

  it("drops slow keys typed before a scan", () => {
    const buffer = new WedgeBuffer(settings);
    type(buffer, [..."abc"], 0, 200);
    assert.equal(type(buffer, [..."12345", "Enter"], 2000, 5).at(-1), "12345");
  });

  it("handles scans one after another", () => {
    const buffer = new WedgeBuffer(settings);
    assert.equal(type(buffer, [..."1111", "Enter"], 0, 5).at(-1), "1111");
    assert.equal(type(buffer, [..."2222", "Enter"], 30, 5).at(-1), "2222");
  });
});

describe("LineSplitter", () => {
  it("splits on any line ending and keeps partial lines", () => {
    const lines = new LineSplitter();
    assert.deepEqual(lines.push("123"), []);
    assert.deepEqual(lines.push("45\r\n678\r"), ["12345", "678"]);
    assert.deepEqual(lines.push("\n9\n\n"), ["9"]);
  });

  it("flushes a code sent without a line ending", () => {
    const lines = new LineSplitter();
    assert.deepEqual(lines.push("7037120018601"), []);
    assert.deepEqual(lines.flush(), ["7037120018601"]);
    assert.deepEqual(lines.flush(), []);
  });
});

describe("routeKeyboardScan", () => {
  const keyboard = (prefix = "") => ({ driver: "keyboard" as const, prefix });

  it("assigns scans to the only keyboard device", () => {
    assert.deepEqual(routeKeyboardScan("123", { barcode: keyboard() }), { code: "123", role: "barcode" });
  });

  it("cannot tell two keyboard devices without prefixes apart", () => {
    assert.deepEqual(routeKeyboardScan("123", { barcode: keyboard(), nfc: keyboard() }), { code: "123", role: null });
  });

  it("uses prefixes and strips them", () => {
    const devices = { barcode: keyboard(), nfc: keyboard("#") };
    assert.deepEqual(routeKeyboardScan("#04A2", devices), { code: "04A2", role: "nfc" });
    assert.deepEqual(routeKeyboardScan("7044", devices), { code: "7044", role: "barcode" });
  });

  it("prefers the longest matching prefix", () => {
    const devices = { barcode: keyboard("]E"), nfc: keyboard("]") };
    assert.deepEqual(routeKeyboardScan("]E07044", devices), { code: "07044", role: "barcode" });
    assert.deepEqual(routeKeyboardScan("]AB", devices), { code: "AB", role: "nfc" });
    assert.deepEqual(routeKeyboardScan("AB", devices), { code: "AB", role: null });
  });
});

describe("normalizeScan", () => {
  it("matches the backend", () => {
    assert.equal(normalizeScan("04:a2:3b:c1"), "04A23BC1");
    assert.equal(normalizeScan("de ad-be ef"), "DEADBEEF");
    assert.equal(normalizeScan("7044610873585"), "7044610873585");
  });
});

// Frames captured from a real reader (0416:b030)
const hex = (text: string) => Uint8Array.from(text.split(" "), (byte) => parseInt(byte, 16));

describe("wCopy protocol", () => {
  it("builds frames like the vendor software", () => {
    // Get UID as sent to the real reader, which answered it
    assert.deepEqual(buildFrame([0xff, 0xca, 0x00, 0x00, 0x00], 0), hex("01 0b 00 00 ff ca 00 00 00 2a fe"));
    assert.deepEqual(buildFrame(FIND_CARD, 0).slice(0, 5), hex("01 0f 00 00 ff"));
    assert.equal(buildFrame(BEEP, 0x0102)[2], 0x02);
    assert.equal(buildFrame(BEEP, 0x0102)[3], 0x01);
  });

  it("finds a card in a padded 64-byte report", () => {
    const report = new Uint8Array(64);
    report.set(hex("02 14 01 80 d5 4b 01 01 00 04 08 04 4b da 03 cf 90 00 af fd"));
    const response = parseResponse(report);
    assert.equal(response?.seq, 0x8001);
    assert.equal(uidFromFindCard(response!.payload), "4BDA03CF");
  });

  it("reads 7-byte UIDs and ignores the ATS after them", () => {
    // DESFire: SENS_RES 03 44, SEL_RES 20, 7-byte UID, then ATS
    const payload = hex("d5 4b 01 01 03 44 20 07 04 a2 3b c1 5e 6f 80 06 75 77 81 02 80 90 00");
    assert.equal(uidFromFindCard(payload), "04A23BC15E6F80");
  });

  it("reports no card", () => {
    assert.equal(uidFromFindCard(hex("d5 4b 63 00")), null);
    assert.equal(uidFromFindCard(hex("d5 4b 00 90 00")), null);
    assert.equal(uidFromFindCard(hex("4b da 03 cf 90 00")), null);
  });

  it("reads the beep acknowledgement", () => {
    assert.deepEqual(parseResponse(hex("02 08 01 00 90 01 63 fd"))?.payload, hex("90 01"));
  });

  it("rejects damaged frames", () => {
    assert.equal(parseResponse(hex("02 0c 01 00 4b da 03 cf 90 00 68 fd")), null);
    assert.equal(parseResponse(hex("02 0c 01 00 4b da 03 cf 90 00 69 fe")), null);
    assert.equal(parseResponse(hex("01 0b 00 00 ff ca 00 00 00 2a fe")), null);
  });
});

describe("isSerialPortPicked", () => {
  const serial = { driver: "serial", baudRate: 9600 } as const;

  it("is false until a port is picked", () => {
    assert.equal(isSerialPortPicked(serial), false);
  });

  it("accepts a built-in COM port, which has no USB IDs", () => {
    assert.equal(isSerialPortPicked({ ...serial, picked: true }), true);
  });

  it("accepts settings saved before `picked` existed", () => {
    assert.equal(isSerialPortPicked({ ...serial, usbVendorId: 0x067e, usbProductId: 0x0803 }), true);
  });
});

describe("describePort", () => {
  it("names USB and built-in ports", () => {
    assert.equal(describePort({ usbVendorId: 0x0d3a, usbProductId: 0x0b01 }), "USB 0d3a:0b01");
    assert.equal(describePort({}), "Innebygd serieport");
  });
});

describe("withoutScan", () => {
  it("takes the code off the end of what was typed", () => {
    assert.equal(withoutScan("127044610873585", "7044610873585"), "12");
    assert.equal(withoutScan("7044610873585", "7044610873585"), "");
  });

  it("leaves a field the code wasn't typed into alone", () => {
    assert.equal(withoutScan("12", "7044610873585"), "12");
    assert.equal(withoutScan("", "7044610873585"), "");
    assert.equal(withoutScan("12", ""), "12");
  });
});
