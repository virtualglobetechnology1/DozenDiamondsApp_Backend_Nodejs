const express = require("express");
const searchRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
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

//remove from response list [ticker_security_name ,ticker_security_code, ticker_status, ticker_group, ticker_face_value, ticker_instrument,ticker_industry,ticker_industry_new_name,ticker_igroup_name,ltp_angle_one_present,market_available_quantity]
// accountRouter.post("/user/:id/account/addfunds", auth, isAuthenticated, validateAddFunds, addFundToUserAccount)
module.exports = searchRouter;
