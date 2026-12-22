import { describe, expect, it } from "vitest";

import type { Requirement, ReviewNote } from "@/api/builder";
import {
  countNotesToSettle,
  fixedNotes,
  fixTitle,
  notesAbout,
  standaloneNotes,
} from "@/lib/reviewNotes";

const SCREENING: Requirement = {
  description: "Screen every customer against sanctions lists.",
  quote: "all customers are screened against the relevant lists",
  url: "https://www.mas.gov.sg/aml",
};

const FREEZING: Requirement = {
  description: "Freeze the assets of designated people.",
  quote: "should immediately freeze any assets",
  url: "https://www.mas.gov.sg/aml",
};

function makeNote(kind: ReviewNote["kind"], requirements: Requirement[]): ReviewNote {
  return { kind, note: `A ${kind} note.`, detail: null, isFixed: false, requirements };
}

function makeFix(kind: ReviewNote["kind"], requirements: Requirement[]): ReviewNote {
  return { ...makeNote(kind, requirements), isFixed: true };
}

describe("notesAbout", () => {
  it("finds the notes that name the requirement", () => {
    const unclear = makeNote("unclear", [SCREENING]);
    const process = makeNote("not_a_customer_check", [FREEZING]);

    const notes = notesAbout(SCREENING, [unclear, process]);

    expect(notes).toEqual([unclear]);
  });

  it("puts a conflict on each requirement it names", () => {
    const conflict = makeNote("conflict", [SCREENING, FREEZING]);

    const onScreening = notesAbout(SCREENING, [conflict]);
    const onFreezing = notesAbout(FREEZING, [conflict]);

    expect(onScreening).toEqual([conflict]);
    expect(onFreezing).toEqual([conflict]);
  });

  it("leaves out a mistake Casefile already fixed", () => {
    const reworded = makeFix("not_what_the_page_says", [SCREENING]);

    const notes = notesAbout(SCREENING, [reworded]);

    expect(notes).toEqual([]);
  });

  it("doesn't match a requirement that quotes other words", () => {
    const rewordedScreening = { ...SCREENING, quote: "customers are screened" };
    const unclear = makeNote("unclear", [rewordedScreening]);

    const notes = notesAbout(SCREENING, [unclear]);

    expect(notes).toEqual([]);
  });
});

describe("standaloneNotes", () => {
  it("keeps notes about no requirement and leaves out gaps", () => {
    const missing = makeNote("missing", []);
    const gap = makeNote("gap", []);
    const unclear = makeNote("unclear", [SCREENING]);

    const notes = standaloneNotes([missing, gap, unclear]);

    expect(notes).toEqual([missing]);
  });
});

describe("countNotesToSettle", () => {
  it("counts every note except a gap and a fix", () => {
    const notes = [
      makeNote("gap", []),
      makeNote("unclear", [SCREENING]),
      makeNote("missing", []),
      makeFix("duplicate", [FREEZING]),
    ];

    const count = countNotesToSettle(notes);

    expect(count).toBe(2);
  });
});

describe("fixedNotes", () => {
  it("keeps only the mistakes Casefile already fixed", () => {
    const duplicate = makeFix("duplicate", [SCREENING, FREEZING]);
    const missing = makeNote("missing", []);

    const notes = fixedNotes([duplicate, missing]);

    expect(notes).toEqual([duplicate]);
  });
});

describe("fixTitle", () => {
  it("says what Casefile did about the mistake", () => {
    const title = fixTitle("duplicate");

    expect(title).toBe("Removed a repeat");
  });

  it("falls back to the note's title for a kind Casefile doesn't fix", () => {
    const title = fixTitle("conflict");

    expect(title).toBe("The pages disagree");
  });
});
