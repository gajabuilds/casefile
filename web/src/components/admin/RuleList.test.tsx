import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RuleList } from "@/components/admin/RuleList";
import { SPECIMEN_OTHER_REQUIREMENT, SPECIMEN_RULE, SPECIMEN_RULE_SET } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";

describe("RuleList", () => {
  it("lists each rule under the document it reads, one line each with its check", () => {
    renderWithProviders(<RuleList ruleSet={SPECIMEN_RULE_SET} />);

    const rules = screen.getByRole("list", { name: "Rules on Bank statement" });
    expect(within(rules).getByText(SPECIMEN_RULE.description)).toBeInTheDocument();
    expect(within(rules).getByText("At most 90 days old")).toBeInTheDocument();
    expect(screen.getByText("1 rule")).toBeInTheDocument();
  });

  it("keeps the quote the rule comes from folded until the admin opens the rule", async () => {
    const { user } = renderWithProviders(<RuleList ruleSet={SPECIMEN_RULE_SET} />);
    const quote = screen.getByText(SPECIMEN_RULE.source.quote);

    expect(quote).not.toBeVisible();
    await user.click(screen.getByText(SPECIMEN_RULE.description));

    expect(quote).toBeVisible();
    expect(
      screen.getByRole("link", { name: /Open the page on rulebook.sama.gov.sa/ }),
    ).toHaveAttribute("href", SPECIMEN_RULE.source.url);
  });

  it("folds the requirements no rule checks to one line, and lists each with why on a click", async () => {
    const { user } = renderWithProviders(<RuleList ruleSet={SPECIMEN_RULE_SET} />);
    const requirement = screen.getByText(SPECIMEN_OTHER_REQUIREMENT.description);

    expect(requirement).not.toBeVisible();
    await user.click(screen.getByText("1 requirement to check by hand"));

    expect(requirement).toBeVisible();
    expect(screen.getByText(/No document check can test a deposit's amount/)).toBeVisible();
  });

  it("says no rule was drafted when none fits", () => {
    const ruleSet = { ...SPECIMEN_RULE_SET, documents: [], rules: [] };
    renderWithProviders(<RuleList ruleSet={ruleSet} />);

    expect(screen.getByText("No rule drafted")).toBeInTheDocument();
  });

  it("leaves out the unchecked list when every requirement has a rule", () => {
    const ruleSet = { ...SPECIMEN_RULE_SET, unchecked: [] };
    renderWithProviders(<RuleList ruleSet={ruleSet} />);

    expect(screen.queryByText(/to check by hand/)).not.toBeInTheDocument();
  });
});
