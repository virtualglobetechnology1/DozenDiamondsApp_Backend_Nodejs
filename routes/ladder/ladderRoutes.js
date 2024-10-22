const express = require("express");

const ladderRouter = express.Router();

const auth = require("../../auth");

const validate = require("../../validation/ladder");

const {
  createUserLadder,
  getUserLadder,
  updateLadder,
  downloadCsv,
  deleteLadder,
  updateLadderStatus,
  deleteAllLadder,
  getAllActiveLadder,
  deActivateAllLadders,
  isSingleLadderActive,
} = require("../../controllers/ladder/createLadder");

const { activateAllLadders } = require("../../controllers/ladder/createLadder");

const {
  isStockLadderCreated,
  isLadExistForAllSeletedStocks,
} = require("../../controllers/ladder/getLadder");
const { validateLadderdata } = require("../../middleware/validate");
const { createLadder } = require("../../controllers/v1/ladder/ladderController");

// ladderRouter.post(
//   "/user/:id/ladder",
//   auth,
//   validateLadderdata,
//   createLadder
// );
ladderRouter.post(
  "/user/:id/ladder",
  auth,
  validate.createLadder,
  createUserLadder
);
ladderRouter.get("/user/:id/ladder", auth, getUserLadder);
ladderRouter.put("/user/:id/ladder", auth, validate.updateLadder, updateLadder);
ladderRouter.delete(
  "/user/:id/ladder",
  auth,
  validate.deleteLadder,
  deleteLadder
);

ladderRouter.patch(
  "/user/:id/ladder",
  auth,
  validate.updateLadder,
  updateLadderStatus
);

ladderRouter.delete("/user/:id/delete/all/ladder", auth, deleteAllLadder);

//download ladder csv
ladderRouter.get("/user/:id/ladder/csv", auth, downloadCsv);

//Get-Active Ladder list
ladderRouter.get("/user/:id/ladder/active-list", auth, getAllActiveLadder);

//below api check request stock ladder exist or not
ladderRouter.post("/user/:id/ladder/isExist", auth, isStockLadderCreated);
ladderRouter.get(
  "/user/:id/ladder/isAllStockLadExist",
  auth,
  isLadExistForAllSeletedStocks
);
// Route to activate all ladders for a specific user
ladderRouter.put("/user/:id/ladders/activate-all", auth, activateAllLadders);
ladderRouter.put("/user/:id/ladders/inactive-all", auth, deActivateAllLadders);
ladderRouter.get(
  "/user/:id/ladders/is-any-ladder-active",
  auth,
  isSingleLadderActive
);

module.exports = { ladderRouter };
