const mongoose = require("mongoose");
const Budget = require("../models/Budget");
const Transaction = require("../models/Transaction");

const MAX_BUDGETS = 50;
const MAX_LIMIT = 1_000_000_000;

// "2026-09" -> the first of that month up to (not including) the first of the next.
// Falls back to the current month when the value is missing or wrong.
function monthBounds(monthParam) {
  const match =
    typeof monthParam === "string"
      ? /^(\d{4})-(\d{2})$/.exec(monthParam)
      : null;
  let year;
  let month;
  if (match && Number(match[2]) >= 1 && Number(match[2]) <= 12) {
    year = Number(match[1]);
    month = Number(match[2]) - 1;
  } else {
    const now = new Date();
    year = now.getUTCFullYear();
    month = now.getUTCMonth();
  }
  return {
    start: new Date(Date.UTC(year, month, 1)),
    end: new Date(Date.UTC(year, month + 1, 1)),
  };
}

const statusFor = (percent) =>
  percent >= 100 ? "over" : percent >= 80 ? "warning" : "ok";

// @route   GET /api/budgets?month=2026-09
const listBudgets = async (req, res) => {
  try {
    const { start, end } = monthBounds(req.query.month);
    const budgets = await Budget.find({ userId: req.user._id })
      .sort({ category: 1 })
      .lean();

    if (budgets.length === 0) return res.status(200).json([]);

    const rows = await Transaction.aggregate([
      {
        $match: {
          userId: req.user._id,
          type: "expense",
          date: { $gte: start, $lt: end },
          category: { $in: budgets.map((b) => b.category) },
        },
      },
      { $group: { _id: "$category", spent: { $sum: "$amount" } } },
    ]);
    const spentByCategory = new Map(rows.map((r) => [r._id, r.spent]));

    res.status(200).json(
      budgets.map((b) => {
        const spent = spentByCategory.get(b.category) || 0;
        const percent = Math.round((spent / b.limit) * 100);
        return {
          _id: b._id,
          category: b.category,
          limit: b.limit,
          spent,
          percent,
          status: statusFor(percent),
        };
      }),
    );
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

// @route   PUT /api/budgets   body: { category, limit }
// Creates the budget for a category, or changes its limit if one exists.
const saveBudget = async (req, res) => {
  try {
    const category =
      typeof req.body.category === "string" ? req.body.category.trim() : "";
    const limit = Number(req.body.limit);

    if (!category || category.length > 50) {
      return res.status(400).json({ message: "Choose a category" });
    }
    if (!Number.isFinite(limit) || limit < 1 || limit > MAX_LIMIT) {
      return res
        .status(400)
        .json({ message: "Enter a budget amount greater than 0" });
    }

    const userId = req.user._id;
    const existing = await Budget.exists({ userId, category });
    if (!existing && (await Budget.countDocuments({ userId })) >= MAX_BUDGETS) {
      return res
        .status(400)
        .json({ message: `You can have up to ${MAX_BUDGETS} budgets` });
    }

    const budget = await Budget.findOneAndUpdate(
      { userId, category },
      { $set: { limit } },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );

    res.status(200).json({
      _id: budget._id,
      category: budget.category,
      limit: budget.limit,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

// @route   DELETE /api/budgets/:id
const deleteBudget = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: "Budget not found" });
    }
    const removed = await Budget.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!removed) return res.status(404).json({ message: "Budget not found" });
    res.status(200).json({ message: "Budget deleted" });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = { listBudgets, saveBudget, deleteBudget, monthBounds };
