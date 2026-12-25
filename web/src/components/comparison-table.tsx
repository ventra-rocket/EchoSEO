import { Check } from "@/landing/icons";

type Cell = { text: string; good?: boolean };

const COLUMNS = ["EchoSEO", "Search Console MCP repos", "Data connectors"];

const ROWS: { label: string; cells: [Cell, Cell, Cell] }[] = [
  {
    label: "Google Cloud setup",
    cells: [
      { text: "Once, about 10 minutes" },
      { text: "Once, on your own" },
      { text: "Usually not needed", good: true },
    ],
  },
  {
    label: "Cost",
    cells: [
      { text: "Free", good: true },
      { text: "Free", good: true },
      { text: "Paid, or a limited free tier" },
    ],
  },
  {
    label: "Access to your account",
    cells: [
      { text: "Read-only", good: true },
      { text: "Depends on the scopes you grant" },
      { text: "Varies" },
    ],
  },
  {
    label: "An app to check the agent's work",
    cells: [
      { text: "Yes, on the same data", good: true },
      { text: "Usually none" },
      { text: "Reports and dashboards" },
    ],
  },
  {
    label: "Other SEO tools for the agent",
    cells: [
      { text: "Site audit, keyword ideas, linking domains", good: true },
      { text: "Search Console only" },
      { text: "Other marketing data" },
    ],
  },
  {
    label: "Where it runs",
    cells: [
      { text: "Your machine or your Cloudflare account", good: true },
      { text: "Your machine", good: true },
      { text: "Their servers" },
    ],
  },
];

export function ComparisonTable() {
  return (
    <div
      className="not-prose my-8 overflow-x-auto"
      role="region"
      aria-label="EchoSEO compared with other ways to connect Search Console"
      tabIndex={0}
    >
      <table>
        <thead>
          <tr>
            <td className="w-[24%]" />
            {COLUMNS.map((name) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              {row.cells.map((cell, index) => (
                <td
                  key={COLUMNS[index]}
                  className={index === 0 ? "font-medium" : "text-ink-2"}
                >
                  <span className="flex items-start gap-2">
                    {cell.good ? (
                      <Check className="mt-1 shrink-0 text-brand" />
                    ) : null}
                    {cell.text}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
