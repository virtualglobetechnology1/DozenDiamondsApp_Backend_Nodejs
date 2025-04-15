const {
  calculateAmountAlreadyRecovered,
  calculateTimeToRecover,
} = require("./controllers/calculations/calculations");
const { dd_ladders_implementation } = require("./models/ladder/ladderModels");
const fs = require("fs");
const path = require("path");
const { dd_user_stock } = require("./models/stock/userStocksModel");
const { dd_stock } = require("./models/stock/stockModel");

const changeDetailsInLadder = async () => {
  try {
    const ladders = await dd_ladders_implementation.findAll({
      where: { lad_initial_buy_executed: 1 },
      order: [["lad_extra_cash_generated", "DESC"]],
    });
    for (const ladder of ladders) {
      if (
        parseFloat(ladder.lad_extra_cash_generated) > 0 &&
        parseFloat(ladder.lad_cash_allocated) > 0
      ) {
        const amountRecovered = calculateTimeToRecover(
          parseFloat(ladder.lad_extra_cash_generated),
          parseFloat(ladder.lad_cash_allocated)
        );

        const logMessage = `Ladder ID: ${ladder.lad_id}, Amount Recovered: ${amountRecovered}%\n`;

        console.log("here is a single ladder", amountRecovered);

        // Append to a log file
        fs.appendFileSync(
          path.join(__dirname, "ladder_recovery_log.txt"),
          logMessage,
          "utf8"
        );
      }
    }
  } catch (error) {
    console.log("here is the error in the changeDetails in Ladder", error);
  }
};

const changeTimeToRecoverInLadder = async () => {
  try {
    const ladders = await dd_ladders_implementation.findAll({
      where: { lad_initial_buy_executed: 1 },
      order: [["lad_extra_cash_generated", "DESC"]],
    });
    for (const ladder of ladders) {
      if (
        parseFloat(ladder.lad_extra_cash_generated) > 0 &&
        parseFloat(ladder.lad_cash_allocated) > 0
      ) {
        let stockPrice;
        if (ladder.lad_trading_mode == "SIMULATION-PAPER") {
          const price = await dd_user_stock.findOne({
            attributes: ["us_simulated_price"],
            where: {
              user_id: ladder.lad_user_id,
              us_ticker_id: ladder.lad_ticker_id,
            },
          });
          stockPrice = price.us_simulated_price;
          console.log("in the simulation paper mode");
        } else {
          const price = await dd_stock.findOne({
            attributes: ["ticker_price"],
            where: {
              ticker_id: ladder.lad_ticker_id,
            },
          });
          stockPrice = price.ticker_price;
          console.log("in the else mode");
        }

        const currentLadValue =
          parseFloat(ladder.lad_current_quantity) * parseFloat(stockPrice) +
          parseFloat(ladder.lad_cash_needed);
        const initialLadValue = parseFloat(ladder.lad_cash_allocated);
        const tradesPerMonth = ladder.no_of_trades_per_month || 30;
        const extraCashPerTrade =
          (ladder.lad_default_buy_sell_quantity * ladder.lad_step_size) / 2;
        const { timeToRecover, rateOfExtraCash } = await calculateTimeToRecover(
          initialLadValue,
          currentLadValue,
          tradesPerMonth,
          extraCashPerTrade
        );
        console.log("here is the result", timeToRecover, rateOfExtraCash);
        break;
      }
    }
  } catch (error) {
    console.log("here is the error in the changeDetails in Ladder", error);
  }
};
module.exports = { changeDetailsInLadder, changeTimeToRecoverInLadder };
