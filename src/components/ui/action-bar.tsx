import React from "react";
import Link from "next/link";
import { Loader2, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { ActionBarContainer } from "@/components/ui/action-bar-container";

/**
 * The page action bar — the one place a page puts its actions.
 *
 * Fixed at the bottom right, flat against the right edge with rounded left
 * corners, always fully shown. Every button has an icon and a short label
 * (up to two lines) under it. Order is fixed by tone: destructive actions
 * first (far left, red), the primary action last (at the edge), everything
 * else in between in the order given.
 *
 * `panel` is an optional card shown above the bar (confirmations, pickers).
 * Use one ActionBar per page; put every action in it as an ActionBarButton.
 */
export function ActionBar(props: { children: React.ReactNode; panel?: React.ReactNode; label?: string }) {
  return <ActionBarContainer {...props} />;
}

type Tone = "default" | "primary" | "danger";

type CommonProps = {
  icon: LucideIcon;
  /** Short label shown under the icon (one or two words). */
  label: string;
  /** Longer description for the tooltip / screen readers; defaults to label. */
  title?: string;
  tone?: Tone;
  /** Toggle state, e.g. the button whose panel is open. */
  active?: boolean;
  /** Shows a spinner in place of the icon. */
  busy?: boolean;
  /** Small count bubble on the icon. */
  badge?: number;
  className?: string;
};

type ButtonProps = CommonProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "title" | "children"> & { href?: undefined };
type LinkProps = CommonProps & { href: string; prefetch?: boolean };

const toneClass: Record<Tone, string> = {
  default: "text-white hover:bg-white/15",
  primary: "order-last bg-white text-blue-700 hover:bg-blue-50",
  danger: "order-first bg-red-500 text-white hover:bg-red-600",
};

const activeClass: Record<Tone, string> = {
  default: "bg-white/25 ring-1 ring-inset ring-white/70",
  primary: "ring-2 ring-inset ring-blue-300",
  danger: "bg-red-700 hover:bg-red-700",
};

// Labels always show under the icon: fixed width, up to two lines, so every
// button is the same size whatever the language.
const labelClass =
  "mt-1 line-clamp-2 min-h-[22px] w-[3.25rem] break-words text-center text-[10px] font-medium leading-[11px]";

export function ActionBarButton(props: ButtonProps | LinkProps) {
  const { icon: Icon, label, title, tone = "default", active, busy, badge, className } = props;
  const cls = cn(
    "relative flex shrink-0 flex-col items-center justify-center rounded-xl px-1 py-2 transition-colors",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
    "disabled:pointer-events-none disabled:opacity-40",
    toneClass[tone],
    active && activeClass[tone],
    className,
  );
  const content = (
    <>
      <span className="relative">
        {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Icon className="h-5 w-5" aria-hidden />}
        {!!badge && (
          <span className="absolute -end-2 -top-1.5 min-w-4 rounded-full bg-white px-1 text-center text-[10px] font-semibold leading-4 text-blue-700 ring-1 ring-blue-600">
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </span>
      <span className={labelClass}>{label}</span>
    </>
  );
  const name = title ?? label;

  if (props.href !== undefined) {
    return (
      <Link href={props.href} prefetch={props.prefetch} className={cls} title={name} aria-label={name}>
        {content}
      </Link>
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { icon, label: _l, title: _t, tone: _tone, active: _a, busy: _b, badge: _badge, className: _c, type, ...rest } = props;
  return (
    <button
      {...rest}
      type={type ?? "button"}
      className={cls}
     
      title={name}
      aria-label={name}
      aria-pressed={active === undefined ? undefined : active}
    >
      {content}
    </button>
  );
}
