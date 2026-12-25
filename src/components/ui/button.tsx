import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "./cn";

const VARIANTS = {
  primary: "bg-accent text-on-accent hover:bg-accent-hover",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-sunken",
  ghost: "text-ink hover:bg-sunken",
  danger: "bg-danger text-on-danger hover:opacity-90",
};
const SIZES = { sm: "min-h-9 px-3 text-sm", md: "min-h-11 px-4 text-sm", icon: "size-10 shrink-0" };

type Style = { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES };

const buttonClass = ({ variant = "primary", size = "md" }: Style, className?: string) =>
  cn(
    "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-[color,background-color,border-color,opacity,scale] duration-150 ease-out active:not-disabled:scale-[0.97] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-60",
    VARIANTS[variant], SIZES[size], className,
  );

/** Use `pending` while saving: it disables the button and announces the busy state. */
export function Button({
  variant, size, className, pending, disabled, type = "button", ...props
}: ComponentProps<"button"> & Style & { pending?: boolean }) {
  return (
    <button
      type={type} disabled={disabled || pending} aria-busy={pending || undefined}
      className={buttonClass({ variant, size }, className)} {...props}
    />
  );
}

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & Style) {
  return <Link className={buttonClass({ variant, size }, className)} {...props} />;
}
