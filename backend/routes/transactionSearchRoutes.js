const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  searchTransactions,
  groupedTransactions,
  exportTransactions,
  overviewTransactions,
} = require("../controllers/transactionSearchController");

router.get("/search", protect, searchTransactions);
router.get("/grouped", protect, groupedTransactions);
router.get("/export", protect, exportTransactions);
router.get("/overview", protect, overviewTransactions);
module.exports = router;
