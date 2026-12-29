const Transaction = require("../models/Transaction");
const { parseDay, DAY_MS } = require("../utils/recurrence");
const { csvRow } = require("../utils/csv");

const TYPES = ["income", "expense", "investment", "lent"];
const TYPE_LABELS = {
  income: "Income",
  expense: "Expense",
  investment: "Investment",
  lent: "Lent out",
};
const SORTS = {
  newest: { date: -1, _id: -1 },
  oldest: { date: 1, _id: 1 },
  highest: { amount: -1, _id: -1 },
  lowest: { amount: 1, _id: 1 },
};
const MAX_EXPORT_ROWS = 50000;

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const badRequest = (message) => {
  const error = new Error(message);
  error.status = 400;
  return error;
};

const pickSort = (value) =>
  Object.prototype.hasOwnProperty.call(SORTS, value)
    ? SORTS[value]
    : SORTS.newest;

const sendError = (res, error) => {
  if (error.status === 400) {
    return res.status(400).json({ message: error.message });
  }
  console.error(error);
  return res.status(500).json({ message: "Server error" });
};

// Turns the query string into a MongoDB filter. Always scoped to the logged-in user.
function buildFilter(userId, query = {}) {
  const filter = { userId };

  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  if (q) {
    const pattern = new RegExp(escapeRegex(q), "i");
    filter.$or = [
      { category: pattern },
      { description: pattern },
      { personName: pattern },
    ];
  }

  if (typeof query.types === "string" && query.types) {
    const types = query.types
      .split(",")
      .map((t) => t.trim())
      .filter((t) => TYPES.includes(t));
    if (types.length) filter.type = { $in: types };
  }

  if (typeof query.category === "string" && query.category.trim()) {
    filter.category = query.category.trim().slice(0, 50);
  }

  const amount = {};
  if (query.minAmount !== undefined && query.minAmount !== "") {
    const min = Number(query.minAmount);
    if (!Number.isFinite(min) || min < 0)
      throw badRequest("The minimum amount is not valid");
    amount.$gte = min;
  }
  if (query.maxAmount !== undefined && query.maxAmount !== "") {
    const max = Number(query.maxAmount);
    if (!Number.isFinite(max) || max < 0)
      throw badRequest("The maximum amount is not valid");
    amount.$lte = max;
  }
  if (
    amount.$gte !== undefined &&
    amount.$lte !== undefined &&
    amount.$gte > amount.$lte
  ) {
    throw badRequest("The minimum amount is higher than the maximum");
  }
  if (Object.keys(amount).length) filter.amount = amount;

  const start = query.startDate ? parseDay(query.startDate) : null;
  const end = query.endDate ? parseDay(query.endDate) : null;
  if (query.startDate && !start)
    throw badRequest("The start date is not valid");
  if (query.endDate && !end) throw badRequest("The end date is not valid");
  if (start && end && start > end)
    throw badRequest("The start date is after the end date");
  if (start || end) {
    filter.date = {};
    if (start) filter.date.$gte = start;
    // End date is inclusive, so stop before the next day starts
    if (end) filter.date.$lt = new Date(end.getTime() + DAY_MS);
  }

  return filter;
}

// @route   GET /api/transactions/search
const searchTransactions = async (req, res) => {
  try {
    const filter = buildFilter(req.user._id, req.query);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, parseInt(req.query.limit, 10) || 20),
    );
    const sort = pickSort(req.query.sort);

    const [items, byType] = await Promise.all([
      Transaction.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Transaction.aggregate([
        { $match: filter },
        {
          $group: {
            _id: "$type",
            total: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const totals = { income: 0, expense: 0, investment: 0, lent: 0 };
    let total = 0;
    byType.forEach((row) => {
      totals[row._id] = row.total;
      total += row.count;
    });
    const outgoing = totals.expense + totals.investment + totals.lent;

    res.status(200).json({
      items,
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
      hasMore: page * limit < total,
      totals: { ...totals, outgoing, net: totals.income - outgoing },
    });
  } catch (error) {
    sendError(res, error);
  }
};

// @route   GET /api/transactions/grouped
// One row per type + category with the total, how many entries and when they happened.
const groupedTransactions = async (req, res) => {
  try {
    const filter = buildFilter(req.user._id, req.query);

    const groups = await Transaction.aggregate([
      { $match: filter },
      {
        $group: {
          _id: { type: "$type", category: "$category" },
          total: { $sum: "$amount" },
          count: { $sum: 1 },
          firstDate: { $min: "$date" },
          lastDate: { $max: "$date" },
        },
      },
      { $sort: { total: -1 } },
      {
        $project: {
          _id: 0,
          type: "$_id.type",
          category: "$_id.category",
          total: 1,
          count: 1,
          firstDate: 1,
          lastDate: 1,
        },
      },
    ]);

    res.status(200).json({ groups });
  } catch (error) {
    sendError(res, error);
  }
};

// @route   GET /api/transactions/export
// Same filters as search, returned as a CSV file.
const exportTransactions = async (req, res) => {
  try {
    const filter = buildFilter(req.user._id, req.query);
    const sort = pickSort(req.query.sort);
    const stamp = new Date().toISOString().slice(0, 10);

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="moneymov-transactions-${stamp}.csv"`,
    );

    // BOM first so Excel reads the file as UTF-8
    res.write(
      "\uFEFF" +
        csvRow([
          "Date",
          "Type",
          "Category",
          "Amount",
          "Person",
          "Description",
        ]) +
        "\r\n",
    );

    const cursor = Transaction.find(filter)
      .sort(sort)
      .limit(MAX_EXPORT_ROWS)
      .lean()
      .cursor();
    for await (const t of cursor) {
      res.write(
        csvRow([
          t.date.toISOString().slice(0, 10),
          TYPE_LABELS[t.type] || t.type,
          t.category,
          t.amount,
          t.personName || "",
          t.description || "",
        ]) + "\r\n",
      );
    }
    res.end();
  } catch (error) {
    if (res.headersSent) {
      console.error(error);
      return res.end();
    }
    res.removeHeader("Content-Disposition");
    res.type("json");
    sendError(res, error);
  }
};

// @route   GET /api/transactions/overview?startDate=2026-09-01&endDate=2026-09-30
// Per-day income and sent-out totals (for the net balance bars),
// plus expense totals by category (for the pie chart).
const overviewTransactions = async (req, res) => {
  try {
    if (!req.query.startDate || !req.query.endDate) {
      throw badRequest("Choose a start and an end date");
    }
    const filter = buildFilter(req.user._id, {
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });

    const [days, categories] = await Promise.all([
      Transaction.aggregate([
        { $match: filter },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
            income: {
              $sum: { $cond: [{ $eq: ["$type", "income"] }, "$amount", 0] },
            },
            outgoing: {
              $sum: { $cond: [{ $ne: ["$type", "income"] }, "$amount", 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, date: "$_id", income: 1, outgoing: 1 } },
      ]),
      Transaction.aggregate([
        { $match: { ...filter, type: "expense" } },
        { $group: { _id: "$category", value: { $sum: "$amount" } } },
        { $sort: { value: -1 } },
        { $project: { _id: 0, name: "$_id", value: 1 } },
      ]),
    ]);

    res.status(200).json({ days, categories });
  } catch (error) {
    sendError(res, error);
  }
};
module.exports = {
  buildFilter,
  searchTransactions,
  groupedTransactions,
  exportTransactions,
  overviewTransactions,
};
