import { useState, useEffect, useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Activity, Users, Package, Layers } from "lucide-react";
import { API_BASE, getJSON } from "@/lib/api";
import {
  PageShell,
  PageHeader,
  StatCard,
  SectionCard,
  Segmented,
  LoadingScreen,
  ErrorState,
  EmptyState,
  VendorBadge,
  vendorAccent,
  accentHex,
  type Accent,
} from "@/components/ui/primitives";

const LivePage = () => {
  const [vendor, setVendor] = useState("all");
  const [hourly, setHourly] = useState<any[]>([]);
  const [features, setFeatures] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLive = async () => {
    try {
      const data = await getJSON("/services/getLivePageData");
      setHourly(data.hourlyData || []);
      setFeatures(
        (data.features || []).map((f: any) => ({
          ...f,
          inUse: f.users?.length || Number(f.active) || 0,
        })),
      );
      setError(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLive();
    let ws: WebSocket | null = null;
    let poll: any = null;
    try {
      ws = new WebSocket(API_BASE.replace(/^http/, "ws") + "/ws");
      ws.onmessage = () => fetchLive();
      ws.onerror = () => {
        poll = setInterval(fetchLive, 15000);
      };
    } catch {
      poll = setInterval(fetchLive, 15000);
    }
    return () => {
      if (ws && ws.readyState === WebSocket.OPEN) ws.close();
      if (poll) clearInterval(poll);
    };
  }, []);

  const vendors = useMemo(
    () => Array.from(new Set(features.map((f) => f.vendor))),
    [features],
  );

  const chartData = useMemo(() => {
    const keys = vendor === "all" ? vendors : [vendor];
    return hourly.map((h) => {
      const row: any = { time: h.time };
      keys.forEach((v) => {
        row[v] = Number(h.vendorCounts?.[v]) || 0;
      });
      return row;
    });
  }, [hourly, vendors, vendor]);

  const shown =
    vendor === "all" ? features : features.filter((f) => f.vendor === vendor);

  const totalInUse = features.reduce((s, f) => s + f.inUse, 0);
  const uniqueUsers = new Set(features.flatMap((f) => f.users || [])).size;

  if (loading) return <LoadingScreen label="Connecting to live feed" />;
  if (error && !features.length)
    return (
      <PageShell>
        <PageHeader eyebrow="Real-time" title="Live Usage" />
        <SectionCard>
          <ErrorState message={error} onRetry={fetchLive} />
        </SectionCard>
      </PageShell>
    );

  return (
    <PageShell>
      <PageHeader
        eyebrow="Real-time"
        title="Live Usage"
        subtitle="Streaming license activity across all vendors"
        live
        right={
          vendors.length > 0 && (
            <Segmented
              size="sm"
              value={vendor}
              onChange={setVendor}
              options={[
                { label: "All", value: "all" },
                ...vendors.slice(0, 4).map((v) => ({ label: v, value: v })),
              ]}
            />
          )
        }
      />

      <div className="stagger mb-4 grid grid-cols-2 gap-3 sm:mb-6 sm:gap-4 lg:grid-cols-4">
        <StatCard label="In Use" value={totalInUse} icon={Activity} accent="accent" />
        <StatCard
          label="Active Features"
          value={features.length}
          icon={Package}
          accent="good"
        />
        <StatCard
          label="Vendors"
          value={vendors.length}
          icon={Layers}
          accent="violet"
        />
        <StatCard
          label="Unique Users"
          value={uniqueUsers}
          icon={Users}
          accent="warn"
        />
      </div>

      <SectionCard
        title="Hourly Activity"
        description="Active features per vendor · today"
        className="mb-4 sm:mb-6"
      >
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ left: 4, right: 8, top: 10 }}>
              <CartesianGrid vertical={false} stroke="rgba(142,142,147,0.16)" />
              <XAxis
                dataKey="time"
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
              <Legend
                wrapperStyle={{ fontSize: 12, color: "var(--color-ink-dim)" }}
                iconType="circle"
              />
              {(vendor === "all" ? vendors : [vendor]).map((v) => (
                <Line
                  key={v}
                  type="monotone"
                  dataKey={v}
                  stroke={accentHex[vendorAccent(v) as Accent]}
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 4 }}
                  animationDuration={700}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>

      <SectionCard
        title="Current Checkouts"
        description={`${shown.length} features in use`}
        bodyClassName={shown.length ? "p-0" : undefined}
      >
        {shown.length === 0 ? (
          <EmptyState icon={Package} title="No active checkouts" accent="neutral" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead>
                <tr className="border-b border-[var(--color-hairline)] text-left text-[11px] uppercase tracking-wider text-[var(--color-ink-faint)]">
                  <th className="px-5 py-3 font-medium sm:px-6">Feature</th>
                  <th className="px-4 py-3 font-medium">Vendor</th>
                  <th className="px-4 py-3 text-right font-medium">In Use</th>
                  <th className="px-5 py-3 font-medium sm:px-6">Users</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-hairline)]">
                {shown.map((f) => (
                  <tr
                    key={`${f.vendor}-${f.feature}`}
                    className="transition-colors hover:bg-[var(--fill-1)]"
                  >
                    <td className="px-5 py-3 text-sm font-medium text-[var(--color-ink)] sm:px-6">
                      {f.feature}
                    </td>
                    <td className="px-4 py-3">
                      <VendorBadge name={f.vendor} />
                    </td>
                    <td className="tnum px-4 py-3 text-right text-sm font-semibold text-[var(--color-ink)]">
                      {f.inUse}
                    </td>
                    <td className="px-5 py-3 sm:px-6">
                      <div className="flex flex-wrap gap-1">
                        {(f.users || []).slice(0, 5).map((u: string) => (
                          <span
                            key={u}
                            className="rounded-md bg-[var(--fill-2)] px-1.5 py-0.5 text-[11px] text-[var(--color-ink-dim)]"
                          >
                            {u}
                          </span>
                        ))}
                        {(f.users || []).length > 5 && (
                          <span className="rounded-md bg-[var(--fill-2)] px-1.5 py-0.5 text-[11px] text-[var(--color-ink-faint)]">
                            +{f.users.length - 5}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </PageShell>
  );
};

export default LivePage;
