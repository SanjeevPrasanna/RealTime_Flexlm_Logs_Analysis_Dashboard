import { useState, useEffect } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Package, Users, Activity, Clock } from "lucide-react";
import { getJSON } from "@/lib/api";
import {
  PageShell,
  PageHeader,
  StatCard,
  SectionCard,
  LoadingScreen,
  ErrorState,
  EmptyState,
  VendorBadge,
} from "@/components/ui/primitives";

const SubscriptionsPage = () => {
  const [features, setFeatures] = useState<any[]>([]);
  const [hourly, setHourly] = useState<any[]>([]);
  const [activity, setActivity] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      const data = await getJSON("/services/getSubsPageData");
      setFeatures(data.features || []);
      setHourly(data.hourlyData || []);
      setActivity(data.userActivity || []);
      setError(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const t = setInterval(fetchData, 30000);
    return () => clearInterval(t);
  }, []);

  const totalInUse = features.reduce((s, f) => s + Number(f.inUse || 0), 0);
  const activeUsers = new Set(activity.map((a) => a.user)).size;
  const peak = Math.max(0, ...hourly.map((h) => Number(h.count) || 0));

  if (loading) return <LoadingScreen label="Loading features" />;
  if (error && !features.length)
    return (
      <PageShell>
        <PageHeader eyebrow="Inventory" title="Features" />
        <SectionCard>
          <ErrorState message={error} onRetry={fetchData} />
        </SectionCard>
      </PageShell>
    );

  return (
    <PageShell>
      <PageHeader
        eyebrow="Inventory"
        title="Features"
        subtitle="Feature subscriptions and active sessions"
      />

      <div className="stagger mb-4 grid grid-cols-2 gap-3 sm:mb-6 sm:gap-4 lg:grid-cols-4">
        <StatCard label="In Use" value={totalInUse} icon={Activity} accent="accent" />
        <StatCard
          label="Features"
          value={features.length}
          icon={Package}
          accent="good"
        />
        <StatCard
          label="Active Users"
          value={activeUsers}
          icon={Users}
          accent="violet"
        />
        <StatCard label="Peak / Hour" value={peak} icon={Clock} accent="warn" />
      </div>

      <SectionCard
        title="Usage Over 24h"
        description="Concurrent features in use"
        className="mb-4 sm:mb-6"
      >
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={hourly} margin={{ left: 4, right: 8, top: 10 }}>
              <defs>
                <linearGradient id="subArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0a84ff" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#0a84ff" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="rgba(142,142,147,0.16)" />
              <XAxis
                dataKey="hour"
                tickLine={false}
                axisLine={false}
                tickMargin={10}
                minTickGap={24}
                tick={{ fill: "#8e8e93", fontSize: 11 }}
              />
              <Tooltip
                cursor={{ stroke: "rgba(142,142,147,0.30)" }}
                contentStyle={{
                  background: "var(--color-surface-2)",
                  border: "1px solid var(--color-hairline-strong)",
                  borderRadius: 12,
                  color: "var(--color-ink)",
                }}
              />
              <Area
                type="monotone"
                dataKey="count"
                stroke="#0a84ff"
                strokeWidth={2.5}
                fill="url(#subArea)"
                animationDuration={700}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
        <SectionCard
          title="Feature Subscriptions"
          description={`${features.length} in use`}
          bodyClassName={features.length ? "p-0" : undefined}
        >
          {features.length === 0 ? (
            <EmptyState icon={Package} title="No active features" />
          ) : (
            <ul className="max-h-[420px] divide-y divide-[var(--color-hairline)] overflow-y-auto">
              {features.map((f) => (
                <li
                  key={`${f.daemon}-${f.feature}`}
                  className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--fill-1)] sm:px-6"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="truncate text-sm font-medium text-[var(--color-ink)]">
                      {f.feature}
                    </span>
                    <VendorBadge name={f.daemon} />
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-[11px] text-[var(--color-ink-faint)]">
                      {(f.users || []).length} users
                    </span>
                    <span className="tnum text-sm font-semibold text-[var(--color-ink)]">
                      {f.inUse}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Active Sessions"
          description={`${activity.length} live sessions`}
          bodyClassName={activity.length ? "p-0" : undefined}
        >
          {activity.length === 0 ? (
            <EmptyState icon={Users} title="No active sessions" />
          ) : (
            <ul className="max-h-[420px] divide-y divide-[var(--color-hairline)] overflow-y-auto">
              {activity.map((a, i) => (
                <li
                  key={`${a.user}-${a.feature}-${i}`}
                  className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--fill-1)] sm:px-6"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--color-ink)]">
                      {a.user}
                    </p>
                    <p className="truncate text-xs text-[var(--color-ink-faint)]">{a.feature}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tnum text-sm font-semibold text-[var(--color-ink)]">
                      {a.duration}
                    </p>
                    <p className="text-[11px] text-[var(--color-ink-faint)]">{a.accessTime}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </PageShell>
  );
};

export default SubscriptionsPage;
