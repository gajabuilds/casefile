const STEPS = [
  {
    number: "01",
    title: "Describe the process",
    description: "Country, customer, product, and what you need checked, in your own words.",
  },
  {
    number: "02",
    title: "Review the sources",
    description:
      "Casefile picks the KYC areas and finds an official page for each. Remove or add any.",
  },
  {
    number: "03",
    title: "Approve the checks",
    description: "Each drafted check cites its page and quote. It runs only after you approve it.",
  },
];

/** The three things an admin does to set up a pipeline, in order. */
export function HowItWorks() {
  return (
    <ol className="grid w-full gap-4 md:grid-cols-3">
      {STEPS.map((step) => (
        <li
          key={step.number}
          className="flex flex-col gap-2 rounded-md border border-border bg-surface p-6 text-left"
        >
          <span className="font-mono text-caption text-primary">{step.number}</span>
          <span className="font-semibold">{step.title}</span>
          <span className="text-control text-muted">{step.description}</span>
        </li>
      ))}
    </ol>
  );
}
