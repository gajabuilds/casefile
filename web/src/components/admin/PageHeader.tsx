type PageHeaderProps = {
  title: string;
  description: string;
};

/** The page's title, once per page, with a line on what the page is for. */
export function PageHeader({ title, description }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-2">
      <h1 className="text-display">{title}</h1>
      <p className="max-w-prose text-pretty text-muted">{description}</p>
    </header>
  );
}
