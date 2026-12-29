import { PERIODS } from "../utils/periods";
import DateRangeButton from "./DateRangeButton";

const RESET_LABEL = {
  daily: "Back to today",
  weekly: "Back to this week",
  monthly: "Back to this month",
  yearly: "Back to this year",
};

function ArrowButton({ direction, onClick, disabled, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="w-10 h-10 shrink-0 flex items-center justify-center rounded-lg border border-border bg-surface
                 text-muted hover:text-gold hover:border-gold/40 transition-colors
                 disabled:opacity-30 disabled:hover:text-muted disabled:hover:border-border disabled:cursor-not-allowed"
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
          d={direction === "prev" ? "M15 19l-7-7 7-7" : "M9 5l7 7-7 7"}
        />
      </svg>
    </button>
  );
}

// Daily / Weekly / Monthly / Yearly / Custom, with arrows to step through time
export default function PeriodNavigator({
  period,
  onPeriodChange,
  range,
  canGoNext,
  onPrev,
  onNext,
  onReset,
  customRange,
  onCustomApply,
}) {
  const isCustom = period === "custom";

  return (
    <div className="space-y-3">
      <div
        role="tablist"
        aria-label="Time period"
        className="grid grid-cols-5 gap-1 bg-surface border border-border rounded-xl p-1"
      >
        {PERIODS.map((p) => (
          <button
            key={p.key}
            type="button"
            role="tab"
            aria-selected={period === p.key}
            onClick={() => onPeriodChange(p.key)}
            className={`rounded-lg py-2 text-[13px] sm:text-sm transition-colors ${
              period === p.key
                ? "bg-gold text-ink font-semibold"
                : "text-muted hover:text-text"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {isCustom ? (
        <div className="flex items-center justify-between gap-3">
          <div className="font-serif text-lg sm:text-xl text-text truncate">
            {range.label}
          </div>
          <DateRangeButton
            value={customRange}
            active={false}
            onApply={onCustomApply}
          />
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <ArrowButton
            direction="prev"
            onClick={onPrev}
            label="Previous period"
          />

          <div className="flex-1 min-w-0 text-center min-h-[2.75rem] flex flex-col justify-center">
            <div className="font-serif text-lg sm:text-xl text-text truncate">
              {range.label}
            </div>
            {range.isCurrent ? (
              <div className="text-dim text-xs truncate">{range.sublabel}</div>
            ) : (
              <button
                type="button"
                onClick={onReset}
                className="text-gold text-xs hover:underline self-center"
              >
                {RESET_LABEL[period]}
              </button>
            )}
          </div>

          <ArrowButton
            direction="next"
            onClick={onNext}
            disabled={!canGoNext}
            label="Next period"
          />
        </div>
      )}
    </div>
  );
}
