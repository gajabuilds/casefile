"""Every setting the engine reads, in one place, loaded from environment variables."""

from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Engine settings. Each one comes from the environment variable of the same name."""

    # An empty variable, such as "TAVILY_API_KEY=" copied from .env.example, counts as not set,
    # so the setting keeps its default instead of becoming an empty string.
    model_config = SettingsConfigDict(frozen=True, env_ignore_empty=True)

    database_url: str = "postgresql+asyncpg://casefile:casefile@localhost:5433/casefile"

    # The model for small, quick checks, as a LiteLLM name: "provider/model". It looks at customers'
    # files too, so it must read PDFs and photos. DeepSeek reads no PDF.
    model_small: str = "anthropic/claude-haiku-5-5"

    # The model for the main reading and writing steps, such as planning the research.
    model_mid: str = "anthropic/claude-sonnet-5-5"

    # The model for rare calls where careful reasoning matters more than cost: the evals' judge.
    model_large: str = "anthropic/claude-opus-5-5"

    # How many times step 2 asks the model again when an answer has a gap: an area with no search
    # in its plan, or an area with no page among its picks. Each retry is a model call, so AI
    # Design allows one: enough to fill a gap, and the cost stays bounded.
    research_retries: int = 1

    # How many times the model client asks again when a model sends back an empty answer.
    # DeepSeek's JSON mode sometimes does, and its docs say to ask again. Each retry is a model
    # call, so one keeps the cost bounded; a second empty answer is an AIError.
    model_retries: int = 1

    # How long step 1 may take to check a request, while the admin waits for the answer. The check
    # is one small model call, usually 1 to 3 seconds; past this the engine answers 502, saves
    # nothing, and the admin tries again instead of waiting on a model that hangs.
    receive_timeout_seconds: float = 15

    # The key for Tavily, the web search step 2 uses. Unset means the search can't run.
    tavily_api_key: SecretStr | None = None

    # Tavily's MCP server. Step 2 is its MCP client and calls its search tool there.
    tavily_mcp_url: str = "https://mcp.tavily.com/mcp/"

    # Searches per KYC area, and pages kept per search. Each search costs a Tavily credit (1,000 are
    # free a month) and every page is text the model reads, so both keep the cost bounded.
    searches_per_area: int = 2
    results_per_search: int = 5

    # The fewest words a picked page's quote may have. A shorter one proves nothing: a word such as
    # "identity" is on almost every KYC page.
    quote_min_words: int = 4
    # Step 3's guardrails on a page's text before its copy is saved. Readable page: fewer words is
    # an error, cookie or empty page, not a regulation; a real one has thousands. Size cap: the
    # steps after read a page in full, so a page must fit one model call. The longest official
    # page met so far, SAMA's Account Opening Rules, has 48,000 words; the cap is about twice that.
    page_min_words: int = 100
    page_max_words: int = 100_000
    # The most requirements step 4 keeps from one page for one area. A page of rules can list
    # dozens of small duties; the admin reads every requirement, and each becomes a check to
    # draft, so the model keeps the ones that matter most for this customer and product.
    requirements_per_area: int = 8
    # How many times step 4 asks the model again when a quote stops at a colon, before the list it
    # opens: "persons who are" proves nothing until the list says who. Each retry is a model call
    # on the whole page, so one keeps the cost bounded. A quote still cut is kept; step 5 notes it.
    extract_retries: int = 1
    # How many times step 6 asks the model again when a drafted rule doesn't fit its check, such as
    # max_age on a fact that isn't a date. The model is told each rule's problem. Each retry drafts
    # every rule again, so one keeps the cost bounded. A rule still wrong is left out, and its
    # requirement is listed as having no check.
    draft_retries: int = 1
    # File safety's limits on a customer's upload. The size fits a phone's photo or a scan of a few
    # pages. A photo's is lower: Claude takes one of at most 10 MB as sent, and sending makes it a
    # third bigger. The steps after read every page with a model, so the page limit keeps the cost
    # bounded; a long bank statement is about this many pages.
    upload_max_megabytes: int = 10
    photo_max_megabytes: int = 7
    upload_max_pages: int = 20

    # How long Confirm document may take to look at a file, while the customer watches its row. It
    # is one small model call; past this the check has failed, and they upload the file again.
    confirm_timeout_seconds: float = 60

    # How long Extract facts may take to read one document, once the customer submitted. It copies
    # more than Confirm document's yes or no: past this the check has failed, and they submit again.
    facts_timeout_seconds: float = 120
    # How many times Extract facts asks again for facts whose quote isn't on their page. The model
    # is told why. Each retry is a model call, so one keeps the cost bounded. A fact still not
    # proven counts as not found.
    facts_retries: int = 1
    # The most words a scanned page's text can have. A scan is a picture with no text, but a
    # scanner app often stamps its name on it. A real page has far more.
    scan_max_words: int = 10

    # Where the engine keeps files: the saved copy of each page, and what customers upload. A
    # relative path is inside the folder the engine runs in.
    file_store_path: Path = Path("files")

    # Where traces are sent, such as http://localhost:4318. Unset means tracing is off.
    otel_exporter_otlp_endpoint: str | None = None


settings = Settings()
