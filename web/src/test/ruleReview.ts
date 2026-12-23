/** The admin's review of the drafted rules, as components get it, for tests to change. */

import { vi } from "vitest";

import type { RuleReview } from "@/lib/ruleReview";

/** A review of one drafted rule with nothing in flight, each action recorded. */
export function makeRuleReview(changes: Partial<RuleReview> = {}): RuleReview {
  return {
    ruleCount: 1,
    approvedAt: null,
    isEditing: false,
    isSaving: false,
    isApproving: false,
    saveFailure: null,
    approveFailure: null,
    startEditing: vi.fn(),
    cancelEditing: vi.fn(),
    save: vi.fn(),
    approve: vi.fn(),
    ...changes,
  };
}
