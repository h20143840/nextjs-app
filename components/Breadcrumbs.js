import Link from "next/link";

// Breadcrumb trail, e.g. Tasks / Et expedita aut eos
// items: [{ label: "Tasks", href: "/tasks" }, { label: task.name }]
// The last item is the current page, so it is plain text (no link).
export default function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm text-muted">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;

          return (
            <li
              key={`${index}-${item.label}`}
              className="flex min-w-0 items-center gap-1.5"
            >
              {index > 0 ? <span aria-hidden="true">/</span> : null}
              {isLast ? (
                <span
                  aria-current="page"
                  className="truncate font-medium text-heading"
                >
                  {item.label}
                </span>
              ) : (
                <Link href={item.href} className="link">
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
