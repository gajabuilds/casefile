type ReferenceProps = {
  traceId: string | null;
};

/** The engine's trace id for a request, small and selectable, so a problem can be traced. */
export function Reference({ traceId }: ReferenceProps) {
  if (traceId === null) {
    return null;
  }

  return (
    <p className="text-caption font-normal text-faint">
      Reference: <span className="font-mono select-all">{traceId}</span>
    </p>
  );
}
