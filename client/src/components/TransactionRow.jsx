import { TYPE_LABELS, TYPE_COLORS } from "../constants/categories";
import { useCurrency } from "../hooks/useCurrency";
import { formatDay } from "../utils/datePresets";

// One transaction. "list" leads with the category (date headings sit above it),
// "grouped" leads with the date (the category is already the group title).
export default function TransactionRow({
  t,
  variant = "list",
  onEdit,
  onDelete,
}) {
  const { fmtWithSymbol } = useCurrency();
  const grouped = variant === "grouped";

  const title = grouped
    ? formatDay(t.date, { day: "2-digit", month: "short", year: "numeric" })
    : t.category;
  const subtitle =
    t.personName || t.description || (grouped ? "No description" : "—");

  const sign = t.type === "income" ? "+" : "−";
  const amountColor = t.type === "income" ? "text-sage" : "text-text";

  const badge = !grouped && (
    <span
      className="text-[10px] px-2 py-0.5 rounded-full border shrink-0"
      style={{ color: TYPE_COLORS[t.type], borderColor: TYPE_COLORS[t.type] }}
    >
      {TYPE_LABELS[t.type]}
    </span>
  );

  const amount = (
    <span className={`font-mono text-sm ${amountColor}`}>
      {sign} {fmtWithSymbol(t.amount)}
    </span>
  );

  return (
    <div className="px-4 py-3 group">
      <div className="flex items-start justify-between gap-2 mb-1.5 sm:mb-0">
        <div className="flex-1 min-w-0">
          <div className="text-text text-sm font-medium truncate">{title}</div>
          <div className="text-dim text-xs truncate">{subtitle}</div>
        </div>

        {/* Wider screens: everything on one line, actions appear on hover */}
        <div className="hidden sm:flex items-center gap-4 shrink-0">
          {badge}
          <div className="w-28 text-right">{amount}</div>
          <button
            type="button"
            onClick={() => onEdit(t)}
            className="text-dim hover:text-gold text-xs opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => onDelete(t)}
            className="text-dim hover:text-rust text-xs opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
          >
            Delete
          </button>
        </div>
      </div>

      {/* Phones: amount and actions on a second line, always visible (no hover on touch) */}
      <div className="flex sm:hidden items-center justify-between">
        <div className="flex items-center gap-2">
          {badge}
          {amount}
        </div>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => onEdit(t)}
            className="text-dim text-xs"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => onDelete(t)}
            className="text-dim text-xs"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
