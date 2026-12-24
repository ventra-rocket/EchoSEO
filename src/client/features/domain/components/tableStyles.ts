/** For a table that runs to the edges of its card: its text lines up with the card's own padding. */
export const FLUSH_TABLE_CLASS =
  "table table-sm [&_tbody_tr]:text-[13.5px] [&_:is(td,th):first-child]:pl-5 [&_:is(td,th):last-child]:pr-5";

/** Links inside table rows stay in the text colour; the arrow says they leave the app. */
export const TABLE_LINK_CLASS =
  "inline-flex max-w-full items-center gap-1 rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50 [&_svg]:text-muted-foreground";

export const NUMBER_COLUMN = {
  headerClassName: "text-right",
  cellClassName: "text-right whitespace-nowrap tabular-nums",
} as const;
