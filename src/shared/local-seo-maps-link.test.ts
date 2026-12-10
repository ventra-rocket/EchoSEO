import { describe, expect, it } from "vitest";
import { parseGoogleMapsLink } from "./local-seo-maps-link";

describe("parseGoogleMapsLink", () => {
  it("reads the name, the CID and the pin from a place link", () => {
    const parsed = parseGoogleMapsLink(
      "https://www.google.com/maps/place/Acme+Cafe/@40.4406248,-79.9958864,17z/data=!3m1!4b1!4m6!3m5!1s0x8834f16f48068503:0x8223fcf52f2e16e7!8m2!3d40.4406248!4d-79.9958864",
    );

    expect(parsed).toEqual({
      name: "Acme Cafe",
      // 0x8223fcf52f2e16e7 in decimal.
      cid: "9377616979104241383",
      latitude: 40.4406248,
      longitude: -79.9958864,
    });
  });

  it("prefers the place pin over the viewport the map was showing", () => {
    const parsed = parseGoogleMapsLink(
      "https://www.google.com/maps/place/Cafe/@10,20,15z/data=!4m2!3m1!8m2!3d30.5!4d40.25",
    );

    expect(parsed).toMatchObject({ latitude: 30.5, longitude: 40.25 });
  });

  it("reads a cid query link and a localized Google host", () => {
    expect(
      parseGoogleMapsLink("https://maps.google.com.vn/?cid=12345"),
    ).toMatchObject({ cid: "12345", name: null });
  });

  it("decodes an escaped name and leaves a coordinate-only path unnamed", () => {
    expect(
      parseGoogleMapsLink(
        "https://www.google.com/maps/place/Qu%C3%A1n+C%C3%A0+Ph%C3%AA/@10,20,15z",
      ),
    ).toMatchObject({ name: "Quán Cà Phê" });
    expect(
      parseGoogleMapsLink(
        "https://www.google.com/maps/place/10.1,20.2/@10.1,20.2,15z",
      ),
    ).toMatchObject({ name: null, latitude: 10.1 });
  });

  it("returns nothing for links that carry no place details", () => {
    // Short links resolve server-side only; we never follow them.
    expect(parseGoogleMapsLink("https://maps.app.goo.gl/abc123")).toBeNull();
    expect(
      parseGoogleMapsLink("https://example.com/maps/place/Acme"),
    ).toBeNull();
    expect(parseGoogleMapsLink("not a url")).toBeNull();
    expect(
      parseGoogleMapsLink("https://www.google.com/search?q=acme"),
    ).toBeNull();
  });
});
