import { useMemo } from "react";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import { useCurrency } from "../hooks/useCurrency";
import {
  pickMode,
  buildBuckets,
  fillBuckets,
  MODE_LABEL,
} from "../utils/chartBuckets";

const compact = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const axisNumber = (v) => `${v < 0 ? "−" : ""}${compact.format(Math.abs(v))}`;

const reduceMotion =
  typeof window !== "undefined" &&
  Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

function BarTooltip({ active, payload, fmtWithSymbol }) {
  if (!active || !payload?.length) return null;
  const b = payload[0].payload;
  return (
    <div className="bg-surface border border-border rounded-lg px-3 py-2 text-xs shadow-xl shadow-black/40">
      <div className="text-text font-medium mb-1.5">{b.title}</div>
      <div className="flex justify-between gap-6 text-muted">
        <span>Income</span>
        <span className="font-mono text-sage">{fmtWithSymbol(b.income)}</span>
      </div>
      <div className="flex justify-between gap-6 text-muted">
        <span>Sent out</span>
        <span className="font-mono text-rust">{fmtWithSymbol(b.outgoing)}</span>
      </div>
      <div className="flex justify-between gap-6 text-text border-t border-border mt-1.5 pt-1.5">
        <span>Net</span>
        <span className="font-mono">
          {b.net < 0 ? "−" : ""}
          {fmtWithSymbol(b.net)}
        </span>
      </div>
    </div>
  );
}

// Net balance (income minus everything sent out) for each day, week, month or year
// of the period on screen. Green bars are above zero, red bars below.
export default function NetBalanceChart({ period, startDate, endDate, days }) {
  const { fmtWithSymbol } = useCurrency();

  const { mode, data, totalNet, hasData } = useMemo(() => {
    const chosen = pickMode(period, startDate, endDate);
    const filled = fillBuckets(
      buildBuckets(chosen, startDate, endDate, period),
      days,
    );
    return {
      mode: chosen,
      data: filled,
      totalNet: filled.reduce((sum, b) => sum + b.net, 0),
      hasData: filled.some((b) => b.income > 0 || b.outgoing > 0),
    };
  }, [period, startDate, endDate, days]);

  return (
    <div className="bg-surface border border-border rounded-xl p-4 sm:p-5 h-full">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <div className="font-serif text-base text-text">Net balance</div>
          <div className="text-dim text-xs">{MODE_LABEL[mode]}</div>
        </div>
        {hasData && (
          <div className="text-right">
            <div
              className={`font-serif text-lg leading-tight ${totalNet < 0 ? "text-rust" : "text-sage"}`}
            >
              {/* {totalNet < 0 ? "−" : "+"} */}

              {fmtWithSymbol(totalNet)}
            </div>
            <div className="text-dim text-xs">in this period</div>
          </div>
        )}
      </div>

      {!hasData ? (
        <div className="h-56 sm:h-64 flex items-center justify-center text-dim text-sm text-center">
          Nothing recorded in this period yet.
        </div>
      ) : (
        <div className="h-56 sm:h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 8, right: 4, left: 0, bottom: 0 }}
            >
              <CartesianGrid stroke="#242838" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="#75798A"
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                interval={data.length > 8 ? "preserveStartEnd" : 0}
                minTickGap={2}
              />
              <YAxis
                stroke="#75798A"
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={42}
                tickFormatter={axisNumber}
              />
              <ReferenceLine y={0} stroke="#363B4A" />
              <Tooltip
                cursor={{ fill: "rgba(255,255,255,0.04)" }}
                content={<BarTooltip fmtWithSymbol={fmtWithSymbol} />}
              />
              <Bar
                dataKey="net"
                radius={[4, 4, 0, 0]}
                maxBarSize={44}
                isAnimationActive={!reduceMotion}
              >
                {data.map((b) => (
                  <Cell key={b.from} fill={b.net < 0 ? "#C4644B" : "#6FA787"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
