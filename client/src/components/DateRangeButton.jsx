import { useState, useRef, useEffect } from "react";
import Calendar from "./Calendar";
import { formatDay } from "../utils/datePresets";

const POPUP_WIDTH = 320;

// A chip that opens a range calendar. Bottom sheet on phones (428px and below),
// a popup next to the chip on wider screens.
export default function DateRangeButton({ value, active, onApply }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [alignLeft, setAlignLeft] = useState(true);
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

  const openPicker = () => {
    setDraft(value);
    if (wrapperRef.current) {
      const rect = wrapperRef.current.getBoundingClientRect();
      setAlignLeft(rect.left + POPUP_WIDTH <= window.innerWidth - 12);
    }
    setOpen(true);
  };

  const hasDraft = draft.startDate && draft.endDate;
  const label =
    active && value.startDate && value.endDate
      ? `${formatDay(value.startDate)} to ${formatDay(value.endDate)}`
      : "Custom range";

  return (
    <div className="relative" ref={wrapperRef}>
      <button
        type="button"
        onClick={openPicker}
        className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
          active
            ? "bg-gold text-ink border-gold font-semibold"
            : "bg-surface text-muted border-border hover:border-gold/40"
        }`}
      >
        {label}
      </button>

      {open && (
        <>
          <div
            className="min-[429px]:hidden fixed inset-0 z-[60] bg-black/50 touch-none"
            onClick={() => setOpen(false)}
          />

          <div
            className={`bg-surface border-border p-4
              max-[428px]:fixed max-[428px]:inset-x-0 max-[428px]:bottom-0 max-[428px]:z-[61]
              max-[428px]:mx-auto max-[428px]:w-full max-[428px]:max-w-sm
              max-[428px]:rounded-t-2xl max-[428px]:border-t
              max-[428px]:pb-[calc(1rem+env(safe-area-inset-bottom))]
              max-[428px]:shadow-2xl max-[428px]:shadow-black/50
              min-[429px]:absolute min-[429px]:top-full min-[429px]:mt-2 min-[429px]:z-20
              min-[429px]:w-80 min-[429px]:rounded-xl min-[429px]:border
              min-[429px]:shadow-2xl min-[429px]:shadow-black/40
              ${alignLeft ? "min-[429px]:left-0" : "min-[429px]:right-0"}`}
          >
            <div className="min-[429px]:hidden flex justify-center mb-3">
              <span className="h-1 w-10 rounded-full bg-border" />
            </div>

            <div className="text-muted text-xs mb-3">
              {!draft.startDate
                ? "Select the first day"
                : !draft.endDate
                  ? "Select the last day"
                  : "Range selected"}
            </div>

            <Calendar
              startDate={draft.startDate}
              endDate={draft.endDate}
              onSelect={setDraft}
              mode="range"
            />

            <button
              type="button"
              disabled={!hasDraft}
              onClick={() => {
                onApply(draft);
                setOpen(false);
              }}
              className="w-full mt-4 bg-gold text-ink text-sm font-semibold rounded-lg py-2
                         hover:bg-gold/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Apply
            </button>
          </div>
        </>
      )}
    </div>
  );
}
