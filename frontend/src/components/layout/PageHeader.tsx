'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

interface Breadcrumb {
  label: string;
  href?: string;
}

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  breadcrumb?: Breadcrumb[];
  action?: React.ReactNode;
}

/**
 * The heading every dashboard route opens with. One `<h1>` per page lives here,
 * so the document outline is consistent across routes.
 */
export function PageHeader({ title, subtitle, breadcrumb, action }: PageHeaderProps) {
  return (
    <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        {breadcrumb && breadcrumb.length > 2 && (
          <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1 text-xs text-muted-foreground">
            {breadcrumb.map((crumb, i) => {
              const isLast = i === breadcrumb.length - 1;
              return (
                <React.Fragment key={`${crumb.label}-${i}`}>
                  {i > 0 && <ChevronRight className="h-3 w-3" aria-hidden="true" />}
                  {crumb.href && !isLast ? (
                    // next/link, not a bare <a> — a breadcrumb click was doing a
                    // full document load and throwing away the client cache.
                    <Link
                      href={crumb.href}
                      className="rounded-[var(--app-radius-xs)] transition-colors duration-[var(--app-duration-fast)] hover:text-foreground"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      aria-current={isLast ? 'page' : undefined}
                      className={isLast ? 'font-medium text-foreground' : undefined}
                    >
                      {crumb.label}
                    </span>
                  )}
                </React.Fragment>
              );
            })}
          </nav>
        )}
        <div className="flex items-center gap-2.5">
          <h1 className="font-display text-[1.85rem] font-semibold leading-tight tracking-[-.035em] break-words text-foreground md:text-[2.35rem]">
            {title}
          </h1>
        </div>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action && <div className="flex-shrink-0 flex items-center gap-2">{action}</div>}
    </div>
  );
}
