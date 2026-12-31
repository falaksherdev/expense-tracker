import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import axiosInstance from "../api/axiosInstance";
import Loader from "./Loader";
import { useCurrency } from "../hooks/useCurrency";
import { TYPE_LABELS, TYPE_COLORS } from "../constants/categories";
import { toISO, todayISO } from "../utils/periods";

// One small icon per transaction type
const ICON_PATH = {
  income: "M19 14l-7 7m0 0l-7-7m7 7V3",
  expense: "M5 10l7-7m0 0l7 7m-7-7v18",
  investment: "M13 7h8m0 0v8m0-8l-8 8-4-4-6 6",
  lent: "M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4",
};

// "Today", "Yesterday", or the date. Transactions are stored as UTC midnight,
// so the first 10 characters of the saved date are the day the user picked.
function dayLabel(savedDate) {
  const day = savedDate.slice(0, 10);
  const now = new Date();
  if (day === todayISO()) return "Today";
  if (
    day ===
    toISO(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
  )
    return "Yesterday";
  return new Date(savedDate).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export default function RecentActivity({ refreshKey = 0, onAdd }) {
  const { fmtWithSymbol } = useCurrency();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    axiosInstance
      .get("/transactions/search", { params: { limit: 8, sort: "newest" } })
      .then(({ data }) => {
        if (!cancelled) {
          setItems(data.items);
          setError("");
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not load your latest transactions");
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  // Group the latest entries under their day
  const sections = useMemo(() => {
    const map = new Map();
    (items || []).forEach((t) => {
      const label = dayLabel(t.date);
      if (!map.has(label)) map.set(label, []);
      map.get(label).push(t);
    });
    return [...map.entries()];
  }, [items]);

  return (
    <div className="bg-surface border border-border rounded-xl p-4 sm:p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="font-serif text-base text-text">Recent activity</div>
          <div className="text-dim text-xs">Your latest transactions</div>
        </div>
        <Link
          to="/transactions"
          className="text-gold text-xs sm:text-sm hover:underline shrink-0"
        >
          View all
        </Link>
      </div>

      {error ? (
        <div className="text-rust text-sm py-6 text-center">{error}</div>
      ) : items === null ? (
        <Loader label="Loading activity" fullScreen={false} size="sm" />
      ) : items.length === 0 ? (
        <div className="text-center py-8">
          <div className="text-text text-sm mb-1">No transactions yet</div>
          <div className="text-dim text-sm mb-4">
            Add your first one and it will show up here.
          </div>
          {onAdd && (
            <button
              type="button"
              onClick={onAdd}
              className="bg-gold text-ink text-sm font-semibold px-4 py-2 rounded-lg hover:bg-gold/90 transition-colors"
            >
              Add a transaction
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {sections.map(([label, list]) => (
            <div key={label}>
              <div className="text-dim text-xs mb-1">{label}</div>
              <div className="divide-y divide-border/60">
                {list.map((t) => {
                  const color = TYPE_COLORS[t.type];
                  const incoming = t.type === "income";
                  return (
                    <div key={t._id} className="flex items-center gap-3 py-3">
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                        style={{ background: `${color}1A`, color }}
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
                            strokeWidth={2}
                            d={ICON_PATH[t.type]}
                          />
                        </svg>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="text-text text-sm font-medium truncate">
                          {t.category}
                        </div>
                        <div className="text-dim text-xs truncate">
                          {t.personName || t.description || TYPE_LABELS[t.type]}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className={`font-mono text-sm ${incoming ? "text-sage" : "text-text"}`}
                        >
                          {incoming ? "+" : "−"} {fmtWithSymbol(t.amount)}
                        </div>
                        <div className="text-xs" style={{ color }}>
                          {TYPE_LABELS[t.type]}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
