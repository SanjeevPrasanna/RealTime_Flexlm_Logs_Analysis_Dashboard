import * as React from "react";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Inbox } from "lucide-react";

/* ------------------------------------------------------------------ */
/* Accent tokens — single source of truth for color per semantic role  */
/* ------------------------------------------------------------------ */
export type Accent =
  | "accent"
  | "good"
  | "warn"
  | "bad"
  | "violet"
  | "neutral";

export const accentText: Record<Accent, string> = {
  accent: "text-[#0a84ff]",
  good: "text-[#30d158]",
  warn: "text-[#ff9f0a]",
  bad: "text-[#ff453a]",
  violet: "text-[#bf5af2]",
  neutral: "text-[var(--color-ink-dim)]",
};

export const accentSoftBg: Record<Accent, string> = {
  accent: "bg-[#0a84ff]/12",
  good: "bg-[#30d158]/12",
  warn: "bg-[#ff9f0a]/12",
  bad: "bg-[#ff453a]/12",
  violet: "bg-[#bf5af2]/12",
  neutral: "bg-[var(--fill-2)]",
};

export const accentHex: Record<Accent, string> = {
  accent: "#0a84ff",
  good: "#30d158",
  warn: "#ff9f0a",
  bad: "#ff453a",
  violet: "#bf5af2",
  neutral: "#a1a1aa",
};

/* Deterministic vendor color — stable across pages */
const VENDOR_ACCENTS: Accent[] = ["accent", "good", "violet", "warn", "bad"];
export function vendorAccent(name: string): Accent {
  let h = 0;
  for (let i = 0; i < (name || "").length; i++)
    h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return VENDOR_ACCENTS[h % VENDOR_ACCENTS.length];
}

/* ------------------------------------------------------------------ */
/* Page scaffold                                                       */
/* ------------------------------------------------------------------ */
export function PageShell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="min-h-[calc(100vh-3.5rem)] w-full bg-[var(--color-app)]">
      <div
        className={cn(
          "mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-10",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  live,
  right,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  live?: boolean;
  right?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between animate-rise">
      <div className="min-w-0">
        {eyebrow && (
          <div className="mb-2 flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--color-ink-faint)]">
              {eyebrow}
            </span>
            {live && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#30d158]/12 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#30d158]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#30d158] animate-breathe" />
                Live
              </span>
            )}
          </div>
        )}
        <h1 className="truncate text-2xl font-bold tracking-tight text-[var(--color-ink)] sm:text-[32px] sm:leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 text-sm text-[var(--color-ink-dim)] sm:text-[15px]">
            {subtitle}
          </p>
        )}
      </div>
      {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Trend pill                                                          */
/* ------------------------------------------------------------------ */
export function TrendPill({ trend }: { trend?: string }) {
  if (!trend || trend === "N/A")
    return (
      <span className="rounded-full bg-[var(--fill-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-ink-faint)]">
        —
      </span>
    );
  const up = trend.trim().startsWith("+");
  const flat = /^\+?0(\.0+)?%$/.test(trend.trim());
  const cls = flat
    ? "bg-[var(--fill-2)] text-[var(--color-ink-dim)]"
    : up
      ? "bg-[#30d158]/12 text-[#30d158]"
      : "bg-[#ff453a]/12 text-[#ff453a]";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tnum",
        cls,
      )}
    >
      {!flat && (up ? <TrendingUp size={11} /> : <TrendingDown size={11} />)}
      {trend}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Stat card                                                           */
/* ------------------------------------------------------------------ */
export function StatCard({
  label,
  value,
  sub,
  trend,
  accent = "accent",
  icon: Icon,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  trend?: string;
  accent?: Accent;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="card-elevated card-interactive group p-5">
      <div className="flex items-start justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-[var(--color-ink-dim)]">
          {label}
        </span>
        {Icon && (
          <div
            className={cn(
              "grid h-8 w-8 place-items-center rounded-xl transition-transform duration-300 group-hover:scale-110",
              accentSoftBg[accent],
            )}
          >
            <Icon className={cn("h-4 w-4", accentText[accent])} />
          </div>
        )}
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <span className="tnum text-[34px] font-bold leading-none text-[var(--color-ink)]">
          {value}
        </span>
        {trend !== undefined && <TrendPill trend={trend} />}
      </div>
      {sub && <p className="mt-2 text-xs text-[var(--color-ink-faint)]">{sub}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Section card (titled surface)                                       */
/* ------------------------------------------------------------------ */
export function SectionCard({
  title,
  description,
  right,
  className,
  bodyClassName,
  children,
}: {
  title?: string;
  description?: string;
  right?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("card-elevated overflow-hidden", className)}>
      {(title || right) && (
        <div className="flex items-center justify-between gap-3 border-b border-[var(--color-hairline)] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            {title && (
              <h2 className="truncate text-[15px] font-semibold tracking-tight text-[var(--color-ink)]">
                {title}
              </h2>
            )}
            {description && (
              <p className="mt-0.5 truncate text-xs text-[var(--color-ink-faint)]">
                {description}
              </p>
            )}
          </div>
          {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
        </div>
      )}
      <div className={cn("p-5 sm:p-6", bodyClassName)}>{children}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Segmented control (Apple-style toggle)                              */
/* ------------------------------------------------------------------ */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = "md",
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
  size?: "sm" | "md";
}) {
  return (
    <div
      role="tablist"
      className="inline-flex items-center gap-0.5 rounded-xl border border-[var(--color-hairline)] bg-[var(--seg-track)] p-0.5"
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "rounded-[10px] font-medium transition-all duration-200",
              size === "sm"
                ? "px-2.5 py-1 text-[12px]"
                : "px-3.5 py-1.5 text-[13px]",
              active
                ? "bg-[var(--seg-active)] text-[var(--color-ink)] shadow-sm"
                : "text-[var(--color-ink-dim)] hover:text-[var(--color-ink)]",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Loading + empty states                                              */
/* ------------------------------------------------------------------ */
export function Spinner({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "h-5 w-5 animate-spin rounded-full border-2 border-[var(--fill-3)] border-t-[#0a84ff]",
        className,
      )}
    />
  );
}

export function LoadingScreen({ label = "Loading" }: { label?: string }) {
  return (
    <PageShell>
      <div className="mb-8 h-9 w-64 skeleton" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 skeleton rounded-2xl" />
        ))}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="h-80 skeleton rounded-2xl lg:col-span-2" />
        <div className="h-80 skeleton rounded-2xl" />
      </div>
      <div className="mt-6 flex items-center gap-2 text-sm text-[var(--color-ink-faint)]">
        <Spinner className="h-4 w-4" />
        {label}…
      </div>
    </PageShell>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  hint,
  accent = "neutral",
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  hint?: string;
  accent?: Accent;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center animate-fade">
      <div
        className={cn(
          "mb-4 grid h-14 w-14 place-items-center rounded-2xl",
          accentSoftBg[accent],
        )}
      >
        <Icon className={cn("h-6 w-6", accentText[accent])} />
      </div>
      <p className="text-[15px] font-semibold text-[var(--color-ink)]">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-sm text-[var(--color-ink-faint)]">{hint}</p>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center animate-fade">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-[#ff453a]/12">
        <span className="text-2xl">⚠︎</span>
      </div>
      <p className="text-[15px] font-semibold text-[var(--color-ink)]">
        Something went wrong
      </p>
      {message && <p className="mt-1 max-w-sm text-sm text-[var(--color-ink-faint)]">{message}</p>}
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-5 rounded-xl bg-[#0a84ff] px-4 py-2 text-[13px] font-semibold text-white transition-transform hover:scale-[1.03] active:scale-95"
        >
          Retry
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Vendor badge — consistent chip everywhere                           */
/* ------------------------------------------------------------------ */
export function VendorBadge({ name }: { name: string }) {
  const a = vendorAccent(name);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize",
        accentSoftBg[a],
        accentText[a],
      )}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ background: accentHex[a] }}
      />
      {name}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Inline sparkline                                                    */
/* ------------------------------------------------------------------ */
export function Sparkline({
  data,
  accent = "accent",
  width = 120,
  height = 32,
}: {
  data: number[];
  accent?: Accent;
  width?: number;
  height?: number;
}) {
  if (!data || data.length < 2) return null;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const span = max - min || 1;
  const step = width / (data.length - 1);
  const pts = data.map(
    (v, i) => `${i * step},${height - ((v - min) / span) * (height - 4) - 2}`,
  );
  const hex = accentHex[accent];
  const id = React.useId();
  return (
    <svg width={width} height={height} className="overflow-visible">
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={hex} stopOpacity="0.35" />
          <stop offset="100%" stopColor={hex} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        points={`0,${height} ${pts.join(" ")} ${width},${height}`}
        fill={`url(#spark-${id})`}
      />
      <polyline
        points={pts.join(" ")}
        fill="none"
        stroke={hex}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
