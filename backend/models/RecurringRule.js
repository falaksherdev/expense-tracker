const mongoose = require("mongoose");

const recurringRuleSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: {
      type: String,
      enum: ["income", "expense", "investment"],
      required: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    amount: { type: Number, required: true, min: 1 },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    frequency: {
      type: String,
      enum: ["weekly", "monthly", "yearly"],
      required: true,
    },
    startDate: { type: Date, required: true },
    // Day of the month the rule started on, used to land on the right day after short months
    anchorDay: { type: Number, required: true, min: 1, max: 31 },
    nextRunDate: { type: Date, required: true },
    endDate: { type: Date, default: null },
    active: { type: Boolean, default: true },
    lastRunAt: { type: Date, default: null },
  },
  { timestamps: true },
);

recurringRuleSchema.index({ userId: 1, active: 1, nextRunDate: 1 });

module.exports = mongoose.model("RecurringRule", recurringRuleSchema);
