"""Small builders for test data. Each returns a valid object; a test changes only what it checks."""

from casefile.ai.tools.web.web_search import SearchResult
from casefile.builder.draft_rules.schema import Draft, DraftedRule, SkippedRequirement
from casefile.builder.extract_requirements.schema import FoundRequirement, FoundRequirements
from casefile.builder.reflect.schema import Flag, FlagKind, Flags
from casefile.builder.research.schema import (
    AskedCheck,
    PlannedArea,
    SearchPlan,
    SourcePick,
    SourcePicks,
)
from casefile.pipeline import (
    Intent,
    Requirement,
    Research,
    ResearchArea,
    RuleSet,
    Source,
)
from casefile.rules.registry import Operator
from casefile.rules.rule import DocumentFact, DocumentType, Rule, RuleSource

INTENT = Intent(
    country="SA",
    customer="individual",
    product="investment account",
    documents=[],
    summary="Onboard Saudi investors.",
)

IDENTITY_PAGE = SearchResult(
    url="https://rulebook.sama.gov.sa/en/identity",
    title="Customer identification | SAMA Rulebook",
    content="Banks must verify the national ID of every customer.",
)

ADDRESS_PAGE = SearchResult(
    url="https://rulebook.sama.gov.sa/en/address",
    title="National address | SAMA Rulebook",
    content="Banks must record the customer's national address.",
)

# An address page only a search of the whole web finds: the official sites don't have it.
WEB_ADDRESS_PAGE = SearchResult(
    url="https://www.sama.gov.sa/en/national-address",
    title="Obtaining the national address | SAMA",
    content="Every bank must record the customer's national address on opening.",
)

# The official sites make_search_plan() names.
OFFICIAL_SITES = ["sama.gov.sa"]

# The check the request in make_search_plan() asks for by name, and the area that covers it.
ASKED_CHECKS = [AskedCheck(check="verify each customer's identity", area="identity")]

# A quote from each found page, as the model copies it: word for word from the page's content.
PAGE_QUOTES = {
    IDENTITY_PAGE.url: "verify the national ID of every customer",
    ADDRESS_PAGE.url: "must record the customer's national address",
    WEB_ADDRESS_PAGE.url: "must record the customer's national address",
}

# A rule the identity page's saved copy states, which step 4 lists as a requirement.
IDENTITY_RULE = "Banks shall verify the identity of every customer before opening an account."

# The documents make_rule()'s checks read, each with the facts they read on it.
PASSPORT = DocumentType(
    name="passport",
    description="Your passport.",
    facts=[
        DocumentFact(name="full_name", kind="text"),
        DocumentFact(name="expiry_date", kind="date"),
    ],
)
UTILITY_BILL = DocumentType(
    name="utility_bill",
    description="A utility bill in your name.",
    facts=[
        DocumentFact(name="full_name", kind="text"),
        DocumentFact(name="issue_date", kind="date"),
    ],
)
PAYSLIP = DocumentType(
    name="payslip",
    description="Your latest payslip.",
    facts=[DocumentFact(name="monthly_salary", kind="number")],
)
BANK_STATEMENT = DocumentType(
    name="bank_statement",
    description="Your latest bank statement.",
    facts=[DocumentFact(name="salary_credit", kind="number")],
)
DOCUMENTS = [PASSPORT, UTILITY_BILL, PAYSLIP, BANK_STATEMENT]

# What each check reads on DOCUMENTS, besides what make_rule() gives every rule: so each fits.
RULE_FIELDS: dict[Operator, dict[str, object]] = {
    "required_document": {},
    "not_expired": {"fact": "expiry_date"},
    "max_age": {"document": "utility_bill", "fact": "issue_date", "max_age_days": 90},
    "matches_across": {
        "fact": "full_name",
        "compare_document": "utility_bill",
        "compare_fact": "full_name",
    },
    "within_tolerance": {
        "document": "payslip",
        "fact": "monthly_salary",
        "compare_document": "bank_statement",
        "compare_fact": "salary_credit",
        "tolerance_percent": 5.0,
    },
    "present": {"fact": "full_name"},
}


def make_search_plan(*, empty_areas: tuple[str, ...] = ()) -> SearchPlan:
    """A plan with an identity area and an address area, each with one search.

    Each of empty_areas is added after them with no search, as an incomplete plan has.
    """
    areas = [make_planned_area("identity", queries=["SAMA KYC customer identification"])]
    areas.append(make_planned_area("address", queries=["SAMA KYC national address"]))

    for area in empty_areas:
        areas.append(make_planned_area(area, queries=[]))

    return SearchPlan(
        intent=INTENT,
        asked_checks=ASKED_CHECKS,
        official_sites=OFFICIAL_SITES,
        areas=areas,
    )


def make_planned_area(area: str, *, queries: list[str]) -> PlannedArea:
    """One planned area, with a reason and the given searches."""
    return PlannedArea(area=area, reason=f"Saudi rules require {area} checks.", queries=queries)


def make_found_pages() -> list[SearchResult]:
    """The pages the searches find for make_search_plan(): one per area."""
    return [IDENTITY_PAGE, ADDRESS_PAGE]


def make_picks() -> SourcePicks:
    """The model's picks for make_search_plan(): the found page for each area."""
    identity = make_pick("identity", url=IDENTITY_PAGE.url)
    address = make_pick("address", url=ADDRESS_PAGE.url)
    return SourcePicks(picks=[identity, address])


def make_pick(area: str, *, url: str, quote: str | None = None) -> SourcePick:
    """One pick, with a reason. Its quote is the page's own words, unless the test gives one."""
    page_quote = PAGE_QUOTES.get(url, "words from a page the searches never found")
    pick_quote = page_quote if quote is None else quote
    return SourcePick(
        area=area,
        url=url,
        reason=f"SAMA's official rules on {area}.",
        quote=pick_quote,
    )


def make_source(area: str, page: SearchResult) -> Source:
    """The source research returns for make_pick(area, url=page.url)."""
    return Source(
        url=page.url,
        title=page.title,
        reason=f"SAMA's official rules on {area}.",
        quote=PAGE_QUOTES[page.url],
    )


def make_research() -> Research:
    """What research returns for make_search_plan(): the identity area, with its page."""
    page = Source(
        url=IDENTITY_PAGE.url,
        title=IDENTITY_PAGE.title,
        reason="SAMA's rules.",
        quote=PAGE_QUOTES[IDENTITY_PAGE.url],
    )
    area = ResearchArea(
        area="identity", reason="Saudi rules require identity checks.", sources=[page]
    )
    return Research(intent=INTENT, areas=[area])


def make_research_with_an_empty_area() -> Research:
    """make_research(), and an address area research found no page for."""
    research = make_research()
    address = ResearchArea(
        area="address", reason="Saudi rules require a national address.", sources=[]
    )
    return Research(intent=research.intent, areas=[*research.areas, address])


def make_page_text(word_count: int = 200) -> str:
    """A page's text with this many words: by default, enough to pass step 3's guardrails."""
    return " ".join(["regulation"] * word_count)


def make_rule_page_text() -> str:
    """A saved page's text that states IDENTITY_RULE, long enough for step 3's guardrails."""
    return f"{IDENTITY_RULE} {make_page_text()}"


def make_found_requirement(
    area: str = "identity", *, quote: str = IDENTITY_RULE
) -> FoundRequirement:
    """One requirement as the model lists it: by default, the identity rule, quoted exactly."""
    return FoundRequirement(
        area=area,
        description="Verify the customer's identity before opening an account.",
        quote=quote,
    )


def make_found_requirements(*found: FoundRequirement) -> FoundRequirements:
    """The model's answer for one page: the requirements given, or one identity requirement."""
    requirements = list(found) or [make_found_requirement()]
    return FoundRequirements(requirements=requirements)


def make_requirement(url: str = IDENTITY_PAGE.url) -> Requirement:
    """The requirement step 4 keeps for make_found_requirement(), quoted from the page at url."""
    return Requirement(
        description="Verify the customer's identity before opening an account.",
        quote=IDENTITY_RULE,
        url=url,
    )


def make_flag(
    kind: FlagKind,
    requirements: list[str],
    *,
    area: str | None = None,
    fixed_description: str | None = None,
) -> Flag:
    """One problem as step 5's model names it, with a short note and the detail behind it."""
    return Flag(
        kind=kind,
        requirements=requirements,
        area=area,
        note=f"A {kind} problem.",
        detail=f"Why this is a {kind} problem.",
        fixed_description=fixed_description,
    )


def make_flags(*flags: Flag) -> Flags:
    """What step 5's model answers: the flags given, or none, for requirements that are fine."""
    return Flags(flags=list(flags))


def make_rule(operator: Operator = "required_document") -> Rule:
    """A rule that fits its check on DOCUMENTS, quoting the requirement make_requirement() gives."""
    requirement = make_requirement()
    source = RuleSource(
        area="identity",
        requirement=requirement.description,
        quote=requirement.quote,
        url=requirement.url,
    )
    rule = Rule(
        rule_id=f"{operator}_check",
        description=f"A {operator} check.",
        operator=operator,
        document="passport",
        fact=None,
        compare_document=None,
        compare_fact=None,
        max_age_days=None,
        tolerance_percent=None,
        severity="fix",
        source=source,
    )
    return rule.model_copy(update=RULE_FIELDS[operator])


def make_drafted_rule(
    operator: Operator = "required_document", *, requirement: str = "R1"
) -> DraftedRule:
    """make_rule(operator) as step 6's model drafts it: naming its requirement by number."""
    fields = make_rule(operator).model_dump(exclude={"source"})
    return DraftedRule(**fields, requirement=requirement)


def make_draft(*rules: DraftedRule, skipped: tuple[SkippedRequirement, ...] = ()) -> Draft:
    """Step 6's model answer: DOCUMENTS, the rules given, and the requirements it skipped."""
    return Draft(documents=DOCUMENTS, rules=list(rules), skipped=list(skipped))


def make_rule_set() -> RuleSet:
    """What step 6 drafts for make_requirement(): a passport rule, and nothing left unchecked."""
    return RuleSet(documents=[PASSPORT], rules=[make_rule()], unchecked=[])
