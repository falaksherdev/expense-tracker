import { useState, useRef, useEffect } from "react";
import Calendar from "./Calendar";
import { formatDay } from "../utils/datePresets";

// A labelled date button that opens the themed calendar. Value is "YYYY-MM-DD" or "".
export default function DateField({
  label,
  value,
  onChange,
  allowFuture = true,
  clearable = false,
  disabled = false,
  placeholder = "Select a date",
}) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target))
        setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <div className="relative" ref={wrapperRef}>
      {label && (
        <label className="block text-muted text-xs mb-2 tracking-wide">
          {label}
        </label>
      )}

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((o) => !o)}
          className="flex-1 text-left bg-ink border border-border rounded-lg px-4 py-2.5 text-sm
                     focus:outline-none focus:border-gold/50 disabled:opacity-50"
        >
          {value ? (
            <span className="text-text">
              {formatDay(value, {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            </span>
          ) : (
            <span className="text-dim">{placeholder}</span>
          )}
        </button>

        {clearable && value && !disabled && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="text-dim hover:text-text text-xs"
          >
            Clear
          </button>
        )}
      </div>

      {open && (
        <div className="absolute top-full left-0 mt-2 z-30 bg-surface border border-border rounded-xl shadow-2xl shadow-black/40 p-4 w-72">
          <Calendar
            startDate={value}
            endDate={value}
            onSelect={(range) => {
              onChange(range.startDate);
              setOpen(false);
            }}
            mode="single"
            allowFuture={allowFuture}
          />
        </div>
      )}
    </div>
  );
}
