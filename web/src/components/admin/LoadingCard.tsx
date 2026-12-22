type LoadingCardProps = {
  label: string;
  rows: number;
};

/** Placeholder rows in a card while data loads, so the page is never blank. */
export function LoadingCard({ label, rows }: LoadingCardProps) {
  const rowNumbers = Array.from({ length: rows }, (_, index) => index);

  return (
    <div
      role="status"
      aria-label={label}
      aria-busy
      className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface shadow-card"
    >
      {rowNumbers.map((rowNumber) => (
        <div key={rowNumber} className="flex items-center gap-4 px-6 py-4">
          <span className="h-4 flex-1 animate-pulse rounded-sm bg-accent" />
          <span className="h-4 w-24 animate-pulse rounded-full bg-accent" />
        </div>
      ))}
    </div>
  );
}
