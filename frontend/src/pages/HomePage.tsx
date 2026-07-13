import React, { useRef } from "react";
import { create } from "zustand";
import {
  Pie,
  PieChart,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  CartesianGrid,
  Cell,
  Line,
  ComposedChart,
  Tooltip,
} from "recharts";
import {
  Activity,
  Users,
  Calendar,
  Database,
  Download,
  XCircle,
  Clock,
  Timer,
  Flame,
  Package,
} from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas-pro";

import { Button } from "@/components/ui/button";
import UserUsageTables from "@/components/UserUsageTable";
import { getJSON } from "@/lib/api";
import {
  PageShell,
  PageHeader,
  StatCard,
  SectionCard,
  Segmented,
  LoadingScreen,
  EmptyState,
  VendorBadge,
  vendorAccent,
  accentHex,
  type Accent,
} from "@/components/ui/primitives";

/* ------------------------------------------------------------------ */
/* Shared day-range state (consumed by UserUsageTable too)             */
/* ------------------------------------------------------------------ */
export const useDayState = create((set) => ({
  days: 30,
  setDays: (days) => set({ days }),
  topUsers: [],
  setTopUsers: (topUsers) => set({ topUsers }),
  bottomUsers: [],
  setBottomUsers: (bottomUsers) => set({ bottomUsers }),
}));

/* ------------------------------------------------------------------ */
/* Chart tooltip                                                       */
/* ------------------------------------------------------------------ */
const ChartTip = ({ active, payload, label, unit = "" }: any) => {
  if (!active || !payload || !payload.length) return null;
  const dateLabel = /\d{4}-\d{2}-\d{2}/.test(String(label))
    ? new Date(label).toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      })
    : label;
  return (
    <div className="glass rounded-xl border border-[var(--color-hairline-strong)] px-3 py-2 shadow-2xl">
      <p className="mb-1 text-[11px] font-medium text-[var(--color-ink-dim)]">{dateLabel}</p>
      <p className="tnum text-lg font-bold text-[var(--color-ink)]">
        {Number(payload[0].value).toLocaleString()}
        <span className="ml-1 text-xs font-normal text-[var(--color-ink-faint)]">{unit}</span>
      </p>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* License usage trend                                                 */
/* ------------------------------------------------------------------ */
const UsageTrend = ({ data }: { data: any[] }) => {
  const { days, setDays } = useDayState() as any;
  const total = React.useMemo(
    () => data.reduce((a, c) => a + (Number(c.active_count) || 0), 0),
    [data],
  );
  const avg = data.length ? Math.round(total / data.length) : 0;

  return (
    <SectionCard
      title="License Usage"
      description={`${total.toLocaleString()} checkouts · avg ${avg.toLocaleString()}/day`}
      right={
        <Segmented
          value={String(days)}
          onChange={(v) => setDays(Number(v))}
          options={[
            { label: "7D", value: "7" },
            { label: "30D", value: "30" },
          ]}
        />
      }
    >
      {data.length === 0 ? (
        <EmptyState icon={Activity} title="No usage data yet" />
      ) : (
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ left: 4, right: 8, top: 12 }}>
              <defs>
                <linearGradient id="usageArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0a84ff" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="#0a84ff" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                stroke="rgba(142,142,147,0.16)"
              />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickMargin={10}
                minTickGap={28}
                tick={{ fill: "#8e8e93", fontSize: 11 }}
                tickFormatter={(v) =>
                  new Date(v).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })
                }
              />
              <Tooltip
                cursor={{ stroke: "rgba(142,142,147,0.30)" }}
                content={<ChartTip unit="checkouts" />}
              />
              <Bar
                dataKey="active_count"
                fill="url(#usageArea)"
                radius={[4, 4, 0, 0]}
                animationDuration={600}
              />
              <Line
                type="monotone"
                dataKey="active_count"
                stroke="#0a84ff"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 5, fill: "#0a84ff", stroke: "#fff", strokeWidth: 2 }}
                animationDuration={900}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </SectionCard>
  );
};

/* ------------------------------------------------------------------ */
/* Vendor distribution donut                                           */
/* ------------------------------------------------------------------ */
const VendorDonut = ({ data }: { data: any[] }) => {
  const filtered = data.filter((d) => d.active_count > 0);
  const total = filtered.reduce((s, d) => s + d.active_count, 0);
  const chartData = filtered.map((d) => ({
    daemon: d.daemon,
    active_count: d.active_count,
    hex: accentHex[vendorAccent(d.daemon) as Accent],
  }));

  return (
    <SectionCard title="Vendor Distribution" description="Active licenses now">
      {filtered.length === 0 ? (
        <EmptyState icon={Database} title="No active vendors" />
      ) : (
        <>
          <div className="relative h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip content={<ChartTip unit="active" />} />
                <Pie
                  data={chartData}
                  dataKey="active_count"
                  nameKey="daemon"
                  outerRadius="88%"
                  innerRadius="62%"
                  stroke="none"
                  paddingAngle={2}
                  animationDuration={700}
                >
                  {chartData.map((d, i) => (
                    <Cell key={i} fill={d.hex} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="tnum text-3xl font-bold text-[var(--color-ink)]">
                {total.toLocaleString()}
              </span>
              <span className="text-[11px] uppercase tracking-wider text-[var(--color-ink-faint)]">
                Active
              </span>
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-1.5">
            {chartData.map((d) => (
              <div
                key={d.daemon}
                className="flex items-center justify-between text-sm"
              >
                <span className="flex items-center gap-2 capitalize text-[var(--color-ink-dim)]">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: d.hex }}
                  />
                  {d.daemon}
                </span>
                <span className="tnum font-semibold text-[var(--color-ink)]">
                  {d.active_count.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </SectionCard>
  );
};

/* ------------------------------------------------------------------ */
/* Top features (analytics)                                            */
/* ------------------------------------------------------------------ */
const TopFeatures = ({ features }: { features: any[] }) => {
  const max = Math.max(1, ...features.map((f) => f.checkouts));
  return (
    <SectionCard
      title="Top Features Today"
      description="Demand and contention by feature"
      bodyClassName={features.length ? "p-0" : undefined}
    >
      {features.length === 0 ? (
        <EmptyState icon={Package} title="No checkouts today" />
      ) : (
        <ul className="divide-y divide-[var(--color-hairline)]">
          {features.map((f) => {
            const hex = accentHex[vendorAccent(f.vendor) as Accent];
            return (
              <li key={`${f.vendor}-${f.feature}`} className="px-5 py-3.5 sm:px-6">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="truncate text-sm font-medium text-[var(--color-ink)]">
                      {f.feature}
                    </span>
                    <VendorBadge name={f.vendor} />
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    {f.denials > 0 && (
                      <span className="tnum inline-flex items-center gap-1 rounded-full bg-[#ff453a]/12 px-2 py-0.5 text-[11px] font-semibold text-[#ff453a]">
                        <XCircle size={11} />
                        {f.denials}
                      </span>
                    )}
                    <span className="tnum text-sm font-semibold text-[var(--color-ink)]">
                      {f.checkouts.toLocaleString()}
                    </span>
                  </div>
                </div>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--fill-2)]">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${(f.checkouts / max) * 100}%`, background: hex }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
const HomePage = () => {
  const [d30, setD30] = React.useState<any[]>([]);
  const [d7, setD7] = React.useState<any[]>([]);
  const [pie, setPie] = React.useState<any[]>([]);
  const [summary, setSummary] = React.useState<any>(null);
  const [analytics, setAnalytics] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [generating, setGenerating] = React.useState(false);

  const contentRef = useRef<HTMLDivElement>(null);
  const { days, setTopUsers, setBottomUsers } = useDayState() as any;

  React.useEffect(() => {
    const abs = (n: any) => Math.abs(Number(n) || 0);
    const fetchData = () => {
      Promise.all([
        getJSON("/services/getDailyActiveCountsLast30Days").then((data) => {
          setD30(data.result.map((d: any) => ({ ...d, active_count: abs(d.active_count) })));
          setD7(data.last7result.map((d: any) => ({ ...d, active_count: abs(d.active_count) })));
        }),
        getJSON("/services/getActiveVendors").then((data) =>
          setPie(data.map((d: any) => ({ ...d, active_count: abs(d.active_count) }))),
        ),
        getJSON("/services/getSummaryHomePage").then(setSummary),
        getJSON("/services/getTopUsers").then((data) => {
          setTopUsers(data.topUsers);
          setBottomUsers(data.bottomUsers);
        }),
        getJSON("/api/v2/analytics").then(setAnalytics).catch(() => setAnalytics(null)),
      ])
        .catch((err) => console.error("fetch error:", err))
        .finally(() => setLoading(false));
    };
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [setTopUsers, setBottomUsers]);

  const generatePDF = async () => {
    if (!contentRef.current) return;
    setGenerating(true);
    try {
      const canvas = await html2canvas(contentRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: getComputedStyle(document.documentElement).getPropertyValue("--color-app").trim() || "#000000",
        windowWidth: contentRef.current.scrollWidth,
        windowHeight: contentRef.current.scrollHeight,
      });
      const img = canvas.toDataURL("image/jpeg", 0.95);
      const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
      const pw = pdf.internal.pageSize.getWidth();
      const ph = pdf.internal.pageSize.getHeight();
      const s = Math.min(pw / canvas.width, ph / canvas.height);
      const w = canvas.width * s;
      const h = canvas.height * s;
      pdf.addImage(img, "JPEG", (pw - w) / 2, (ph - h) / 2, w, h);
      pdf.save(`flexlm-overview-${new Date().toISOString().split("T")[0]}.pdf`);
    } catch (e) {
      console.error("PDF error:", e);
    } finally {
      setGenerating(false);
    }
  };

  if (loading) return <LoadingScreen label="Loading overview" />;

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <PageShell>
      <PageHeader
        eyebrow="Dashboard"
        title="Overview"
        subtitle={today}
        right={
          <Button
            onClick={generatePDF}
            disabled={generating}
            className="gap-2 rounded-xl bg-[var(--fill-3)] px-4 text-[13px] font-semibold text-[var(--color-ink)] hover:bg-[var(--fill-3)]"
          >
            {generating ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Exporting…
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Export PDF
              </>
            )}
          </Button>
        }
      />

      <div ref={contentRef} className="flex flex-col gap-4 sm:gap-6">
        {/* KPI grid */}
        <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {summary && (
            <>
              <StatCard
                label="Active Licenses"
                value={summary.activeLicenses.today.toLocaleString()}
                trend={summary.activeLicenses.trend}
                icon={Activity}
                accent="accent"
              />
              <StatCard
                label="Active Vendors"
                value={summary.activeVendors.today.toLocaleString()}
                trend={summary.activeVendors.trend}
                icon={Users}
                accent="violet"
              />
              <StatCard
                label="Events Today"
                value={summary.eventsToday.today.toLocaleString()}
                trend={summary.eventsToday.trend}
                icon={Calendar}
                accent="good"
              />
              <StatCard
                label="Available"
                value={summary.licenses.available.toLocaleString()}
                sub={`${summary.licenses.used} / ${summary.licenses.total} in use`}
                icon={Database}
                accent="accent"
              />
            </>
          )}
          {analytics && (
            <>
              <StatCard
                label="Denial Rate"
                value={`${analytics.denialRate}%`}
                sub={`${analytics.denials} denied of ${analytics.denials + analytics.checkouts} attempts`}
                icon={XCircle}
                accent={analytics.denialRate > 10 ? "bad" : "good"}
              />
              <StatCard
                label="Unique Users"
                value={analytics.uniqueUsers.toLocaleString()}
                sub={`${analytics.activeFeatures} features touched`}
                icon={Users}
                accent="violet"
              />
              <StatCard
                label="Avg Session"
                value={
                  analytics.avgSessionMinutes >= 60
                    ? `${(analytics.avgSessionMinutes / 60).toFixed(1)}h`
                    : `${analytics.avgSessionMinutes}m`
                }
                sub={`${analytics.sessionsCompleted} sessions closed`}
                icon={Timer}
                accent="accent"
              />
              <StatCard
                label="Peak Hour"
                value={analytics.peakHour}
                sub={`${analytics.peakHourCount.toLocaleString()} checkouts`}
                icon={Flame}
                accent="warn"
              />
            </>
          )}
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
          <div className="lg:col-span-2">
            <UsageTrend data={days === 7 ? d7 : d30} />
          </div>
          <VendorDonut data={pie} />
        </div>

        {/* Insight + users */}
        {analytics && <TopFeatures features={analytics.topFeatures} />}
        <UserUsageTables />
      </div>
    </PageShell>
  );
};

export default HomePage;
