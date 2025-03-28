const { Op } = require("sequelize");
const { deleteSelectedStock } = require("../../db_query/selectStocksQuery");
const { dd_user_activity } = require("../../models/Activity/activityModel");
const {
  dd_ladders_definition,
} = require("../../models/ladder/ladderDefinitationModel");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { dd_positions } = require("../../models/position/positionModels");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const { dd_run } = require("../../models/run/runModel");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_watchlist } = require("../../models/stock/watchListModel");
const { dd_trades } = require("../../models/trade/tradeModels");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const {
  createLadderName,
  findNameAndExchange,
} = require("../ladder/ladderMethods");
const { convertToCurrency } = require("../reuse/conversion");
const { decrementWatchlistCount } = require("../watchList/watchListMethod");
const { updateCountFieldsInAccountTbl } = require("../account/accountMethods");
const { create_user_activity } = require("../activity/activityMethods");
const { sequelizeInstance } = require("../../util/database");
const ladder = require("../../validation/ladder");
const {
  updatePrevClosePriceInDDStockTbl,
} = require("../smartAPIs/smartApiFunctions");

const createRetainLadder = async (
  res,
  runId,
  userId,
  ladder,
  ladTickerId,
  tradingMode,
  transaction,
  continueTradingAfterHittingTargetPrice
) => {
  try {
    const createdladderDefinition = await dd_ladders_definition.create(
      {
        lad_definition_user_id: userId,
        lad_definition_ticker_id: ladTickerId,
        lad_definition_cash_allocation: ladder.actualCashAllocated,
        lad_definition_minimum_price: 0.0,
        lad_definition_initial_buy_quantity: ladder.initialBuyQuantity,
        lad_definition_default_buy_sell_quantity: ladder.orderSize,
        lad_definition_target_price: ladder.targetPrice,
        lad_definition_num_of_steps_above: ladder.calculatedStepsAbove,
        lad_definition_initial_buy_price: ladder.initialBuyPrice,
        recent_run: runId,
      },
      { transaction }
    );

    const ladderDefinitionId =
      createdladderDefinition.dataValues.lad_definition_id;
    const newLadderName = await createLadderName(userId, ladTickerId);

    const stockDetails = await findNameAndExchange(ladTickerId);
    const ticker = stockDetails.ticker;
    const stockExchange = stockDetails.ticker_exchange;
    const ladderImplementationDetails = await dd_ladders_implementation.create(
      {
        lad_definition_id: ladderDefinitionId,
        lad_user_id: userId,
        lad_position_id: null,
        lad_ticker: ticker,
        lad_name: newLadderName,
        lad_status: "INACTIVE",
        lad_ticker_id: ladTickerId,
        lad_exchange: stockExchange,
        lad_trading_mode: tradingMode,
        lad_cash_allocated: ladder.actualCashAllocated,
        lad_cash_gain: 0.0,
        lad_cash_left: ladder.actualCashAllocated,
        lad_minimum_price: 0.0,
        lad_initial_buy_quantity: ladder.initialBuyQuantity,
        lad_default_buy_sell_quantity: ladder.orderSize,
        lad_target_price: ladder.targetPrice,
        lad_num_of_steps_above: ladder.calculatedStepsAbove,
        lad_num_of_steps_below: ladder.numberOfStepsBelow,
        lad_cash_needed: ladder.actualCashAllocated,
        lad_initial_buy_price: ladder.initialBuyPrice,
        lad_current_quantity: 0,
        lad_step_size: ladder.stepSize,
        target_price_multiplier: ladder.targetPriceMultiplier,
        continue_trading_after_hitting_target_price:
          continueTradingAfterHittingTargetPrice,
        recent_run: runId,
        lad_cash_assigned: ladder.cashAssigned,
      },
      { transaction }
    );
    let userStock = await dd_user_stock.findOne({
      where: {
        us_ticker_id: ladTickerId,
        user_id: userId,
        isDeleteUserStock: false,
      },
      transaction,
    });

    if (!userStock) {
      userStock = await dd_user_stock.create(
        {
          trading_mode: tradingMode,
          user_id: userId,
          us_number_of_ladder: 0,
          us_ticker: ticker,
          us_ticker_security_code: stockDetails.ticker_security_code,
          us_ticker_isin_no: stockDetails.ticker_isin_no,
          us_ticker_id: ladTickerId,
          us_ticker_exchange: stockExchange,
          us_simulated_price: ladder.initialBuyPrice,
          recent_run: runId,
        },
        { transaction }
      );
    }

    if (userStock.us_number_of_ladder == 0) {
      await dd_user_stock.update(
        {
          us_simulated_price: ladder.initialBuyPrice,
        },
        {
          where: {
            user_id: userId,
            us_ticker: ticker,
          },
          transaction,
        }
      );
    }

    await dd_user_stock.increment("us_number_of_ladder", {
      by: 1,
      where: { us_ticker_id: ladTickerId, user_id: userId },
      transaction,
    });

    let findDdStock = await dd_stock.findOne({
      where: { ticker_id: ladTickerId },
      transaction,
    });

    if (!findDdStock) {
      findDdStock = await dd_stock.create(
        {
          ticker_name: ticker,
          ticker_price: ladder.initialBuyPrice,
          ticker_id: ladTickerId,
          ticker_exchange: stockExchange,
          stock_security_code: stockDetails.ticker_security_code,
          stock_isin_no: stockDetails.ticker_isin_no,
          stock_issuer_name:stockDetails.ticker_issuer_name
        },
        { transaction }
      );
    }

    await dd_stock.update(
      {
        ticker_exchange: stockExchange,
        stock_security_code: stockDetails.ticker_security_code,
        stock_isin_no: stockDetails.ticker_isin_no,
      },
      {
        where: {
          ticker_id: ladTickerId,
          [Op.or]: [
            { ticker_exchange: null },
            { stock_security_code: null },
            { stock_isin_no: null },
          ],
        },
        transaction,
      }
    );

    await updatePrevClosePriceInDDStockTbl(
      stockDetails.ticker_security_code,
      stockExchange
    );

    await dd_stock.increment("number_of_ladder", {
      by: 1,
      where: { ticker_id: ladTickerId },
      transaction,
    });

    await updateCountFieldsInAccountTbl(userId, tradingMode, transaction);
  } catch (err) {
    console.error("calculateAndCreateNewLadder error: ", err);
    throw err;
  }
};

const resetAccountParameters = async (
  userId,
  transaction,
  tradingMode,
  { retainLadder = false }
) => {
  const transactionForRegistrationTable = await sequelizeInstance.transaction();
  try {
    if (retainLadder) {
      console.log("we are in the true block");
    }
    await dd_run.update(
      { Deleted: "yes" },
      {
        where: {
          userId: userId,
        },
        transaction,
      }
    );

    const runDetails = await dd_run.create(
      {
        userId: userId,
        TradingMode: tradingMode,
      },
      { transaction }
    );

    await dd_recent_run.update(
      { recent_run_id: runDetails?.dataValues?.run_id },
      { where: { user_id: userId, trading_mode: tradingMode }, transaction }
    );

    const recent_run = await dd_recent_run.findOne({
      where: { user_id: userId, trading_mode: tradingMode },
      raw: true,
      transaction,
    });
    const watchListCount = await dd_watchlist.findAll({
      attributes: ["wl_ticker_id"],
      where: { wl_reg_id: userId },
      raw: true,
      transaction,
    });

    for (let i = 0; i < watchListCount.length; i++) {
      await decrementWatchlistCount(
        watchListCount[i].wl_ticker_id,
        userId,
        tradingMode
      );
    }

    await dd_ladders_implementation.update(
      { isDeleteLadImp: true },
      {
        where: { lad_user_id: userId, lad_trading_mode: tradingMode },
        transaction,
      }
    );

    await dd_ladders_definition.update(
      { isDeleteLadDef: true },
      { where: { lad_definition_user_id: userId }, transaction }
    );

    await dd_orders.update(
      { isDeletedOrders: true },
      {
        where: { order_user_id: userId, order_trading_mode: tradingMode },
        transaction,
      }
    );

    await dd_trades.update(
      { isDeleteTrade: true },
      {
        where: { trade_user_id: userId, trade_trading_mode: tradingMode },
        transaction,
      }
    );

    await dd_positions.update(
      { isDeletedPosition: true },
      {
        where: { postn_user_id: userId, postn_trading_mode: tradingMode },
        transaction,
      }
    );

    await dd_user_activity.update(
      { isDeleteUserActivity: true },
      {
        where: { act_user_id: userId, activity_trading_mode: tradingMode },
        transaction,
      }
    );

    await dd_user_stock.update(
      { isDeleteUserStock: true },
      { where: { user_id: userId }, transaction }
    );

    await dd_watchlist.update(
      { isDeleteWatchList: true },
      { where: { wl_reg_id: userId }, transaction }
    );

    await deleteSelectedStock({ ss_reg_id: userId });

    await dd_user_account_details.update(
      { isAccountDetailsDeleted: true },
      {
        where: { account_user_id: userId, account_trading_mode: tradingMode },
        transactionForRegistrationTable,
      }
    );

    const isCreated = await dd_user_account_details.create(
      {
        account_funds_in_play: 0.0,
        account_cash_left: 0.0,
        account_cash_deposit: 0.0,
        account_unallocated_cash: 0.0,
        account_cash_for_new_ladders: 0.0,
        account_cash_left_in_ladders: 0.0,
        account_cash_needed_for_active_ladders: 0.0,
        account_extra_cash_left: 0.0,
        account_extra_cash_generated: 0.0,
        account_unsold_stocks_cash_gain: 0.0,
        account_cash_needed_for_inactive_ladders: 0.0,
        account_selected_tickers_count: 0,
        account_active_ladders_count: 0,
        account_inactive_ladders_count: 0,
        account_open_orders_count: 0,
        account_realized_profit: 0.0,
        account_user_id: userId,
        recent_run: recent_run?.recent_run_id,
        account_trading_mode: tradingMode,
        account_cash_gain: 0,
      },
      { transactionForRegistrationTable }
    );
    console.log("here is the iscreated value", isCreated);
    await transactionForRegistrationTable.commit();
    return recent_run?.recent_run_id;
  } catch (err) {
    await transactionForRegistrationTable.rollback();
    console.error("Error in resetAccountParameters: ", err);
    throw err;
  }
};

const retainLadder = async (
  res,
  recentRun,
  ladderDetails,
  ladTickerId,
  transaction
) => {
  try {
    console.log("here is the ticker id", ladderDetails.lad_ticker_id);
    const stock = await dd_stock.findOne({
      attributes: ["ticker_price"],
      where: { ticker_id: ladTickerId },
    });
    const ladderParameters = calculateLadderParameters(
      ladderDetails,
      stock.ticker_price
    );
    await createRetainLadder(
      res,
      recentRun,
      ladderDetails.lad_user_id,
      ladderParameters,
      ladTickerId,
      ladderDetails.lad_trading_mode,
      transaction,
      ladderDetails.continue_trading_after_hitting_target_price
    );
    return ladderParameters;
  } catch (err) {
    console.error("Error in retainLadder: ", err);
    throw err;
  }
};

function calculateLadderParameters(ladderDetails, currentPrice) {
  console.log("Starting calculateLadderParameters...");
  console.log("Input ladderDetails:", ladderDetails);
  console.log("Current Price:", currentPrice);

  const targetMultiplier = convertToCurrency(
    ladderDetails.target_price_multiplier
  );
  let stepSize = convertToCurrency(ladderDetails.lad_step_size);
  const cashAssigned = convertToCurrency(ladderDetails.lad_cash_assigned);
  const initialBuyPrice = convertToCurrency(currentPrice);
  const orderSizeFromDetails = convertToCurrency(
    ladderDetails.lad_default_buy_sell_quantity
  );
  let orderSize = orderSizeFromDetails;

  console.log("Target Multiplier:", targetMultiplier);
  console.log("Step Size:", stepSize);
  console.log("Cash Assigned:", cashAssigned);
  console.log("Initial Buy Price:", initialBuyPrice);
  console.log("Order Size from Details:", orderSizeFromDetails);

  const differenceBetweenOrderPriceAndCurrentPrice =
    initialBuyPrice - convertToCurrency(ladderDetails.lad_initial_buy_price);

  console.log(
    "Difference Between Order Price and Current Price:",
    differenceBetweenOrderPriceAndCurrentPrice
  );

  const stepMultipler = Math.ceil(
    differenceBetweenOrderPriceAndCurrentPrice / stepSize
  );
  console.log("Step Multiplier:", stepMultipler);

  const noOfStepsBelowAtThesePrice =
    ladderDetails.lad_num_of_steps_below + stepMultipler;
  console.log("No of Steps Below at This Price:", noOfStepsBelowAtThesePrice);

  const cashNeededAtThesePrice =
    (initialBuyPrice / 2) * orderSize * noOfStepsBelowAtThesePrice;
  console.log("Cash Needed at This Price:", cashNeededAtThesePrice);

  const initialBuyCash =
    ladderDetails.lad_cash_allocated - cashNeededAtThesePrice;
  console.log("Initial Buy Cash:", initialBuyCash);

  const initialBuyQuantity = Math.floor(initialBuyCash / initialBuyPrice);
  console.log("Initial Buy Quantity:", initialBuyQuantity);

  const actualBuyCash = initialBuyQuantity * initialBuyPrice;
  console.log("Actual Buy Cash:", actualBuyCash);

  const targetPrice =
    (initialBuyQuantity / orderSize) * stepSize + initialBuyPrice;
  console.log("Target Price:", targetPrice);

  let calculatedStepsAbove = initialBuyQuantity / orderSize;
  console.log("Calculated Steps Above:", calculatedStepsAbove);

  if (orderSize === 0) {
    let numOfStepsAbove = convertToCurrency(
      ladderDetails.lad_num_of_steps_above
    );
    if (numOfStepsAbove === 0) {
      numOfStepsAbove = 40; // Default fallback
    }
    orderSize = Math.floor(initialBuyQuantity / numOfStepsAbove);
    if (orderSize == 0) {
      orderSize = 1;
    }
    console.log("Adjusted Order Size:", orderSize);
  }

  if (stepSize == 0) {
    let numOfStepsAbove = 40;
    orderSize = Math.floor(initialBuyQuantity / numOfStepsAbove);
    if (orderSize == 0) {
      orderSize = 1;
    }
    calculatedStepsAbove = initialBuyQuantity / orderSize;
    stepSize = (targetPrice - initialBuyPrice) / (calculatedStepsAbove || 1);

    console.log("Adjusted Step Size:", stepSize);
  }

  const numberOfStepsBelow =
    stepSize > 0 ? Math.floor(initialBuyPrice / stepSize) : 0;
  console.log("Number of Steps Below:", numberOfStepsBelow);

  const cashNeeded = (initialBuyPrice / 2) * orderSize * numberOfStepsBelow;
  console.log("Cash Needed:", cashNeeded);

  const actualCashAllocated = actualBuyCash + cashNeeded;
  console.log("Actual Cash Allocated:", actualCashAllocated);

  console.log("Final Calculated Parameters:", {
    cashAssigned: Number(cashAssigned.toFixed(2)),
    targetPriceMultiplier: Number(targetMultiplier.toFixed(2)),
    initialBuyPrice: Number(initialBuyPrice.toFixed(2)),
    targetPrice: Number(targetPrice.toFixed(2)),
    initialBuyCash: Number(initialBuyCash.toFixed(2)),
    initialBuyQuantity,
    actualBuyCash: Number(actualBuyCash.toFixed(2)),
    orderSize: Number(orderSize.toFixed(2)),
    calculatedStepsAbove: Number(calculatedStepsAbove.toFixed(2)),
    stepSize: Number(stepSize.toFixed(2)),
    numberOfStepsBelow,
    cashNeeded: Number(cashNeeded.toFixed(2)),
    actualCashAllocated: Number(actualCashAllocated.toFixed(2)),
  });

  return {
    cashAssigned: Number(cashAssigned.toFixed(2)),
    targetPriceMultiplier: Number(targetMultiplier.toFixed(2)),
    initialBuyPrice: Number(initialBuyPrice.toFixed(2)),
    targetPrice: Number(targetPrice.toFixed(2)),
    initialBuyCash: Number(initialBuyCash.toFixed(2)),
    initialBuyQuantity,
    actualBuyCash: Number(actualBuyCash.toFixed(2)),
    orderSize: Number(orderSize.toFixed(2)),
    calculatedStepsAbove: Number(calculatedStepsAbove.toFixed(2)),
    stepSize: Number(stepSize.toFixed(2)),
    numberOfStepsBelow,
    cashNeeded: Number(cashNeeded.toFixed(2)),
    actualCashAllocated: Number(actualCashAllocated.toFixed(2)),
  };
}

const updateUserAccountDetails = async (userId, tradingMode, runId) => {
  try {
    const ladderDetails = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        isDeleteLadImp: false,
        lad_trading_mode: tradingMode,
      },
      raw: true,
    });

    if (!ladderDetails.length) {
      console.log("No ladders found for user.");
      return;
    }

    // Accumulate values to avoid multiple updates
    let totalFundsInPlay = 0;
    let totalUnallocatedCash = 0;
    let totalCashNeededForActiveLadders = 0;

    for (const ladder of ladderDetails) {
      console.log("here is the ladder: ", ladder);
      totalFundsInPlay += convertToCurrency(ladder.lad_cash_assigned);
      totalUnallocatedCash +=
        convertToCurrency(ladder.lad_cash_assigned) -
        convertToCurrency(ladder.lad_cash_allocated);
      totalCashNeededForActiveLadders += convertToCurrency(
        ladder.lad_cash_allocated
      );
    }

    console.log(
      "here is the totalFundsInPlay: ",
      totalFundsInPlay,
      totalUnallocatedCash,
      totalCashNeededForActiveLadders
    );
    // Perform a single update
    const isUpdated = await dd_user_account_details.update(
      {
        account_funds_in_play: totalFundsInPlay,
        account_cash_left: totalFundsInPlay,
        account_cash_deposit: totalFundsInPlay,
        account_unallocated_cash: totalUnallocatedCash,
        account_cash_for_new_ladders: totalUnallocatedCash,
        account_cash_left_in_ladders: 0.0,
        account_cash_needed_for_active_ladders: totalCashNeededForActiveLadders,
        account_extra_cash_left: 0.0,
        account_extra_cash_generated: 0.0,
        account_unsold_stocks_cash_gain: 0.0,
        account_cash_needed_for_inactive_ladders: 0.0,
        account_selected_tickers_count: 0,
        account_active_ladders_count: 0,
        account_inactive_ladders_count: 0,
        account_open_orders_count: 0,
        account_realized_profit: 0.0,
        recent_run: runId,
        account_trading_mode: tradingMode,
      },
      {
        where: {
          account_user_id: userId,
          account_trading_mode: tradingMode,
          isAccountDetailsDeleted: false,
        },
      }
    );

    console.log("User account details updated successfully:", isUpdated);
  } catch (err) {
    console.error("Error in updateUserAccountDetails:", err);
    throw err;
  }
};

// (async () => {
//   let ladderDetails = await dd_ladders_implementation.findOne({
//     where: { lad_id: 4516 },
//     raw: true,
//   });

//   if (ladderDetails) {
//     // Convert Sequelize object to plain JS object
//     let result = calculateLadderParameters(ladderDetails, 2);
//     console.log(result);
//   } else {
//     console.log("Ladder details not found.");
//   }
// })();
module.exports = {
  createRetainLadder,
  resetAccountParameters,
  updateUserAccountDetails,
  retainLadder,
};
