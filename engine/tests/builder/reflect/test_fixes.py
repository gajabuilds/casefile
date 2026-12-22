"""Tests for step 5's fixes: which mistakes code fixes itself, and how it applies them."""

import pytest

from casefile.builder.reflect.fixes import apply_fixes, is_fixable
from casefile.builder.reflect.schema import FlagKind, NumberedRequirement
from casefile.pipeline import Requirement
from tests.factories import make_flag

NAME_RULE = Requirement(
    description="Collect the customer's full name and date of birth.",
    quote="collect the full name and date of birth of each customer",
    url="https://rulebook.example.test/identity",
)
ADDRESS_RULE = Requirement(
    description="Collect the customer's residential address.",
    quote="collect the residential address of each customer",
    url="https://rulebook.example.test/address",
)

NAME_AS_QUOTED = "Collect each customer's full name and date of birth."


@pytest.mark.parametrize(
    ("kind", "numbers", "fixed_description"),
    [
        pytest.param("duplicate", ["R1", "R2"], None, id="a duplicate"),
        pytest.param("not_a_customer_check", ["R1"], None, id="not a check on the customer"),
        pytest.param("not_for_this_request", ["R1"], None, id="not for this request"),
        pytest.param("not_what_the_page_says", ["R1"], NAME_AS_QUOTED, id="wording with a rewrite"),
    ],
)
def test_is_fixable_is_true_for_a_mistake_code_can_fix(
    kind: FlagKind, numbers: list[str], fixed_description: str | None
) -> None:
    flag = make_flag(kind, numbers, fixed_description=fixed_description)

    assert is_fixable(flag)


@pytest.mark.parametrize(
    ("kind", "numbers", "fixed_description"),
    [
        pytest.param("conflict", ["R1", "R2"], None, id="a conflict"),
        pytest.param("missing", [], None, id="something missing"),
        pytest.param("not_what_the_page_says", ["R1"], None, id="wording with no rewrite"),
        pytest.param(
            "not_what_the_page_says", ["R1", "R2"], NAME_AS_QUOTED, id="one rewrite for two"
        ),
    ],
)
def test_is_fixable_is_false_for_a_problem_the_admin_settles(
    kind: FlagKind, numbers: list[str], fixed_description: str | None
) -> None:
    flag = make_flag(kind, numbers, fixed_description=fixed_description)

    assert not is_fixable(flag)


def test_apply_fixes_records_a_rewording_with_the_requirement_as_it_was() -> None:
    flag = make_flag("not_what_the_page_says", ["R1"], fixed_description=NAME_AS_QUOTED)

    fixed = apply_fixes(numbered_list(NAME_RULE, ADDRESS_RULE), [flag])

    assert fixed.fixes[0].requirements == [NAME_RULE]


def test_apply_fixes_leaves_requirements_no_fix_names_as_they_were() -> None:
    flag = make_flag("not_what_the_page_says", ["R1"], fixed_description=NAME_AS_QUOTED)

    fixed = apply_fixes(numbered_list(NAME_RULE, ADDRESS_RULE), [flag])

    assert fixed.numbered[1].requirement == ADDRESS_RULE


def numbered_list(*requirements: Requirement) -> list[NumberedRequirement]:
    """The requirements numbered R1, R2 and on, all in one area."""
    numbered: list[NumberedRequirement] = []

    for index, requirement in enumerate(requirements):
        number = f"R{index + 1}"
        numbered.append(
            NumberedRequirement(number=number, area="identity", requirement=requirement)
        )

    return numbered
