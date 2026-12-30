import { useEffect, useMemo, useState } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import axiosInstance from "../api/axiosInstance";
import Loader from "./Loader";
import NetBalanceChart from "./NetBalanceChart";
import { useCurrency } from "../hooks/useCurrency";

const PIE_COLORS = [
  "#D4A94B",
  "#6FA787",
  "#7C9CBF",
  "#9C88C4",
  "#C4644B",
  "#75798A",
];

function CategoryPie({ categories }) {
  const { fmtWithSymbol } = useCurrency();

  // Top 5 categories, everything smaller is grouped so the legend stays readable
  const slices = useMemo(() => {
    if (categories.length <= 6) return categories;
    const rest = categories.slice(5).reduce((sum, c) => sum + c.value, 0);
    return [
      ...categories.slice(0, 5),
      { name: "Everything else", value: rest },
    ];
  }, [categories]);

  const total = slices.reduce((sum, c) => sum + c.value, 0);

  return (
    <div className="bg-surface border border-border rounded-xl p-4 sm:p-5 h-full">
      <div className="font-serif text-base text-text">Where it went</div>
      <div className="text-dim text-xs mb-4">Expenses by category</div>

      {slices.length === 0 ? (
        <div className="h-56 flex items-center justify-center text-dim text-sm text-center">
          No expenses in this period.
        </div>
      ) : (
        <div className="flex flex-col xs:flex-row lg:flex-col xl:flex-row items-center gap-5">
          <div className="relative w-36 h-36 shrink-0">
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="value"
                  innerRadius={46}
                  outerRadius={66}
                  paddingAngle={3}
                  stroke="none"
                >
                  {slices.map((entry, i) => (
                    <Cell
                      key={entry.name}
                      fill={PIE_COLORS[i % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: "#171A24",
                    border: "1px solid #242838",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  itemStyle={{ color: "#EDEDED" }}
                  formatter={(value, name) => [fmtWithSymbol(value), name]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-dim text-[10px]">Spent</span>
              <span className="font-serif text-xs text-text">
                {fmtWithSymbol(total)}
              </span>
            </div>
          </div>

          <div className="flex-1 min-w-0 w-full space-y-2">
            {slices.map((entry, i) => (
              <div key={entry.name} className="flex items-center gap-2 text-xs">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ background: PIE_COLORS[i % PIE_COLORS.length] }}
                />
                <span className="text-muted flex-1 truncate">{entry.name}</span>
                <span className="text-text font-mono shrink-0">
                  {fmtWithSymbol(entry.value)}
                </span>
                <span className="text-dim w-9 text-right shrink-0">
                  {Math.round((entry.value / total) * 100)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// The two charts under the summary cards. `range` is { startDate, endDate }.
export default function DashboardOverviewCharts({
  period,
  range,
  refreshKey = 0,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { startDate, endDate } = range;
  const ready = Boolean(startDate && endDate);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    setLoading(true);
    setError("");

    axiosInstance
      .get("/transactions/overview", { params: { startDate, endDate } })
      .then(({ data: res }) => {
        // The range is stored with the data so the bars never mix an old answer with a new range
        if (!cancelled) setData({ period, startDate, endDate, ...res });
      })
      .catch((err) => {
        if (!cancelled)
          setError(err.response?.data?.message || "Could not load your charts");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [ready, period, startDate, endDate, refreshKey]);

  if (!ready) {
    return (
      <div className="bg-surface border border-border rounded-xl p-8 text-center text-dim text-sm">
        Pick a date range to see your charts.
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rust/10 border border-rust/30 text-rust text-sm rounded-lg px-4 py-3">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3 bg-surface border border-border rounded-xl p-5">
          <Loader label="Loading charts" fullScreen={false} size="sm" />
        </div>
        <div className="lg:col-span-2 bg-surface border border-border rounded-xl p-5">
          <Loader label="Loading charts" fullScreen={false} size="sm" />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`grid grid-cols-1 lg:grid-cols-5 gap-4 transition-opacity ${
        loading ? "opacity-60" : "opacity-100"
      }`}
    >
      <div className="lg:col-span-3">
        <NetBalanceChart
          period={data.period}
          startDate={data.startDate}
          endDate={data.endDate}
          days={data.days}
        />
      </div>
      <div className="lg:col-span-2">
        <CategoryPie categories={data.categories} />
      </div>
    </div>
  );
}
