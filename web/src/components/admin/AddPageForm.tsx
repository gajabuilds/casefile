import { Plus } from "lucide-react";
import { type SubmitEvent, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type AddPageFormProps = {
  areaName: string;
  checkLink: (link: string) => string | null;
  onAdd: (link: string) => void;
};

/** A link the admin adds to one area, checked before it joins the area's pages. */
export function AddPageForm({ areaName, checkLink, onAdd }: AddPageFormProps) {
  const [link, setLink] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const inputId = useId();
  const problemId = `${inputId}-problem`;
  const hasProblem = problem !== null;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedLink = link.trim();
    const foundProblem = checkLink(trimmedLink);

    if (foundProblem !== null) {
      setProblem(foundProblem);
      return;
    }

    onAdd(trimmedLink);
    setLink("");
    setProblem(null);
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-2">
      <Label htmlFor={inputId}>Add a page to {areaName}</Label>
      <div className="flex gap-2">
        <Input
          id={inputId}
          type="url"
          inputMode="url"
          placeholder="https://"
          value={link}
          aria-invalid={hasProblem}
          aria-describedby={hasProblem ? problemId : undefined}
          onChange={(event) => {
            setLink(event.target.value);
          }}
        />
        <Button type="submit" variant="outline">
          <Plus />
          Add
        </Button>
      </div>
      {hasProblem && (
        <p id={problemId} className="text-small text-fail">
          {problem}
        </p>
      )}
    </form>
  );
}
