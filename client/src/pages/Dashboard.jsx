// import { useState, useEffect, useCallback } from "react";
// import axiosInstance from "../api/axiosInstance";
// import PeriodToggle from "../components/PeriodToggle";
// import SummaryCard from "../components/SummaryCard";
// import { TYPE_LABELS, TYPE_COLORS } from "../constants/categories";
// import TransactionForm from "../components/TransactionForm";
// import Loader from "../components/Loader";
// import AppLayout from "../components/AppLayout";
// import DashboardCharts from "../components/DashboardCharts";
// import { useAuth } from "../context/AuthContext";
// import { useCurrency } from "../hooks/useCurrency";
// import { Link } from "react-router-dom";
// import VerifyEmailBanner from "../components/VerifyEmailBanner";
// import { todayLocal } from "../utils/dates";

// export default function Dashboard() {
//   const { fmtWithSymbol } = useCurrency();

//   const [period, setPeriod] = useState("monthly");
//   const [customRange, setCustomRange] = useState({
//     startDate: "",
//     endDate: "",
//   });
//   const [summary, setSummary] = useState(null);
//   const [transactions, setTransactions] = useState([]);
//   const [expanded, setExpanded] = useState(true);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState("");
//   const [showForm, setShowForm] = useState(false);
//   const { user } = useAuth();

//   const fetchSummary = useCallback(async () => {
//     if (period === "custom" && (!customRange.startDate || !customRange.endDate))
//       return;

//     setLoading(true);
//     setError("");
//     try {
//       const params = { period };
//       if (period === "custom") {
//         params.startDate = customRange.startDate;
//         params.endDate = customRange.endDate;
//       }
//       if (period === "daily") {
//         const today = todayLocal();
//         params.startDate = today;
//         params.endDate = today;
//       }
//       const { data } = await axiosInstance.get("/transactions/summary", {
//         params,
//       });
//       setSummary(data);
//     } catch (err) {
//       setError(err.response?.data?.message || "Could not load summary");
//     } finally {
//       setLoading(false);
//     }
//   }, [period, customRange]);

//   const fetchTransactions = useCallback(async () => {
//     try {
//       const { data } = await axiosInstance.get("/transactions");
//       setTransactions(data.slice(0, 8));
//     } catch (err) {
//       console.error("Could not load transactions");
//     }
//   }, []);

//   useEffect(() => {
//     fetchSummary();
//   }, [fetchSummary]);

//   useEffect(() => {
//     fetchTransactions();
//   }, [fetchTransactions]);

//   const savingsRate = summary?.income
//     ? Math.round(((summary.income - summary.outgoing) / summary.income) * 100)
//     : 0;

//   const handleTransactionAdded = () => {
//     fetchSummary();
//     fetchTransactions();
//   };

//   const prefs = user?.preferences || {};
//   const showInvestmentRow =
//     prefs.committee || prefs.investments || summary?.investment > 0;
//   const showLentRow = prefs.lending || summary?.lent > 0;
//   const hasBreakdown = showInvestmentRow || showLentRow;

//   return (
//     <AppLayout>
//       <div className="max-w-6xl mx-auto px-6 py-8">
//         <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
//           <h1 className="font-serif text-2xl text-text">Overview</h1>
//           <PeriodToggle
//             period={period}
//             onChange={setPeriod}
//             customRange={customRange}
//             onCustomRangeChange={setCustomRange}
//           />
//           <button
//             onClick={() => setShowForm(true)}
//             className="bg-gold text-ink text-sm font-semibold px-4 py-2 rounded-lg hover:bg-gold/90 transition-colors cursor-pointer"
//           >
//             + Add transaction
//           </button>
//         </div>
//         <VerifyEmailBanner />
//         {error && (
//           <div className="bg-rust/10 border border-rust/30 text-rust text-sm rounded-lg px-4 py-3 mb-5">
//             {error}
//           </div>
//         )}

//         {loading ? (
//           <Loader label="Loading summary" fullScreen={false} size="sm" />
//         ) : summary ? (
//           <>
//             {/* 4-card summary grid */}
//             <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-border rounded-lg overflow-hidden mb-5">
//               <SummaryCard
//                 label="Balance"
//                 value={`${fmtWithSymbol(summary.balance)}`}
//                 sub="after everything sent out"
//               />
//               <SummaryCard
//                 label="Income"
//                 value={`+ ${fmtWithSymbol(summary.income)}`}
//                 valueColor="text-sage"
//                 sub="salary + freelance"
//               />
//               <SummaryCard
//                 label={
//                   hasBreakdown ? (
//                     <button
//                       onClick={() => setExpanded((e) => !e)}
//                       className="flex items-center gap-1 cursor-pointer"
//                     >
//                       Sent out{" "}
//                       <span className="text-dim">{expanded ? "−" : "+"}</span>
//                     </button>
//                   ) : (
//                     "Sent out"
//                   )
//                 }
//                 value={`− ${fmtWithSymbol(summary.outgoing)}`}
//                 valueColor="text-rust"
//                 sub={hasBreakdown ? "tap to expand" : "your expenses"}
//               />
//               <SummaryCard
//                 label="Savings rate"
//                 value={`${savingsRate}%`}
//                 valueColor="text-gold"
//                 sub="of income saved"
//               />
//             </div>

//             {hasBreakdown && expanded && (
//               <div className="bg-surface border border-border rounded-b-lg px-5 py-4 mb-6 -mt-1">
//                 <BreakdownRow
//                   label="Spent (won't come back)"
//                   value={summary.expense}
//                   color="bg-rust"
//                   textColor="text-rust"
//                   total={summary.outgoing}
//                   fmtWithSymbol={fmtWithSymbol}
//                 />
//                 {showInvestmentRow && (
//                   <BreakdownRow
//                     label="Kameti + investment"
//                     value={summary.investment}
//                     color="bg-gold"
//                     textColor="text-gold"
//                     total={summary.outgoing}
//                     fmtWithSymbol={fmtWithSymbol}
//                   />
//                 )}
//                 {showLentRow && (
//                   <BreakdownRow
//                     label="Lent out"
//                     value={summary.lent}
//                     color="bg-slate"
//                     textColor="text-slate"
//                     total={summary.outgoing}
//                     fmtWithSymbol={fmtWithSymbol}
//                     last
//                   />
//                 )}
//               </div>
//             )}
//             <DashboardCharts period={period} customRange={customRange} />
//             <div className="bg-surface border border-border rounded-lg p-4 sm:p-5 mt-6">
//               <div className="flex items-center justify-between mb-4">
//                 <h2 className="font-serif text-base sm:text-lg text-text">
//                   Recent activity
//                 </h2>
//                 <Link
//                   to="/transactions"
//                   className="text-gold text-xs sm:text-sm hover:underline"
//                 >
//                   View all
//                 </Link>
//               </div>

//               {transactions.length === 0 ? (
//                 <div className="text-dim text-sm text-center py-8">
//                   No transactions yet — add your first one to get started.
//                 </div>
//               ) : (
//                 <div>
//                   {transactions.map((t) => (
//                     <div
//                       key={t._id}
//                       className="py-3 border-b border-border/60 last:border-0"
//                     >
//                       <div className="flex items-start gap-3 mb-1.5 sm:mb-0">
//                         <div className="text-dim text-[11px] sm:text-xs w-12 sm:w-16 shrink-0 pt-0.5">
//                           {new Date(t.date).toLocaleDateString("en-PK", {
//                             day: "2-digit",
//                             month: "short",
//                           })}
//                         </div>
//                         <div className="flex-1 min-w-0">
//                           <div className="text-text text-sm truncate">
//                             {t.category}
//                           </div>
//                           {t.personName && (
//                             <div className="text-dim text-xs truncate">
//                               {t.personName}
//                             </div>
//                           )}
//                         </div>

//                         <span
//                           className="hidden sm:inline-block text-[10px] px-2 py-0.5 rounded-full border shrink-0"
//                           style={{
//                             color: TYPE_COLORS[t.type],
//                             borderColor: TYPE_COLORS[t.type],
//                           }}
//                         >
//                           {TYPE_LABELS[t.type]}
//                         </span>
//                         <div
//                           className={`hidden sm:block w-24 text-right font-mono text-sm shrink-0 ${t.type === "income" ? "text-sage" : "text-text"}`}
//                         >
//                           {t.type === "income" ? "+" : "−"}{" "}
//                           {fmtWithSymbol(t.amount)}
//                         </div>
//                       </div>

//                       <div className="flex sm:hidden items-center justify-between pl-15">
//                         <span
//                           className="text-[10px] px-2 py-0.5 rounded-full border shrink-0"
//                           style={{
//                             color: TYPE_COLORS[t.type],
//                             borderColor: TYPE_COLORS[t.type],
//                           }}
//                         >
//                           {TYPE_LABELS[t.type]}
//                         </span>
//                         <div
//                           className={`font-mono text-xs ${t.type === "income" ? "text-sage" : "text-text"}`}
//                         >
//                           {t.type === "income" ? "+" : "−"}{" "}
//                           {fmtWithSymbol(t.amount)}
//                         </div>
//                       </div>
//                     </div>
//                   ))}
//                 </div>
//               )}
//             </div>
//           </>
//         ) : null}
//       </div>

//       {showForm && (
//         <TransactionForm
//           onClose={() => setShowForm(false)}
//           onSuccess={handleTransactionAdded}
//         />
//       )}
//     </AppLayout>
//   );
// }

// function BreakdownRow({
//   label,
//   value,
//   color,
//   textColor,
//   total,
//   fmtWithSymbol,
//   last,
// }) {
//   const pct = total ? Math.round((value / total) * 100) : 0;
//   return (
//     <div className={last ? "" : "mb-3"}>
//       <div className="flex justify-between text-xs mb-1.5">
//         <span className="text-muted">{label}</span>
//         <span className={`font-mono ${textColor}`}>
//           {fmtWithSymbol(value)} · {pct}%
//         </span>
//       </div>
//       <div className="h-1 bg-border rounded-full overflow-hidden">
//         <div
//           className={`h-full ${color} rounded-full transition-all`}
//           style={{ width: `${pct}%` }}
//         />
//       </div>
//     </div>
//   );
// }

import { useState, useEffect, useMemo } from "react";
import axiosInstance from "../api/axiosInstance";
import AppLayout from "../components/AppLayout";
import Loader from "../components/Loader";
import VerifyEmailBanner from "../components/VerifyEmailBanner";
import TransactionForm from "../components/TransactionForm";
import PeriodNavigator from "../components/PeriodNavigator";
import DashboardOverviewCharts from "../components/DashboardOverviewCharts";
import RecentActivity from "../components/RecentActivity";
import { useAuth } from "../context/AuthContext";
import { useCurrency } from "../hooks/useCurrency";
import {
  getPeriodRange,
  shiftAnchor,
  canGoNext,
  todayISO,
} from "../utils/periods";

function BreakdownRow({
  label,
  value,
  total,
  barClass,
  textClass,
  fmtWithSymbol,
}) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex justify-between text-xs mb-1.5">
        <span className="text-muted">{label}</span>
        <span className={`font-mono ${textClass}`}>
          {fmtWithSymbol(value)} ({pct}%)
        </span>
      </div>
      <div className="h-1.5 bg-border rounded-full overflow-hidden">
        <div
          className={`h-full ${barClass} rounded-full`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { fmtWithSymbol } = useCurrency();

  const [period, setPeriod] = useState("monthly");
  const [anchor, setAnchor] = useState(todayISO());
  const [customRange, setCustomRange] = useState({
    startDate: "",
    endDate: "",
  });

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const range = useMemo(
    () => getPeriodRange(period, anchor, customRange),
    [period, anchor, customRange],
  );
  const ready = Boolean(range.startDate && range.endDate);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    setLoading(true);
    setError("");

    axiosInstance
      .get("/transactions/summary", {
        params: {
          period: "custom",
          startDate: range.startDate,
          endDate: range.endDate,
        },
      })
      .then(({ data }) => {
        if (!cancelled) setSummary(data);
      })
      .catch((err) => {
        if (!cancelled)
          setError(
            err.response?.data?.message || "Could not load your summary",
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [ready, range.startDate, range.endDate, refreshKey]);

  const handlePeriodChange = (next) => {
    if (next === period) return;
    if (next === "custom" && !customRange.startDate) {
      // Start the custom range from what is on screen now, but never in the future
      const today = todayISO();
      setCustomRange({
        startDate: range.startDate > today ? today : range.startDate,
        endDate: range.endDate > today ? today : range.endDate,
      });
    }
    setPeriod(next);
  };

  const handleAdded = () => setRefreshKey((k) => k + 1);

  const prefs = user?.preferences || {};
  const showInvestmentRow =
    prefs.committee || prefs.investments || summary?.investment > 0;
  const showLentRow = prefs.lending || summary?.lent > 0;
  const hasBreakdown = Boolean(showInvestmentRow || showLentRow);

  const savingsRate =
    summary && summary.income > 0
      ? Math.round(((summary.income - summary.outgoing) / summary.income) * 100)
      : 0;
  const negativeBalance = summary ? summary.balance < 0 : false;

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <VerifyEmailBanner />

        <div className="flex items-center justify-between gap-3 mb-5">
          <h1 className="font-serif text-xl sm:text-2xl text-text">Overview</h1>
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-1.5 bg-gold text-ink text-sm font-semibold px-4 py-2 rounded-lg hover:bg-gold/90 transition-colors"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M12 4v16m8-8H4"
              />
            </svg>
            Add
          </button>
        </div>

        <PeriodNavigator
          period={period}
          onPeriodChange={handlePeriodChange}
          range={range}
          canGoNext={canGoNext(period, anchor)}
          onPrev={() => setAnchor(shiftAnchor(period, anchor, -1))}
          onNext={() => setAnchor(shiftAnchor(period, anchor, 1))}
          onReset={() => setAnchor(todayISO())}
          customRange={customRange}
          onCustomApply={setCustomRange}
        />

        {error && (
          <div className="bg-rust/10 border border-rust/30 text-rust text-sm rounded-lg px-4 py-3 mt-5">
            {error}
          </div>
        )}

        <div className="mt-5 space-y-4">
          {!ready ? (
            <div className="bg-surface border border-border rounded-xl p-8 text-center text-dim text-sm">
              Pick a date range to see your numbers.
            </div>
          ) : !summary ? (
            <div className="bg-surface border border-border rounded-xl p-8">
              <Loader
                label="Loading your summary"
                fullScreen={false}
                size="sm"
              />
            </div>
          ) : (
            <div
              className={`space-y-4 transition-opacity ${loading ? "opacity-60" : "opacity-100"}`}
            >
              {/* Balance */}
              <div className="relative overflow-hidden bg-surface border border-border rounded-2xl p-5 sm:p-6">
                <div className="absolute -top-16 -right-16 w-48 h-48 bg-gold/10 rounded-full blur-3xl pointer-events-none" />
                <div className="relative">
                  <div className="text-muted text-xs mb-2">Balance</div>
                  <div
                    className={`font-serif text-3xl sm:text-4xl font-semibold ${
                      negativeBalance ? "text-rust" : "text-text"
                    }`}
                  >
                    {/* {negativeBalance ? "−" : ""} */}
                    {fmtWithSymbol(summary.balance)}
                  </div>
                  <div className="text-dim text-xs mt-2">
                    Income minus everything sent out
                  </div>
                </div>
              </div>

              {/* Income, sent out, savings rate */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="bg-surface border border-border rounded-xl p-4 min-w-0">
                  <div className="text-muted text-xs mb-2">Income</div>
                  <div className="font-serif text-lg sm:text-xl text-sage truncate">
                    + {fmtWithSymbol(summary.income)}
                  </div>
                </div>

                {hasBreakdown ? (
                  <button
                    type="button"
                    onClick={() => setExpanded((e) => !e)}
                    aria-expanded={expanded}
                    className="text-left bg-surface border border-border rounded-xl p-4 min-w-0 hover:border-gold/40 transition-colors"
                  >
                    <div className="flex items-center justify-between text-muted text-xs mb-2">
                      Sent out
                      <svg
                        className={`w-3.5 h-3.5 transition-transform ${expanded ? "rotate-180" : ""}`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 9l-7 7-7-7"
                        />
                      </svg>
                    </div>
                    <div className="font-serif text-lg sm:text-xl text-rust truncate">
                      − {fmtWithSymbol(summary.outgoing)}
                    </div>
                  </button>
                ) : (
                  <div className="bg-surface border border-border rounded-xl p-4 min-w-0">
                    <div className="text-muted text-xs mb-2">Sent out</div>
                    <div className="font-serif text-lg sm:text-xl text-rust truncate">
                      − {fmtWithSymbol(summary.outgoing)}
                    </div>
                  </div>
                )}

                <div className="col-span-2 sm:col-span-1 bg-surface border border-border rounded-xl p-4 min-w-0">
                  <div className="text-muted text-xs mb-2">Savings rate</div>
                  <div
                    className={`font-serif text-lg sm:text-xl ${
                      savingsRate < 0 ? "text-rust" : "text-gold"
                    }`}
                  >
                    {savingsRate}%
                  </div>
                  <div className="text-dim text-xs mt-1">of income kept</div>
                </div>
              </div>

              {/* What the sent-out amount is made of */}
              {hasBreakdown && expanded && (
                <div className="bg-surface border border-border rounded-xl p-4 sm:p-5 space-y-4">
                  <BreakdownRow
                    label="Spent (won't come back)"
                    value={summary.expense}
                    total={summary.outgoing}
                    barClass="bg-rust"
                    textClass="text-rust"
                    fmtWithSymbol={fmtWithSymbol}
                  />
                  {showInvestmentRow && (
                    <BreakdownRow
                      label="Committee and investments"
                      value={summary.investment}
                      total={summary.outgoing}
                      barClass="bg-gold"
                      textClass="text-gold"
                      fmtWithSymbol={fmtWithSymbol}
                    />
                  )}
                  {showLentRow && (
                    <BreakdownRow
                      label="Lent out"
                      value={summary.lent}
                      total={summary.outgoing}
                      barClass="bg-slate"
                      textClass="text-slate"
                      fmtWithSymbol={fmtWithSymbol}
                    />
                  )}
                </div>
              )}
            </div>
          )}

          <DashboardOverviewCharts
            period={period}
            range={range}
            refreshKey={refreshKey}
          />

          <RecentActivity
            refreshKey={refreshKey}
            onAdd={() => setShowForm(true)}
          />
        </div>
      </div>

      {showForm && (
        <TransactionForm
          onClose={() => setShowForm(false)}
          onSuccess={handleAdded}
        />
      )}
    </AppLayout>
  );
}
