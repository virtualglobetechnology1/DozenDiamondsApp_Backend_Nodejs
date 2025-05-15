const { dd_recent_run } = require("../models/recentRun/recentRunModel");
const { dd_stock } = require("../models/stock/stockModel");
const { dd_user_stock } = require("../models/stock/userStocksModel");
const { dd_selected_stocks } = require("../util/associations");

const changeOfPriceInDDStockForTesting = async (req, res) => {
  try {
    const tickerId = req.body.ticker_id;
    const angelOnePrice = req.body.angel_one_price;

    const updated = await dd_stock.update(
      { angelonenewclosedprice: angelOnePrice },
      { where: { ticker_id: tickerId } }
    );
    if (updated) {
      return res.status(200).json({ message: "Successfully changed" });
    } else {
      return res.status(400).json({ message: "Price not changed" });
    }
  } catch (err) {
    console.error("Here is the error: ", err);
    return res
      .status(500)
      .json({ message: "Price not changed due to internal error" });
  }
};

const ddUserStockChange = async (req, res) => {
  try {
    const userId = req.params.id;
    const tickerId = req.body.ticker_id;
    const angelOnePrice = req.body.angel_one_price;
    const currentPrice = req.body.current_price;
    console.log("here is the request body: ", req);
    const recentRunDetails = await dd_recent_run.findAll({
      attribute: ["recent_run_id"],
      where: { user_id: userId },
    });
    const recentRun = recentRunDetails.recent_run_id;
    const updateStock = await dd_selected_stocks.update(
      { isDeletedSelectedStocks: false, recent_run: recentRun },
      { where: { ss_ticker_id: tickerId } }
    );
    if (updateStock) {
      console.log("Updated selected stock");
    } else {
      console.error("No update selected Stock");
    }
    const updateUserStock = await dd_user_stock.update(
      { isDeleteUserStock: false, recent_run: recentRun },
      { where: { us_ticker_id: tickerId } }
    );
    if (updateUserStock) {
      console.log("Updated user stock stock");
    } else {
      console.error("No update user Stock");
    }

    const updatedDDStock = await dd_stock.update(
      { angelonenewclosedprice: angelOnePrice, ticker_price: currentPrice },
      { where: { ticker_id: tickerId } }
    );
    if (updatedDDStock) {
      console.log("Updated DD stock stock");
    } else {
      console.error("No update user Stock");
    }
    if (updateUserStock && updateStock && updatedDDStock) {
      return res.status(200).json({ message: "Successfully changed" });
    } else {
      return res.status(400).json({ message: "Price not changed" });
    }
  } catch (err) {
    console.error("Error in ddUserStock: ", err);
    return res.status(500).json({ message: "Internal server error" });
  }
};
module.exports = { changeOfPriceInDDStockForTesting, ddUserStockChange };
