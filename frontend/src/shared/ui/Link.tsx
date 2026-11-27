import type { ReactNode } from "react";
import { navigate, type Route } from "../../app/router";

interface LinkProps {
  to: Route;
  className?: string;
  children: ReactNode;
}

/** An <a> that navigates without reloading the page. */
export default function Link({ to, className, children }: LinkProps) {
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}
