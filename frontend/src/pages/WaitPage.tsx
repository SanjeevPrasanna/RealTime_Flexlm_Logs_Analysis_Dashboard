import { useState, useEffect } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Clock, CheckCircle2, Hourglass, Flame } from "lucide-react";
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
import { cn } from "@/lib/utils";

const WaitPage = () => {
  const [hourly, setHourly] = useState<any[]>([]);
  const [queue, setQueue] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      const data = await getJSON("/services/getWaitPageData");
      setHourly(data.hourlyData || []);
      setQueue(data.waitQueue || []);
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

  const waiting = queue.filter((q) => q.status === "Waiting").length;
  const granted = queue.filter((q) => q.status !== "Waiting").length;
  const peak = Math.max(0, ...hourly.map((h) => Number(h.waitCount) || 0));

  if (loading) return <LoadingScreen label="Loading queue" />;
  if (error && !queue.length)
    return (
      <PageShell>
        <PageHeader eyebrow="Contention" title="Queue" />
        <SectionCard>
          <ErrorState message={error} onRetry={fetchData} />
        </SectionCard>
      </PageShell>
    );

  return (
    <PageShell>
      <PageHeader
        eyebrow="Contention"
        title="Queue"
        subtitle="Users waiting on constrained licenses"
      />

      <div className="stagger mb-4 grid grid-cols-2 gap-3 sm:mb-6 sm:gap-4 lg:grid-cols-3">
        <StatCard
          label="Waiting Now"
          value={waiting}
          icon={Hourglass}
          accent={waiting > 0 ? "warn" : "good"}
        />
        <StatCard
          label="Granted After Wait"
          value={granted}
          icon={CheckCircle2}
          accent="good"
        />
        <StatCard label="Peak Queued / Hour" value={peak} icon={Flame} accent="warn" />
      </div>

      <SectionCard
        title="Queue Activity"
        description="Queued requests per hour"
        className="mb-4 sm:mb-6"
      >
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={hourly} margin={{ left: 4, right: 8, top: 10 }}>
              <defs>
                <linearGradient id="waitArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ff9f0a" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#ff9f0a" stopOpacity={0} />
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
                dataKey="waitCount"
                stroke="#ff9f0a"
                strokeWidth={2.5}
                fill="url(#waitArea)"
                animationDuration={700}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>

      <SectionCard
        title="Queue Detail"
        description={`${queue.length} entries`}
        bodyClassName={queue.length ? "p-0" : undefined}
      >
        {queue.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="Queue is empty"
            hint="No users are waiting on licenses right now."
            accent="good"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px]">
              <thead>
                <tr className="border-b border-[var(--color-hairline)] text-left text-[11px] uppercase tracking-wider text-[var(--color-ink-faint)]">
                  <th className="px-5 py-3 font-medium sm:px-6">Feature</th>
                  <th className="px-4 py-3 font-medium">Vendor</th>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Wait</th>
                  <th className="px-4 py-3 text-right font-medium">Requests</th>
                  <th className="px-5 py-3 font-medium sm:px-6">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-hairline)]">
                {queue.map((q, i) => {
                  const waitingRow = q.status === "Waiting";
                  return (
                    <tr
                      key={`${q.feature}-${q.user}-${i}`}
                      className="transition-colors hover:bg-[var(--fill-1)]"
                    >
                      <td className="px-5 py-3 text-sm font-medium text-[var(--color-ink)] sm:px-6">
                        {q.feature}
                      </td>
                      <td className="px-4 py-3">
                        <VendorBadge name={q.vendor} />
                      </td>
                      <td className="px-4 py-3 text-sm text-[var(--color-ink-dim)]">{q.user}</td>
                      <td className="tnum px-4 py-3 text-sm text-[var(--color-ink-dim)]">
                        {q.duration}
                      </td>
                      <td className="tnum px-4 py-3 text-right text-sm text-[var(--color-ink-dim)]">
                        {q.denialCount}×
                      </td>
                      <td className="px-5 py-3 sm:px-6">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                            waitingRow
                              ? "bg-[#ff9f0a]/12 text-[#ff9f0a]"
                              : "bg-[#30d158]/12 text-[#30d158]",
                          )}
                        >
                          {waitingRow ? (
                            <Clock size={11} />
                          ) : (
                            <CheckCircle2 size={11} />
                          )}
                          {waitingRow ? "Waiting" : "Granted"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </PageShell>
  );
};

export default WaitPage;
