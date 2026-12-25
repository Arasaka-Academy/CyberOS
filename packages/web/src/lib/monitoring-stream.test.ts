import { expect, it } from "vitest";
import { hasSequenceGap, parseMonitoringEvent } from "./monitoring-stream.js";

it("ignores malformed messages and incompatible versions", () => {
  const message = (data: unknown) => new MessageEvent("monitoring.status", { data });
  expect(parseMonitoringEvent(new Event("open"))).toBeNull();
  for (const data of [null, "{", "[]", "null", '{"protocolVersion":2,"type":"status"}', '{"protocolVersion":1}']) {
    expect(parseMonitoringEvent(message(data))).toBeNull();
  }
  const status = { protocolVersion: 1, type: "status", status: "ready" };
  expect(parseMonitoringEvent(message(JSON.stringify(status)))).toEqual(status);
});

it("tracks gaps and restarts independently for each producer", () => {
  const sequences = {};
  expect(hasSequenceGap(sequences, "monitor", 51)).toBe(false);
  expect(hasSequenceGap(sequences, "alerter", 7)).toBe(false);
  expect(hasSequenceGap(sequences, "monitor", 53)).toBe(true);
  expect(hasSequenceGap(sequences, "monitor", 54)).toBe(false);
  expect(hasSequenceGap(sequences, "alerter", 8)).toBe(false);
  expect(hasSequenceGap(sequences, "alerter", 1)).toBe(true);
  expect(hasSequenceGap(sequences, "alerter", 2)).toBe(false);
});
