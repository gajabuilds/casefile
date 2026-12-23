import { cn } from "@/lib/cn";

type GroupChoicesProps = {
  groups: string[];
  chosen: string[];
  onChange: (chosen: string[]) => void;
};

/** "Which of these are you?": a checkbox for each kind of customer the documents name. */
export function GroupChoices({ groups, chosen, onChange }: GroupChoicesProps) {
  function handleToggle(group: string) {
    const isChosen = chosen.includes(group);
    const others = chosen.filter((other) => other !== group);
    onChange(isChosen ? others : [...chosen, group]);
  }

  return (
    <fieldset aria-describedby="groups-hint" className="flex flex-col gap-3">
      <legend className="mb-1 text-heading">Which of these are you?</legend>
      <p id="groups-hint" className="text-small text-muted">
        Tick all that fit, or none. It decides which documents you need.
      </p>

      {groups.map((group) => {
        const isChosen = chosen.includes(group);

        return (
          <label
            key={group}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-md border border-border-strong px-4 py-3 text-body transition-colors hover:bg-accent",
              isChosen && "border-primary bg-primary-soft hover:bg-primary-soft",
            )}
          >
            <input
              type="checkbox"
              checked={isChosen}
              onChange={() => {
                handleToggle(group);
              }}
              className="size-4 shrink-0 accent-primary"
            />
            {group}
          </label>
        );
      })}
    </fieldset>
  );
}
