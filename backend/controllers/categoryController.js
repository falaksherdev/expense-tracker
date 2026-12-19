const mongoose = require("mongoose");
const Category = require("../models/Category");
const Transaction = require("../models/Transaction");
const Budget = require("../models/Budget");
const RecurringRule = require("../models/RecurringRule");

const VALID_TYPES = ["income", "expense", "investment", "lent"];

// Where a deleted category's transactions move to. These names are in the app's built-in lists.
const FALLBACK = {
  income: "Other Income",
  expense: "Other",
  investment: "Other Investment",
  lent: "Lending",
};

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cleanName = (value) => (typeof value === "string" ? value.trim() : "");

function nameProblem(name, type) {
  if (!name) return "Category name is required";
  if (name.length > 50)
    return "Category name can't be longer than 50 characters";
  if (name.toLowerCase() === FALLBACK[type].toLowerCase()) {
    return `"${FALLBACK[type]}" is already a built-in category`;
  }
  return null;
}

const findDuplicate = (userId, type, name, excludeId) =>
  Category.findOne({
    userId,
    type,
    name: new RegExp(`^${escapeRegex(name)}$`, "i"),
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  });

const notFound = (res) =>
  res.status(404).json({ message: "Category not found" });

// @route   POST /api/categories
const addCategory = async (req, res) => {
  try {
    const name = cleanName(req.body.name);
    const { type } = req.body;

    if (!name || !type) {
      return res.status(400).json({ message: "Name and type are required" });
    }
    if (!VALID_TYPES.includes(type)) {
      return res.status(400).json({ message: "Invalid category type" });
    }
    const problem = nameProblem(name, type);
    if (problem) return res.status(400).json({ message: problem });

    if (await findDuplicate(req.user._id, type, name)) {
      return res.status(400).json({ message: "Category already exists" });
    }

    const category = await Category.create({
      userId: req.user._id,
      name,
      type,
      isDefault: false,
    });

    res.status(201).json(category);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

// @route   GET /api/categories            -> custom categories
// @route   GET /api/categories?usage=1    -> same, plus how many transactions use each
const getCategories = async (req, res) => {
  try {
    const categories = await Category.find({ userId: req.user._id })
      .sort({ type: 1, name: 1 })
      .lean();

    if (req.query.usage !== "1") return res.status(200).json(categories);

    const rows = await Transaction.aggregate([
      { $match: { userId: req.user._id } },
      {
        $group: {
          _id: { type: "$type", category: "$category" },
          count: { $sum: 1 },
        },
      },
    ]);
    const counts = new Map(
      rows.map((r) => [`${r._id.type}|${r._id.category}`, r.count]),
    );

    res.status(200).json(
      categories.map((c) => ({
        ...c,
        transactionCount: counts.get(`${c.type}|${c.name}`) || 0,
      })),
    );
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

// @route   PUT /api/categories/:id   body: { name }
// Renames the category everywhere it is used: transactions, recurring rules and its budget.
const updateCategory = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);

    const userId = req.user._id;
    const category = await Category.findOne({ _id: req.params.id, userId });
    if (!category) return notFound(res);

    const newName = cleanName(req.body.name);
    const problem = nameProblem(newName, category.type);
    if (problem) return res.status(400).json({ message: problem });

    const oldName = category.name;
    if (newName === oldName) return res.status(200).json(category);

    if (await findDuplicate(userId, category.type, newName, category._id)) {
      return res.status(400).json({ message: "Category already exists" });
    }

    category.name = newName;
    await category.save();

    await Transaction.updateMany(
      { userId, type: category.type, category: oldName },
      { $set: { category: newName } },
    );
    await RecurringRule.updateMany(
      { userId, type: category.type, category: oldName },
      { $set: { category: newName } },
    );

    if (category.type === "expense") {
      // If the new name already has its own budget, keep that one and drop the old one
      const clash = await Budget.exists({ userId, category: newName });
      if (clash) {
        await Budget.deleteOne({ userId, category: oldName });
      } else {
        await Budget.updateOne(
          { userId, category: oldName },
          { $set: { category: newName } },
        );
      }
    }

    res.status(200).json(category);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

// @route   DELETE /api/categories/:id
// Transactions in the category move to the type's built-in "Other" so nothing is lost.
const deleteCategory = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);

    const userId = req.user._id;
    const category = await Category.findOne({ _id: req.params.id, userId });
    if (!category) return notFound(res);

    const fallback = FALLBACK[category.type];

    const moved = await Transaction.updateMany(
      { userId, type: category.type, category: category.name },
      { $set: { category: fallback } },
    );
    await RecurringRule.updateMany(
      { userId, type: category.type, category: category.name },
      { $set: { category: fallback } },
    );
    if (category.type === "expense") {
      await Budget.deleteOne({ userId, category: category.name });
    }

    await category.deleteOne();

    res.status(200).json({
      message: "Category deleted",
      moved: moved.modifiedCount || 0,
      movedTo: fallback,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = { addCategory, getCategories, updateCategory, deleteCategory };
