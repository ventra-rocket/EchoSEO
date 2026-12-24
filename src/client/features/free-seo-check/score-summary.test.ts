import { describe, expect, it } from "vitest";
import { CWV_METRICS, metricTone } from "./score-summary";

describe("metricTone", () => {
  it("treats the threshold itself as still passing (web.dev's <= semantics)", () => {
    expect(metricTone(2500, 2500, 4000)).toBe("text-success");
    expect(metricTone(2501, 2500, 4000)).toBe("text-warning");
    expect(metricTone(4000, 2500, 4000)).toBe("text-warning");
    expect(metricTone(4001, 2500, 4000)).toBe("text-error");
  });
});

describe("CWV_METRICS formatting", () => {
  const byKey = Object.fromEntries(CWV_METRICS.map((m) => [m.key, m]));

  it("renders each metric in its conventional unit", () => {
    expect(byKey.lcpMs.format(5320)).toBe("5.3s");
    expect(byKey.inpMs.format(183.4)).toBe("183ms");
    expect(byKey.cls.format(0.03)).toBe("0.03");
    expect(byKey.ttfbMs.format(48)).toBe("48ms");
  });
});
