import { useState, useEffect, useCallback } from "react";
import axiosInstance from "../api/axiosInstance";
import AppLayout from "../components/AppLayout";
import Loader from "../components/Loader";
import ConfirmDialog from "../components/ConfirmDialog";
import CategoryModal from "../components/CategoryModal";
import { TYPE_LABELS, TYPE_COLORS } from "../constants/categories";

const TYPE_ORDER = ["expense", "income", "investment", "lent"];

// Where a deleted category's transactions end up. Matches the backend.
const FALLBACK = {
  income: "Other Income",
  expense: "Other",
  investment: "Other Investment",
  lent: "Lending",
};

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [modal, setModal] = useState(null); // null, { category: null } to add, { category } to rename
  const [confirming, setConfirming] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await axiosInstance.get("/categories", {
        params: { usage: 1 },
      });
      setCategories(data);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load your categories");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaved = (action, name) => {
    setNotice(
      action === "renamed"
        ? `Renamed to "${name}". Your transactions, recurring rules and budget use the new name.`
        : `Added "${name}".`,
    );
    load();
  };

  const handleDelete = async () => {
    const target = confirming;
    setDeleting(true);
    setError("");
    try {
      const { data } = await axiosInstance.delete(`/categories/${target._id}`);
      setNotice(
        data.moved > 0
          ? `Deleted "${target.name}". ${data.moved} ${data.moved === 1 ? "transaction was" : "transactions were"} moved to "${data.movedTo}".`
          : `Deleted "${target.name}".`,
      );
      setConfirming(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete the category");
      setConfirming(null);
    } finally {
      setDeleting(false);
    }
  };

  const deleteMessage = (category) => {
    const n = category.transactionCount;
    const lines = [];
    if (n > 0) {
      lines.push(
        `${n} ${n === 1 ? "transaction uses" : "transactions use"} this category. ${
          n === 1 ? "It" : "They"
        } will move to "${FALLBACK[category.type]}", so nothing is lost.`,
      );
    } else {
      lines.push("No transactions use this category.");
    }
    if (category.type === "expense")
      lines.push("Its budget, if you set one, will be removed.");
    return lines.join(" ");
  };

  const sections = TYPE_ORDER.map((type) => ({
    type,
    list: categories.filter((c) => c.type === type),
  })).filter((s) => s.list.length > 0);

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="flex items-start justify-between gap-3 mb-2">
          <h1 className="font-serif text-xl sm:text-2xl text-text">
            Categories
          </h1>
          <button
            type="button"
            onClick={() => setModal({ category: null })}
            className="shrink-0 bg-gold text-ink text-sm font-semibold px-4 py-2 rounded-lg hover:bg-gold/90 transition-colors"
          >
            Add category
          </button>
        </div>
        <p className="text-dim text-sm mb-6 max-w-prose">
          These are the categories you created. The built-in ones, like Food or
          Salary, can't be renamed or removed.
        </p>

        {notice && (
          <div className="flex items-start justify-between gap-3 bg-sage/10 border border-sage/30 text-sage text-sm rounded-lg px-4 py-3 mb-5">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice("")}
              aria-label="Dismiss"
              className="text-sage/70 hover:text-sage leading-none"
            >
              ×
            </button>
          </div>
        )}

        {error && (
          <div className="bg-rust/10 border border-rust/30 text-rust text-sm rounded-lg px-4 py-3 mb-5">
            {error}
          </div>
        )}

        {loading ? (
          <Loader label="Loading categories" fullScreen={false} />
        ) : sections.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-text text-sm mb-1">
              You haven't added any categories yet
            </div>
            <div className="text-dim text-sm mb-4">
              Add one for something the built-in list doesn't cover, like pets
              or gym.
            </div>
            <button
              type="button"
              onClick={() => setModal({ category: null })}
              className="text-gold text-sm hover:underline"
            >
              Add your first category
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {sections.map((section) => (
              <section key={section.type}>
                <div className="flex items-center gap-2 mb-3">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ background: TYPE_COLORS[section.type] }}
                  />
                  <h2 className="font-serif text-base text-text">
                    {TYPE_LABELS[section.type]}
                  </h2>
                </div>

                <div className="bg-surface border border-border rounded-lg divide-y divide-border/60">
                  {section.list.map((category) => (
                    <div
                      key={category._id}
                      className="flex items-center justify-between gap-3 px-4 py-3 group"
                    >
                      <div className="min-w-0">
                        <div className="text-text text-sm font-medium truncate">
                          {category.name}
                        </div>
                        <div className="text-dim text-xs">
                          {category.transactionCount === 0
                            ? "Not used yet"
                            : `${category.transactionCount} ${
                                category.transactionCount === 1
                                  ? "transaction"
                                  : "transactions"
                              }`}
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <button
                          type="button"
                          onClick={() => setModal({ category })}
                          className="text-dim hover:text-gold text-xs sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirming(category)}
                          className="text-dim hover:text-rust text-xs sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {modal && (
        <CategoryModal
          category={modal.category}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}

      {confirming && (
        <ConfirmDialog
          title={`Delete "${confirming.name}"?`}
          message={deleteMessage(confirming)}
          onConfirm={handleDelete}
          onCancel={() => setConfirming(null)}
          isLoading={deleting}
        />
      )}
    </AppLayout>
  );
}
