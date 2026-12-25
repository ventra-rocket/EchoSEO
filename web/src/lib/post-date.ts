const format = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-06-05" as "5 June 2026", the same on the server and in the browser. */
export const formatPostDate = (date: string) => format.format(new Date(date));
