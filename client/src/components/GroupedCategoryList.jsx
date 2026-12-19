import { useState, useEffect, useCallback, useRef } from "react";
import axiosInstance from "../api/axiosInstance";
import { TYPE_LABELS, TYPE_COLORS } from "../constants/categories";
import { useCurrency } from "../hooks/useCurrency";
import { formatDay } from "../utils/datePresets";
import TransactionRow from "./TransactionRow";

const TYPE_ORDER = ["expense", "income", "investment", "lent"];
const PAGE = 20;
const groupKey = (g) => `${g.type}|${g.category}`;

// "By category" view: every category with its total, and the entries inside it on tap.
export default function GroupedCategoryList({
  groups,
  baseParams,
  onEdit,
  onDelete,
}) {
  const { fmtWithSymbol } = useCurrency();
  const [openKeys, setOpenKeys] = useState([]);
  const [details, setDetails] = useState({});
  const version = useRef(0);

  const load = useCallback(
    async (group, page, append) => {
      const key = groupKey(group);
      const myVersion = version.current;
      setDetails((prev) => ({
        ...prev,
        [key]: { items: [], ...prev[key], loading: true, error: "" },
      }));
      try {
        const { data } = await axiosInstance.get("/transactions/search", {
          params: {
            ...baseParams,
            types: group.type,
            category: group.category,
            sort: "newest",
            page,
            limit: PAGE,
          },
        });
        if (myVersion !== version.current) return;
        setDetails((prev) => ({
          ...prev,
          [key]: {
            items: append
              ? [...(prev[key]?.items || []), ...data.items]
              : data.items,
            page: data.page,
            hasMore: data.hasMore,
            total: data.total,
            loading: false,
            error: "",
          },
        }));
      } catch (err) {
        if (myVersion !== version.current) return;
        setDetails((prev) => ({
          ...prev,
          [key]: {
            items: [],
            ...prev[key],
            loading: false,
            error: "Could not load these entries",
          },
        }));
      }
    },
    [baseParams],
  );

  // Filters or data changed: forget what was loaded and reload the groups that are open
  useEffect(() => {
    version.current += 1;
    setDetails({});
    groups
      .filter((g) => openKeys.includes(groupKey(g)))
      .forEach((g) => load(g, 1, false));
    // openKeys is read on purpose without being a trigger
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups, load]);

  const toggle = (group) => {
    const key = groupKey(group);
    const isOpen = openKeys.includes(key);
    setOpenKeys((prev) =>
      isOpen ? prev.filter((k) => k !== key) : [...prev, key],
    );
    if (!isOpen && !details[key]) load(group, 1, false);
  };

  const sections = TYPE_ORDER.map((type) => {
    const list = groups.filter((g) => g.type === type);
    return { type, list, total: list.reduce((sum, g) => sum + g.total, 0) };
  }).filter((s) => s.list.length > 0);

  return (
    <div className="space-y-8">
      {sections.map((section) => (
        <section key={section.type}>
          <div className="flex items-baseline justify-between gap-3 mb-3">
            <h2 className="font-serif text-base text-text">
              {TYPE_LABELS[section.type]}
            </h2>
            <span
              className="font-mono text-sm"
              style={{ color: TYPE_COLORS[section.type] }}
            >
              {fmtWithSymbol(section.total)}
            </span>
          </div>

          <div className="bg-surface border border-border rounded-lg divide-y divide-border/60">
            {section.list.map((group) => {
              const key = groupKey(group);
              const isOpen = openKeys.includes(key);
              const detail = details[key];
              const share = section.total
                ? Math.round((group.total / section.total) * 100)
                : 0;

              return (
                <div key={key}>
                  <button
                    type="button"
                    onClick={() => toggle(group)}
                    aria-expanded={isOpen}
                    className="w-full text-left px-4 py-3 hover:bg-ink/40 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <svg
                        className={`w-3.5 h-3.5 text-dim shrink-0 transition-transform ${isOpen ? "rotate-90" : ""}`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                      <div className="flex-1 min-w-0">
                        <div className="text-text text-sm font-medium truncate">
                          {group.category}
                        </div>
                        <div className="text-dim text-xs">
                          {group.count}{" "}
                          {group.count === 1 ? "entry" : "entries"}, last on{" "}
                          {formatDay(group.lastDate, {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono text-sm text-text">
                          {fmtWithSymbol(group.total)}
                        </div>
                        <div className="text-dim text-xs">
                          {share}% of {TYPE_LABELS[section.type].toLowerCase()}
                        </div>
                      </div>
                    </div>
                    <div className="h-1 bg-border rounded-full overflow-hidden mt-2.5 ml-6">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${share}%`,
                          background: TYPE_COLORS[section.type],
                        }}
                      />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-border/60 bg-ink/30 divide-y divide-border/40">
                      {detail?.error && (
                        <div className="px-4 py-3 text-rust text-xs">
                          {detail.error}
                        </div>
                      )}
                      {(detail?.items || []).map((t) => (
                        <TransactionRow
                          key={t._id}
                          t={t}
                          variant="grouped"
                          onEdit={onEdit}
                          onDelete={onDelete}
                        />
                      ))}
                      {detail?.loading && (
                        <div className="px-4 py-3 text-dim text-xs">
                          Loading...
                        </div>
                      )}
                      {detail?.hasMore && !detail.loading && (
                        <button
                          type="button"
                          onClick={() => load(group, detail.page + 1, true)}
                          className="w-full px-4 py-3 text-gold text-xs hover:bg-gold/5 transition-colors"
                        >
                          Show more ({detail.total - detail.items.length} left)
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
