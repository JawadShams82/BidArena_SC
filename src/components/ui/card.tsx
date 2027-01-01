import { useId, type ReactNode } from "react";

type CardProps = {
  title?: string;
  className?: string;
  children: ReactNode;
};

export function Card({ title, className = "", children }: CardProps) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={title ? titleId : undefined}
      className={`rounded-card border border-border bg-surface p-4 md:p-6 ${className}`}
    >
      {title && (
        <h2 id={titleId} className="type-h2 mb-4">
          {title}
        </h2>
      )}
      {children}
    </section>
  );
}
