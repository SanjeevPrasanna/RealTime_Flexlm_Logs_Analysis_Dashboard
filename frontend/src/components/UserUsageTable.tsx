import { TrendingUp, TrendingDown, Users } from "lucide-react";
import { useDayState } from "../pages/HomePage";
import {
  SectionCard,
  EmptyState,
  type Accent,
} from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

type User = { user: string; cnt: number | string };

const UserList = ({
  title,
  users,
  icon: Icon,
  accent,
}: {
  title: string;
  users: User[];
  icon: React.ComponentType<{ className?: string }>;
  accent: Accent;
}) => {
  const max = Math.max(1, ...users.map((u) => Number(u.cnt)));
  const accentHex =
    accent === "good" ? "#30d158" : accent === "warn" ? "#ff9f0a" : "#0a84ff";

  return (
    <SectionCard
      title={title}
      description="Checkouts · last 30 days"
      right={
        <div
          className={cn(
            "grid h-8 w-8 place-items-center rounded-xl",
            accent === "good" ? "bg-[#30d158]/12" : "bg-[#ff9f0a]/12",
          )}
        >
          <Icon
            className={cn(
              "h-4 w-4",
              accent === "good" ? "text-[#30d158]" : "text-[#ff9f0a]",
            )}
          />
        </div>
      }
      bodyClassName="p-0"
    >
      {users.length === 0 ? (
        <EmptyState icon={Users} title="No user activity" accent="neutral" />
      ) : (
        <ul className="max-h-[380px] divide-y divide-[var(--color-hairline)] overflow-y-auto">
          {users.map((u, i) => {
            const pct = (Number(u.cnt) / max) * 100;
            return (
              <li
                key={u.user}
                className="group relative flex items-center gap-3 px-5 py-3 transition-colors hover:bg-[var(--fill-1)] sm:px-6"
              >
                <span
                  className={cn(
                    "tnum grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold",
                    i < 3
                      ? "bg-[var(--fill-3)] text-[var(--color-ink)]"
                      : "text-[var(--color-ink-faint)]",
                  )}
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[var(--color-ink)]">
                    {u.user}
                  </p>
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[var(--fill-2)]">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${pct}%`,
                        background: accentHex,
                      }}
                    />
                  </div>
                </div>
                <span className="tnum shrink-0 text-sm font-semibold text-[var(--color-ink)]">
                  {Number(u.cnt).toLocaleString()}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
};

const UserUsageTables = () => {
  const { topUsers, bottomUsers } = useDayState() as {
    topUsers: User[];
    bottomUsers: User[];
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
      <UserList
        title="Most Active Users"
        users={topUsers}
        icon={TrendingUp}
        accent="good"
      />
      <UserList
        title="Least Active Users"
        users={bottomUsers}
        icon={TrendingDown}
        accent="warn"
      />
    </div>
  );
};

export default UserUsageTables;
