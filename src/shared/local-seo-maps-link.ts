/**
 * Read what a pasted Google Maps place link already says about a business —
 * its name, its CID and its pin — so the owner can set a tracker up without a
 * paid lookup. Short links (maps.app.goo.gl) carry none of it and return null.
 */

type MapsLinkDetails = {
  name: string | null;
  cid: string | null;
  latitude: number | null;
  longitude: number | null;
};

const GOOGLE_HOST = /^(www\.|maps\.)?google\.[a-z.]+$/;

function parseCoordinate(lat: string, lng: string) {
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return { latitude, longitude };
}

/** The feature id's second half is the CID in hex: `0x…:0x<cid>`. */
export function cidFromFeatureId(text: string) {
  const match = /0x[0-9a-f]+:0x([0-9a-f]{1,16})(?![0-9a-f])/i.exec(text);
  if (!match) return null;
  const cid = BigInt(`0x${match[1]}`);
  // Google writes zero when it leaves the id out.
  return cid === 0n ? null : cid.toString(10);
}

function placeName(pathname: string) {
  const match = /\/maps\/place\/([^/]+)/.exec(pathname);
  if (!match) return null;
  try {
    const name = decodeURIComponent(match[1].replace(/\+/g, " ")).trim();
    // A place path can hold coordinates instead of a name.
    return name && !/^-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?$/.test(name) ? name : null;
  } catch {
    return null;
  }
}

export function parseGoogleMapsLink(input: string): MapsLinkDetails | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (!GOOGLE_HOST.test(url.hostname)) return null;
  if (!url.pathname.startsWith("/maps") && !url.searchParams.has("cid")) {
    return null;
  }

  const text = decodeURIComponent(url.pathname + url.search);
  const queryCid = url.searchParams.get("cid");
  const cid =
    queryCid && /^\d{1,20}$/.test(queryCid) ? queryCid : cidFromFeatureId(text);

  // The place pin (!3d…!4d…) is where the business is; the `@lat,lng` viewport
  // is only where the map was looking, so it is the fallback.
  const pin = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(text);
  const viewport = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(text);
  const point = pin
    ? parseCoordinate(pin[1], pin[2])
    : viewport
      ? parseCoordinate(viewport[1], viewport[2])
      : null;

  const details: MapsLinkDetails = {
    name: placeName(url.pathname),
    cid,
    latitude: point?.latitude ?? null,
    longitude: point?.longitude ?? null,
  };
  return details.name || details.cid || point ? details : null;
}
