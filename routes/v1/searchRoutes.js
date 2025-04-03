const express = require("express");
const searchRouter = express.Router();
const auth = require("../../auth");
const { validateAndSearchticker } = require("../../middleware/validate");
const {
  searchStockSymbol,
  searchSectorSymbolList,
  searchStockAndIndices,
} = require("../../controllers/searchStock/searchStockController");

searchRouter.get(
  "/ticker/search",
  auth,
  validateAndSearchticker,
  searchStockSymbol
);
searchRouter.get("/watchlist-ticker/search", auth, searchStockAndIndices);
searchRouter.get("/ticker/sector-list", auth, searchSectorSymbolList);

module.exports = searchRouter;
