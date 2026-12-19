const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const {
  listBudgets,
  saveBudget,
  deleteBudget,
} = require("../controllers/budgetController");

router.get("/", protect, listBudgets);
router.put("/", protect, saveBudget);
router.delete("/:id", protect, deleteBudget);

module.exports = router;
