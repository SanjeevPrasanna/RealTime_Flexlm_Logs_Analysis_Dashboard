import { useState, useEffect, useMemo } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { XCircle, ShieldCheck, Package, AlertTriangle } from "lucide-react";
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
  vendorAccent,
  accentHex,
  type Accent,
} from "@/components/ui/primitives";

const DenialPage = () => {
  const [hourly, setHourly] = useState<any[]>([]);
  const [table, setTable] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      const data = await getJSON("/services/getDenialPageData");
      setHourly(data.hourlyData || []);
      setTable(data.tableData || []);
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

  const vendorKeys = useMemo(() => {
    const s = new Set<string>();
    hourly.forEach((h) =>
      Object.keys(h).forEach((k) => k !== "hour" && s.add(k)),
    );
    return Array.from(s);
  }, [hourly]);

  const totalDenials = table.reduce((s, r) => s + Number(r.denied), 0);
  const topFeature = table[0];
  const featuresAffected = table.length;

  if (loading) return <LoadingScreen label="Loading denials" />;
  if (error && !table.length)
    return (
      <PageShell>
        <PageHeader eyebrow="Access" title="Denials" />
        <SectionCard>
          <ErrorState message={error} onRetry={fetchData} />
        </SectionCard>
      </PageShell>
    );

  return (
    <PageShell>
      <PageHeader
        eyebrow="Access"
        title="Denials"
        subtitle="License requests rejected today"
      />

      {totalDenials === 0 ? (
        <SectionCard>
          <EmptyState
            icon={ShieldCheck}
            title="No denials today"
            hint="Every license request was granted. Capacity is healthy."
            accent="good"
          />
        </SectionCard>
      ) : (
        <>
          <div className="stagger mb-4 grid grid-cols-2 gap-3 sm:mb-6 sm:gap-4 lg:grid-cols-3">
            <StatCard
              label="Total Denials"
              value={totalDenials}
              icon={XCircle}
              accent="bad"
            />
            <StatCard
              label="Features Affected"
              value={featuresAffected}
              icon={Package}
              accent="warn"
            />
            <StatCard
              label="Top Contended"
              value={topFeature?.denied ?? 0}
              sub={topFeature?.feature}
              icon={AlertTriangle}
              accent="bad"
            />
          </div>

          <SectionCard
            title="Denials by Hour"
            description="Rejected requests per vendor"
            className="mb-4 sm:mb-6"
          >
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={hourly} margin={{ left: 4, right: 8, top: 10 }}>
                  <defs>
                    {vendorKeys.map((v) => (
                      <linearGradient
                        key={v}
                        id={`den-${v}`}
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={accentHex[vendorAccent(v) as Accent]}
                          stopOpacity={0.3}
                        />
                        <stop
                          offset="100%"
                          stopColor={accentHex[vendorAccent(v) as Accent]}
                          stopOpacity={0}
                        />
                      </linearGradient>
                    ))}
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
                  <Legend
                    wrapperStyle={{ fontSize: 12, color: "var(--color-ink-dim)" }}
                    iconType="circle"
                  />
                  {vendorKeys.map((v) => (
                    <Area
                      key={v}
                      type="monotone"
                      dataKey={v}
                      stroke={accentHex[vendorAccent(v) as Accent]}
                      strokeWidth={2}
                      fill={`url(#den-${v})`}
                      animationDuration={700}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </SectionCard>

          <SectionCard
            title="Denied Features"
            description={`${featuresAffected} features · ${totalDenials} denials`}
            bodyClassName="p-0"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px]">
                <thead>
                  <tr className="border-b border-[var(--color-hairline)] text-left text-[11px] uppercase tracking-wider text-[var(--color-ink-faint)]">
                    <th className="px-5 py-3 font-medium sm:px-6">Feature</th>
                    <th className="px-4 py-3 font-medium">Vendor</th>
                    <th className="px-5 py-3 text-right font-medium sm:px-6">
                      Denials
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-hairline)]">
                  {table.map((r) => (
                    <tr
                      key={`${r.vendor}-${r.feature}`}
                      className="transition-colors hover:bg-[var(--fill-1)]"
                    >
                      <td className="px-5 py-3 text-sm font-medium text-[var(--color-ink)] sm:px-6">
                        {r.feature}
                      </td>
                      <td className="px-4 py-3">
                        <VendorBadge name={r.vendor} />
                      </td>
                      <td className="px-5 py-3 text-right sm:px-6">
                        <span className="tnum inline-flex items-center gap-1 rounded-full bg-[#ff453a]/12 px-2.5 py-0.5 text-sm font-semibold text-[#ff453a]">
                          <XCircle size={13} />
                          {r.denied}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </>
      )}
    </PageShell>
  );
};

export default DenialPage;
