"""A stand-in for the page reader: returns canned text by link and records each read. Free."""

from dataclasses import dataclass, field


@dataclass
class FakePageReader:
    """Answers each link with its text in texts. A link with none couldn't be opened.

    error, when set, is raised instead: a SearchError for a reader that is down, anything else
    standing in for a bug.
    """

    texts: dict[str, str] = field(default_factory=dict[str, str])
    error: Exception | None = None
    reads: list[list[str]] = field(default_factory=list[list[str]])

    async def read(self, urls: list[str]) -> dict[str, str]:
        """Record the links asked for and return the canned texts, or raise the canned error."""
        self.reads.append(list(urls))

        if self.error is not None:
            raise self.error

        found: dict[str, str] = {}
        for url in urls:
            is_readable = url in self.texts
            if is_readable:
                found[url] = self.texts[url]

        return found
