/** A URL as people write it: "/cầu-lông" instead of its percent codes. */
export function readableUrl(url: string): string {
  const short = url.replace(/^https?:\/\//, "");
  try {
    return decodeURI(short);
  } catch {
    // A stray "%" is legal in a stored URL but cannot be decoded.
    return short;
  }
}
