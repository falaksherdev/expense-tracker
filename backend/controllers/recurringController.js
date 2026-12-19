const mongoose = require("mongoose");
const RecurringRule = require("../models/RecurringRule");
const Transaction = require("../models/Transaction");
const {
  parseDay,
  nextOccurrence,
  resolveToday,
} = require("../utils/recurrence");

const TYPES = ["income", "expense", "investment"];
const FREQUENCIES = ["weekly", "monthly", "yearly"];
const MAX_RULES = 50;
const MAX_PER_RULE = 60; // entries created for one rule in a single call
const MAX_AMOUNT = 1_000_000_000;

const bad = (res, message) => res.status(400).json({ message });
const notFound = (res) =>
  res.status(404).json({ message: "Recurring rule not found" });

const readCategory = (value) => (typeof value === "string" ? value.trim() : "");
const readAmount = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 1 && amount <= MAX_AMOUNT
    ? amount
    : null;
};

// @route   GET /api/recurring
const listRules = async (req, res) => {
  try {
    const rules = await RecurringRule.find({ userId: req.user._id })
      .sort({ active: -1, nextRunDate: 1 })
      .lean();
    res.status(200).json(rules);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

// @route   POST /api/recurring
const createRule = async (req, res) => {
  try {
    const { type, frequency, startDate, endDate } = req.body;
    const category = readCategory(req.body.category);
    const amount = readAmount(req.body.amount);
    const description =
      typeof req.body.description === "string"
        ? req.body.description.trim()
        : "";

    if (!TYPES.includes(type))
      return bad(res, "Choose income, expense or investment");
    if (!category || category.length > 50) return bad(res, "Choose a category");
    if (amount === null) return bad(res, "Enter a valid amount");
    if (!FREQUENCIES.includes(frequency))
      return bad(res, "Choose weekly, monthly or yearly");
    if (description.length > 500)
      return bad(res, "The description is too long");

    const start = parseDay(startDate);
    if (!start) return bad(res, "Choose a valid start date");

    let end = null;
    if (endDate) {
      end = parseDay(endDate);
      if (!end) return bad(res, "Choose a valid end date");
      if (end < start)
        return bad(res, "The end date must be after the start date");
    }

    const count = await RecurringRule.countDocuments({ userId: req.user._id });
    if (count >= MAX_RULES)
      return bad(res, `You can have up to ${MAX_RULES} recurring rules`);

    const rule = await RecurringRule.create({
      userId: req.user._id,
      type,
      category,
      amount,
      description,
      frequency,
      startDate: start,
      anchorDay: start.getUTCDate(),
      nextRunDate: start,
      endDate: end,
    });

    res.status(201).json(rule);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

// @route   PUT /api/recurring/:id
// Editable: amount, category, description, end date, and pause/resume.
const updateRule = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const rule = await RecurringRule.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!rule) return notFound(res);

    const body = req.body;

    if (body.amount !== undefined) {
      const amount = readAmount(body.amount);
      if (amount === null) return bad(res, "Enter a valid amount");
      rule.amount = amount;
    }

    if (body.category !== undefined) {
      const category = readCategory(body.category);
      if (!category || category.length > 50)
        return bad(res, "Choose a category");
      rule.category = category;
    }

    if (body.description !== undefined) {
      const description =
        typeof body.description === "string" ? body.description.trim() : "";
      if (description.length > 500)
        return bad(res, "The description is too long");
      rule.description = description;
    }

    if (body.endDate !== undefined) {
      if (body.endDate === null || body.endDate === "") {
        rule.endDate = null;
      } else {
        const end = parseDay(body.endDate);
        if (!end) return bad(res, "Choose a valid end date");
        if (end < rule.startDate)
          return bad(res, "The end date must be after the start date");
        rule.endDate = end;
      }
    }

    if (body.active !== undefined) {
      const active = Boolean(body.active);
      if (active && !rule.active) {
        // Resuming should not back-fill the time it was paused, so skip ahead to the next date from today
        const today = resolveToday(body.today);
        let next = rule.nextRunDate;
        let guard = 0;
        while (next < today && guard < 5000) {
          next = nextOccurrence(next, rule.frequency, rule.anchorDay);
          guard += 1;
        }
        rule.nextRunDate = next;
      }
      rule.active = active;
    }

    await rule.save();
    res.status(200).json(rule);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

// @route   DELETE /api/recurring/:id
// Only the rule is removed. Transactions it already created stay.
const deleteRule = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const removed = await RecurringRule.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!removed) return notFound(res);
    res.status(200).json({ message: "Recurring rule deleted" });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

// @route   POST /api/recurring/process   body: { today: "YYYY-MM-DD" }
// Creates the transactions that came due since the last call. There is no scheduler,
// so the app calls this when it opens. Each occurrence is claimed with an atomic
// update before its transaction is created, so two calls at once can't add it twice.
const processDue = async (req, res) => {
  try {
    const userId = req.user._id;
    const today = resolveToday(req.body && req.body.today);

    const rules = await RecurringRule.find({
      userId,
      active: true,
      nextRunDate: { $lte: today },
    });

    let created = 0;

    for (const rule of rules) {
      let current = rule.nextRunDate;

      for (let i = 0; i < MAX_PER_RULE && current <= today; i += 1) {
        // Past the end date: stop the rule instead of adding more
        if (rule.endDate && current > rule.endDate) {
          await RecurringRule.updateOne(
            { _id: rule._id, userId, nextRunDate: current },
            { $set: { active: false } },
          );
          break;
        }

        const next = nextOccurrence(current, rule.frequency, rule.anchorDay);
        const update = { nextRunDate: next, lastRunAt: new Date() };
        if (rule.endDate && next > rule.endDate) update.active = false;

        const claimed = await RecurringRule.findOneAndUpdate(
          { _id: rule._id, userId, active: true, nextRunDate: current },
          { $set: update },
          { returnDocument: "after" },
        );
        // Another request already took this occurrence
        if (!claimed) break;

        try {
          await Transaction.create({
            userId,
            type: rule.type,
            category: rule.category,
            amount: rule.amount,
            description: rule.description,
            date: current,
          });
          created += 1;
        } catch (error) {
          // Give the occurrence back so it is retried next time
          await RecurringRule.updateOne(
            { _id: rule._id, userId, nextRunDate: next },
            { $set: { nextRunDate: current, active: true } },
          );
          throw error;
        }

        current = next;
      }
    }

    res.status(200).json({ created });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = { listRules, createRule, updateRule, deleteRule, processDue };
