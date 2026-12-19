import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import axiosInstance from "../api/axiosInstance";
import AppLayout from "../components/AppLayout";
import Loader from "../components/Loader";
import CategoryDropdown from "../components/CategoryDropdown";
import DateRangeButton from "../components/DateRangeButton";
import TransactionForm from "../components/TransactionForm";
import ConfirmDialog from "../components/ConfirmDialog";
import TransactionRow from "../components/TransactionRow";
import GroupedCategoryList from "../components/GroupedCategoryList";
import { useCurrency } from "../hooks/useCurrency";
import { TYPE_LABELS, DEFAULT_CATEGORIES } from "../constants/categories";
import {
  PRESETS,
  rangeForPreset,
  formatDay,
  todayISO,
} from "../utils/datePresets";

const PAGE_SIZE = 20;
const TYPE_FILTERS = ["income", "expense", "investment", "lent"];
const SORT_OPTIONS = [
  { key: "newest", label: "Newest" },
  { key: "oldest", label: "Oldest" },
  { key: "highest", label: "Highest" },
  { key: "lowest", label: "Lowest" },
];

function useDebounced(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

// Drops empty values so they never reach the URL
const cleanParams = (params) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, v]) => v !== "" && v !== undefined && v !== null,
    ),
  );

const chipClass = (active) =>
  `text-xs px-3 py-1.5 rounded-full border transition-colors ${
    active
      ? "bg-gold text-ink border-gold font-semibold"
      : "bg-surface text-muted border-border hover:border-gold/40"
  }`;

const inputClass =
  "w-full bg-ink border border-border rounded-lg px-3 py-2 text-text text-sm placeholder:text-dim " +
  "focus:outline-none focus:border-gold/50 focus:ring-1 focus:ring-gold/30";

export default function AllTransactions() {
  const { fmtWithSymbol } = useCurrency();

  // Filters
  const [search, setSearch] = useState("");
  const [preset, setPreset] = useState("all");
  const [range, setRange] = useState({ startDate: "", endDate: "" });
  const [types, setTypes] = useState([]);
  const [category, setCategory] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [sort, setSort] = useState("newest");
  const [view, setView] = useState("list");
  const [showMore, setShowMore] = useState(false);

  // Results
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [totals, setTotals] = useState(null);
  const [groups, setGroups] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  // Edit, delete, export
  const [customCategories, setCustomCategories] = useState([]);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [confirmingTransaction, setConfirmingTransaction] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [exporting, setExporting] = useState(false);

  const debouncedSearch = useDebounced(search);
  const debouncedMin = useDebounced(minAmount);
  const debouncedMax = useDebounced(maxAmount);

  // Filters shared by every view
  const baseParams = useMemo(
    () =>
      cleanParams({
        q: debouncedSearch.trim(),
        startDate: range.startDate,
        endDate: range.endDate,
        minAmount: debouncedMin,
        maxAmount: debouncedMax,
      }),
    [debouncedSearch, range, debouncedMin, debouncedMax],
  );
  const groupedParams = useMemo(
    () => cleanParams({ ...baseParams, types: types.join(","), category }),
    [baseParams, types, category],
  );
  const listParams = useMemo(
    () => ({ ...groupedParams, sort }),
    [groupedParams, sort],
  );

  // Ignore a response that arrives after a newer request was already sent
  const listRequest = useRef(0);
  const groupRequest = useRef(0);

  const fetchList = useCallback(
    async (pageToLoad, append) => {
      const id = ++listRequest.current;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError("");
      try {
        const { data } = await axiosInstance.get("/transactions/search", {
          params: { ...listParams, page: pageToLoad, limit: PAGE_SIZE },
        });
        if (id !== listRequest.current) return;
        setItems((prev) => (append ? [...prev, ...data.items] : data.items));
        setPage(data.page);
        setTotal(data.total);
        setHasMore(data.hasMore);
        setTotals(data.totals);
      } catch (err) {
        if (id === listRequest.current) {
          setError(
            err.response?.data?.message || "Could not load transactions",
          );
        }
      } finally {
        if (id === listRequest.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [listParams],
  );

  const fetchGroups = useCallback(async () => {
    const id = ++groupRequest.current;
    setLoading(true);
    setError("");
    try {
      const { data } = await axiosInstance.get("/transactions/grouped", {
        params: groupedParams,
      });
      if (id !== groupRequest.current) return;
      setGroups(data.groups);
    } catch (err) {
      if (id === groupRequest.current) {
        setError(err.response?.data?.message || "Could not load transactions");
      }
    } finally {
      if (id === groupRequest.current) setLoading(false);
    }
  }, [groupedParams]);

  useEffect(() => {
    if (view === "list") fetchList(1, false);
  }, [view, fetchList]);

  useEffect(() => {
    if (view === "grouped") fetchGroups();
  }, [view, fetchGroups]);

  useEffect(() => {
    axiosInstance
      .get("/categories")
      .then(({ data }) => setCustomCategories(data))
      .catch(() => {});
  }, []);

  const refresh = () => {
    if (view === "list") fetchList(1, false);
    else fetchGroups();
  };

  // Category dropdown: built-in plus custom, limited to the chosen types
  const categoryOptions = useMemo(() => {
    const active = types.length ? types : TYPE_FILTERS;
    const names = [];
    active.forEach((t) =>
      (DEFAULT_CATEGORIES[t] || []).forEach((n) => names.push(n)),
    );
    customCategories
      .filter((c) => active.includes(c.type))
      .forEach((c) => names.push(c.name));
    return ["All categories", ...new Set(names)];
  }, [types, customCategories]);

  const toggleType = (type) => {
    const next = types.includes(type)
      ? types.filter((t) => t !== type)
      : [...types, type];
    setTypes(next);
    // A category that doesn't belong to the new types would only return nothing
    const active = next.length ? next : TYPE_FILTERS;
    const stillValid =
      !category ||
      active.some((t) => (DEFAULT_CATEGORIES[t] || []).includes(category)) ||
      customCategories.some(
        (c) => active.includes(c.type) && c.name === category,
      );
    if (!stillValid) setCategory("");
  };

  const choosePreset = (key) => {
    setPreset(key);
    setRange(rangeForPreset(key));
  };

  const clearAll = () => {
    setSearch("");
    setPreset("all");
    setRange({ startDate: "", endDate: "" });
    setTypes([]);
    setCategory("");
    setMinAmount("");
    setMaxAmount("");
  };

  // Chips that show what is currently filtered
  const activeChips = [];
  if (search.trim())
    activeChips.push({
      key: "q",
      label: `"${search.trim()}"`,
      remove: () => setSearch(""),
    });
  if (preset !== "all") {
    const label =
      preset === "custom"
        ? `${formatDay(range.startDate)} to ${formatDay(range.endDate)}`
        : PRESETS.find((p) => p.key === preset)?.label;
    activeChips.push({ key: "date", label, remove: () => choosePreset("all") });
  }
  types.forEach((t) =>
    activeChips.push({
      key: `t-${t}`,
      label: TYPE_LABELS[t],
      remove: () => toggleType(t),
    }),
  );
  if (category)
    activeChips.push({
      key: "cat",
      label: category,
      remove: () => setCategory(""),
    });
  if (minAmount || maxAmount) {
    activeChips.push({
      key: "amt",
      label: `${minAmount ? fmtWithSymbol(minAmount) : "Any"} to ${maxAmount ? fmtWithSymbol(maxAmount) : "Any"}`,
      remove: () => {
        setMinAmount("");
        setMaxAmount("");
      },
    });
  }
  const advancedCount =
    types.length + (category ? 1 : 0) + (minAmount || maxAmount ? 1 : 0);

  // Totals strip: from the page of results in list view, from the groups in category view
  const summary = useMemo(() => {
    if (view === "grouped") {
      if (!groups) return null;
      const t = { income: 0, expense: 0, investment: 0, lent: 0 };
      let count = 0;
      groups.forEach((g) => {
        t[g.type] += g.total;
        count += g.count;
      });
      const outgoing = t.expense + t.investment + t.lent;
      return { income: t.income, outgoing, net: t.income - outgoing, count };
    }
    if (!totals) return null;
    return {
      income: totals.income,
      outgoing: totals.outgoing,
      net: totals.net,
      count: total,
    };
  }, [view, groups, totals, total]);

  // Date headings only make sense when the list is in date order
  const sections = useMemo(() => {
    if (sort !== "newest" && sort !== "oldest") return [{ label: null, items }];
    const map = new Map();
    items.forEach((t) => {
      const label = formatDay(t.date, {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      if (!map.has(label)) map.set(label, []);
      map.get(label).push(t);
    });
    return [...map.entries()].map(([label, list]) => ({ label, items: list }));
  }, [items, sort]);

  const handleDeleteClick = (transaction) =>
    setConfirmingTransaction(transaction);

  const handleConfirmDelete = async () => {
    const id = confirmingTransaction._id;
    setDeletingId(id);
    try {
      await axiosInstance.delete(`/transactions/${id}`);
      setConfirmingTransaction(null);
      refresh();
    } catch (err) {
      setError("Could not delete transaction");
      setConfirmingTransaction(null);
    } finally {
      setDeletingId(null);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    setError("");
    try {
      const { data } = await axiosInstance.get("/transactions/export", {
        params: listParams,
        responseType: "blob",
      });
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `moneymov-transactions-${todayISO()}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError("Could not export your transactions");
    } finally {
      setExporting(false);
    }
  };

  const isEmpty =
    view === "list" ? items.length === 0 : !groups || groups.length === 0;

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="flex items-center justify-between gap-3 mb-5">
          <h1 className="font-serif text-xl sm:text-2xl text-text">
            All transactions
          </h1>
          <button
            type="button"
            onClick={exportCsv}
            disabled={exporting}
            className="text-xs sm:text-sm text-muted border border-border rounded-lg px-3 py-1.5
                       hover:border-gold/40 hover:text-gold transition-colors disabled:opacity-50"
          >
            {exporting ? "Exporting..." : "Export CSV"}
          </button>
        </div>

        {/* Search and more filters */}
        <div className="flex gap-2 mb-3">
          <div className="relative flex-1">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dim pointer-events-none"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 100-15 7.5 7.5 0 000 15z"
              />
            </svg>
            <input
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search category, note or person"
              className={`${inputClass} pl-9`}
            />
          </div>
          <button
            type="button"
            onClick={() => setShowMore((s) => !s)}
            aria-expanded={showMore}
            className={`shrink-0 text-sm px-3.5 rounded-lg border transition-colors ${
              showMore || advancedCount > 0
                ? "border-gold/50 text-gold"
                : "border-border text-muted hover:border-gold/40"
            }`}
          >
            Filters{advancedCount > 0 ? ` (${advancedCount})` : ""}
          </button>
        </div>

        {/* Period */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => choosePreset(p.key)}
              className={chipClass(preset === p.key)}
            >
              {p.label}
            </button>
          ))}
          <DateRangeButton
            value={range}
            active={preset === "custom"}
            onApply={(r) => {
              setPreset("custom");
              setRange(r);
            }}
          />
        </div>

        {showMore && (
          <div className="bg-surface border border-border rounded-lg p-4 mb-3 space-y-4">
            <div>
              <div className="text-muted text-xs mb-2">Type</div>
              <div className="flex flex-wrap gap-1.5">
                {TYPE_FILTERS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleType(t)}
                    className={chipClass(types.includes(t))}
                  >
                    {TYPE_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="text-muted text-xs mb-2">Category</div>
                <CategoryDropdown
                  options={categoryOptions}
                  value={category || "All categories"}
                  onChange={(v) => setCategory(v === "All categories" ? "" : v)}
                  onAddNew={() => {}}
                  allowAddNew={false}
                />
              </div>

              <div>
                <div className="text-muted text-xs mb-2">Amount</div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    value={minAmount}
                    onChange={(e) => setMinAmount(e.target.value)}
                    onWheel={(e) => e.target.blur()}
                    placeholder="Min"
                    className={`${inputClass} font-mono`}
                  />
                  <span className="text-dim text-xs">to</span>
                  <input
                    type="number"
                    min="0"
                    value={maxAmount}
                    onChange={(e) => setMaxAmount(e.target.value)}
                    onWheel={(e) => e.target.blur()}
                    placeholder="Max"
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>
            </div>

            {view === "list" && (
              <div>
                <div className="text-muted text-xs mb-2">Sort by</div>
                <div className="flex flex-wrap gap-1.5">
                  {SORT_OPTIONS.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setSort(s.key)}
                      className={chipClass(sort === s.key)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 mb-3">
            {activeChips.map((chip) => (
              <span
                key={chip.key}
                className="inline-flex items-center gap-1.5 text-xs text-text bg-ink border border-border rounded-full pl-3 pr-1.5 py-1"
              >
                {chip.label}
                <button
                  type="button"
                  onClick={chip.remove}
                  aria-label={`Remove filter ${chip.label}`}
                  className="w-4 h-4 flex items-center justify-center rounded-full text-dim hover:text-text hover:bg-border"
                >
                  ×
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={clearAll}
              className="text-xs text-gold hover:underline ml-1"
            >
              Clear all
            </button>
          </div>
        )}

        {/* Totals for what is currently shown */}
        {summary && (
          <div className="grid grid-cols-3 gap-px bg-border rounded-lg overflow-hidden mb-5">
            <div className="bg-surface px-3 sm:px-4 py-3 min-w-0">
              <div className="text-muted text-[11px] sm:text-xs mb-1">
                Income
              </div>
              <div className="font-serif text-sm sm:text-lg text-sage truncate">
                {fmtWithSymbol(summary.income)}
              </div>
            </div>
            <div className="bg-surface px-3 sm:px-4 py-3 min-w-0">
              <div className="text-muted text-[11px] sm:text-xs mb-1">
                Sent out
              </div>
              <div className="font-serif text-sm sm:text-lg text-rust truncate">
                {fmtWithSymbol(summary.outgoing)}
              </div>
            </div>
            <div className="bg-surface px-3 sm:px-4 py-3 min-w-0">
              <div className="text-muted text-[11px] sm:text-xs mb-1">Net</div>
              <div
                className={`font-serif text-sm sm:text-lg truncate ${summary.net < 0 ? "text-rust" : "text-text"}`}
              >
                {summary.net < 0 ? "−" : ""}
                {fmtWithSymbol(summary.net)}
              </div>
            </div>
          </div>
        )}

        {/* View switch */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="inline-flex border border-border rounded-lg overflow-hidden">
            {[
              { key: "list", label: "List" },
              { key: "grouped", label: "By category" },
            ].map((v) => (
              <button
                key={v.key}
                type="button"
                onClick={() => setView(v.key)}
                className={`text-xs sm:text-sm px-3.5 py-1.5 transition-colors ${
                  view === v.key
                    ? "bg-gold/10 text-gold"
                    : "text-muted hover:text-text"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
          {summary && (
            <div className="text-dim text-xs">
              {view === "list" && items.length < total
                ? `Showing ${items.length} of ${total}`
                : `${summary.count} ${summary.count === 1 ? "entry" : "entries"}`}
            </div>
          )}
        </div>

        {error && (
          <div className="bg-rust/10 border border-rust/30 text-rust text-sm rounded-lg px-4 py-3 mb-5">
            {error}
          </div>
        )}

        {loading && isEmpty ? (
          <Loader label="Loading transactions" fullScreen={false} />
        ) : isEmpty ? (
          <div className="text-center py-16">
            <div className="text-dim text-sm mb-3">
              {activeChips.length > 0
                ? "No transactions match these filters."
                : "No transactions yet."}
            </div>
            {activeChips.length > 0 && (
              <button
                type="button"
                onClick={clearAll}
                className="text-gold text-sm hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : view === "list" ? (
          <div className="space-y-6">
            {sections.map((section, i) => (
              <div key={section.label || i}>
                {section.label && (
                  <div className="text-dim text-xs tracking-wide mb-2">
                    {section.label}
                  </div>
                )}
                <div className="bg-surface border border-border rounded-lg divide-y divide-border/60">
                  {section.items.map((t) => (
                    <TransactionRow
                      key={t._id}
                      t={t}
                      onEdit={setEditingTransaction}
                      onDelete={handleDeleteClick}
                    />
                  ))}
                </div>
              </div>
            ))}

            {hasMore && (
              <button
                type="button"
                onClick={() => fetchList(page + 1, true)}
                disabled={loadingMore}
                className="w-full text-sm text-gold border border-border rounded-lg py-2.5
                           hover:border-gold/40 transition-colors disabled:opacity-50"
              >
                {loadingMore
                  ? "Loading..."
                  : `Show more (${total - items.length} left)`}
              </button>
            )}
          </div>
        ) : (
          <div
            className={
              loading ? "opacity-60 transition-opacity" : "transition-opacity"
            }
          >
            <GroupedCategoryList
              groups={groups}
              baseParams={baseParams}
              onEdit={setEditingTransaction}
              onDelete={handleDeleteClick}
            />
          </div>
        )}
      </div>

      {editingTransaction && (
        <TransactionForm
          existingTransaction={editingTransaction}
          onClose={() => setEditingTransaction(null)}
          onSuccess={() => {
            setEditingTransaction(null);
            refresh();
          }}
        />
      )}

      {confirmingTransaction && (
        <ConfirmDialog
          title="Delete this transaction?"
          message={`This will permanently delete "${confirmingTransaction.category}" (${fmtWithSymbol(
            confirmingTransaction.amount,
          )}). This can't be undone.`}
          onConfirm={handleConfirmDelete}
          onCancel={() => setConfirmingTransaction(null)}
          isLoading={deletingId === confirmingTransaction._id}
        />
      )}
    </AppLayout>
  );
}
