const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const {
  listRules,
  createRule,
  updateRule,
  deleteRule,
  processDue,
} = require("../controllers/recurringController");

router.get("/", protect, listRules);
router.post("/", protect, createRule);
router.post("/process", protect, processDue);
router.put("/:id", protect, updateRule);
router.delete("/:id", protect, deleteRule);

module.exports = router;
