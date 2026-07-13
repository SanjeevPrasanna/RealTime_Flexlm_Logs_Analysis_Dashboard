import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Home,
  Package,
  Activity,
  XCircle,
  Clock,
  Menu,
  X,
  Gauge,
  Sun,
  Moon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme";

const navItems = [
  { path: "/", label: "Overview", icon: Home },
  { path: "/subscriptions", label: "Features", icon: Package },
  { path: "/live", label: "Live", icon: Activity },
  { path: "/wait", label: "Queue", icon: Clock },
  { path: "/denial", label: "Denials", icon: XCircle },
];

const iconBtn =
  "grid h-9 w-9 place-items-center rounded-lg text-[var(--color-ink-dim)] transition-colors hover:bg-[var(--fill-2)] hover:text-[var(--color-ink)]";

const Navbar = () => {
  const location = useLocation();
  const { theme, toggle } = useTheme();
  const [open, setOpen] = useState(false);
  const isActive = (path: string) => location.pathname === path;

  return (
    <nav className="glass sticky top-0 z-50 w-full border-b border-[var(--color-hairline)]">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link to="/" className="group flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-[10px] bg-gradient-to-br from-[#0a84ff] to-[#0060df] shadow-lg shadow-[#0a84ff]/20 transition-transform duration-300 group-hover:scale-105">
            <Gauge className="h-4 w-4 text-white" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-[15px] font-semibold tracking-tight text-[var(--color-ink)]">
              FlexLM
            </span>
            <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--color-ink-faint)]">
              License Intelligence
            </span>
          </div>
        </Link>

        {/* Desktop nav */}
        <ul className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            return (
              <li key={item.path}>
                <Link
                  to={item.path}
                  className={cn(
                    "relative flex items-center gap-2 rounded-lg px-3.5 py-2 text-[13px] font-medium transition-colors duration-200",
                    active
                      ? "text-[var(--color-ink)]"
                      : "text-[var(--color-ink-dim)] hover:text-[var(--color-ink)]",
                  )}
                >
                  {active && (
                    <span className="absolute inset-0 rounded-lg bg-[var(--fill-2)]" />
                  )}
                  <Icon className="relative h-4 w-4" />
                  <span className="relative">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Right cluster: theme toggle + mobile menu */}
        <div className="flex items-center gap-1">
          <button
            onClick={toggle}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className={iconBtn}
          >
            <span className="relative block h-[18px] w-[18px]">
              <Sun
                className={cn(
                  "absolute inset-0 h-[18px] w-[18px] transition-all duration-300",
                  theme === "dark"
                    ? "rotate-0 scale-100 opacity-100"
                    : "-rotate-90 scale-0 opacity-0",
                )}
              />
              <Moon
                className={cn(
                  "absolute inset-0 h-[18px] w-[18px] transition-all duration-300",
                  theme === "dark"
                    ? "rotate-90 scale-0 opacity-0"
                    : "rotate-0 scale-100 opacity-100",
                )}
              />
            </span>
          </button>

          <button
            onClick={() => setOpen((o) => !o)}
            aria-label="Toggle menu"
            className={cn(iconBtn, "md:hidden")}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="border-t border-[var(--color-hairline)] px-3 py-2 md:hidden animate-fade">
          <ul className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path);
              return (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-[var(--fill-2)] text-[var(--color-ink)]"
                        : "text-[var(--color-ink-dim)] hover:bg-[var(--fill-1)] hover:text-[var(--color-ink)]",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
