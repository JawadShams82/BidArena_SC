import Link from "next/link";
import type { ComponentProps } from "react";
import { ready, shape, sizes, variants } from "./button-styles";

type ButtonLinkProps = ComponentProps<typeof Link> & {
  variant?: keyof typeof variants;
};

/** A link that looks like a button, for going to another page. */
export function ButtonLink({
  variant = "secondary",
  className = "",
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      {...props}
      className={`inline-flex items-center justify-center ${shape} ${sizes.default} ${variants[variant]} ${ready} ${className}`}
    />
  );
}
