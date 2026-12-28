import { useState } from "react";
import axiosInstance from "../api/axiosInstance";
import { useAuth } from "../context/AuthContext";
import { TYPE_LABELS } from "../constants/categories";

// Adds a category, or renames one when `category` is passed. A category's type can't change.
export default function CategoryModal({ category, onClose, onSaved }) {
  const { user } = useAuth();
  const isEdit = Boolean(category);
  const prefs = user?.preferences || {};

  // Same rule as the Add Transaction form: only offer the types the user has switched on
  const types = ["expense", "income"];
  if (prefs.committee || prefs.investments) types.push("investment");
  if (prefs.lending) types.push("lent");

  const [type, setType] = useState(category?.type || "expense");
  const [name, setName] = useState(category?.name || "");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmed = name.trim();
    if (!trimmed) {
      setError("Enter a name for the category");
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEdit) {
        await axiosInstance.put(`/categories/${category._id}`, {
          name: trimmed,
        });
      } else {
        await axiosInstance.post("/categories", { name: trimmed, type });
      }
      onSaved(isEdit ? "renamed" : "added", trimmed);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save the category");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 px-4">
      <div className="bg-surface border border-border rounded-2xl w-full max-w-sm p-6 shadow-2xl shadow-black/40 max-h-[90vh] overflow-y-auto overscroll-contain">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-serif text-xl text-text">
            {isEdit ? "Rename category" : "Add category"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-dim hover:text-text text-xl leading-none"
          >
            ×
          </button>
        </div>

        {error && (
          <div className="bg-rust/10 border border-rust/30 text-rust text-sm rounded-lg px-4 py-3 mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <div className="text-muted text-xs mb-2 tracking-wide">Type</div>
            {isEdit ? (
              <div className="text-text text-sm">
                {TYPE_LABELS[category.type]}
              </div>
            ) : (
              <div
                className="grid gap-1.5"
                style={{
                  gridTemplateColumns: `repeat(${types.length}, minmax(0, 1fr))`,
                }}
              >
                {types.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={`text-xs py-2 rounded-lg border transition-colors ${
                      type === t
                        ? "bg-gold text-ink border-gold font-semibold"
                        : "bg-ink text-muted border-border hover:border-gold/40"
                    }`}
                  >
                    {TYPE_LABELS[t]}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mb-6">
            <label className="block text-muted text-xs mb-2 tracking-wide">
              Name
            </label>
            <input
              type="text"
              autoFocus={!isEdit}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={50}
              placeholder="e.g. Pet expenses"
              className="w-full bg-ink border border-border rounded-lg px-4 py-2.5 text-text text-sm
                         placeholder:text-dim focus:outline-none focus:border-gold/50 focus:ring-1 focus:ring-gold/30"
            />
            {isEdit && (
              <p className="text-dim text-xs mt-2">
                Every transaction in this category will use the new name.
              </p>
            )}
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 border border-border text-text text-sm rounded-lg py-2.5 hover:border-gold/40 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 bg-gold text-ink font-semibold text-sm rounded-lg py-2.5
                         hover:bg-gold/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? "Saving..." : isEdit ? "Save" : "Add"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
