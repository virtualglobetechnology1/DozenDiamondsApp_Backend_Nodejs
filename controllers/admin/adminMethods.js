const { connect } = require("socket.io-client");
const { dd_ladders_implementation } = require("../../models/ladder/ladderModels.js");
const { dd_orders } = require("../../models/order/orderModel.js");
const { dd_stock } = require("../../models/stock/stockModel.js");
const { dd_user_stock } = require("../../models/stock/userStocksModel.js");
const { dd_trades } = require("../../models/trade/tradeModels.js");
const { dd_registrations } = require("../../util/associations.js");
const { errorResponse } = require("../errorhandler/responseHandler.js");
const { nodemailerAttachMultipleTbls } = require("../nodemailer.js");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion.js");
const { Op, Sequelize } = require("sequelize");
const { dd_positions } = require("../../models/position/positionModels.js");
const { handleLimitOrders, createOrder, createBuyOrderTradeRelation, createSellOrderTradeRelation, updateSellOrderTradeRelation } = require("../order/orderMethods.js");
const { fetchLadderStepSize, fetchDefaultBuySellQtyOfLadder } = require("../reuse/reuseable2Methods.js");
const { fetchLadderQuantity } = require("../reuse/reusableMethods.js");
const { checkWithPrice } = require("../order/orderGenerationMethods.js");
const { dd_user_account_details } = require("../../models/userAcount/userAccountModel.js");
const { dd_user_activity } = require("../../models/Activity/activityModel.js");
const { dd_orders_trades } = require("../../models/ordersTrades/ordersTradesModel.js");
const { dd_run } = require("../../models/run/runModel.js");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel.js");
const { dd_watchlist } = require("../../models/stock/watchListModel.js");
const { decrementWatchlistCount } = require("../watchList/watchListMethod.js");
const { dd_ladders_definition } = require("../../models/ladder/ladderDefinitationModel.js");
const { deleteSelectedStock } = require("../../db_query/selectStocksQuery.js");
const TradingService = require("../../broker/tradingService.js");
const BrokerageCalculator = require("../../broker/brokerageCalculation.js");
const { handleLimitOrdersValidations } = require("../order/orderValidationMethods.js");
const { findPreviousTradeId } = require("../trade/tradeMethods.js");
const { create_user_activity } = require("../activity/activityMethods.js");
const { dd_brokerage_and_taxes } = require("../../models/brokerageAndTaxes/brokerageAndTaxes.js");

const customCsvFunctionForBackupUsersTbl = async (finalResult, userID, csv_name, res) => {
  try {
    const userDetails = await dd_registrations.findOne({
      where: { reg_id: parseInt(userID) },
    });
    let userData = {};
    userData.email = userDetails.reg_email;
    userData.name = userDetails.reg_username;
    userData.message = `A CSV document is attached containing user ${csv_name} records.
                    Thank you for choosing our services. If you have any questions or require further assistance, please do
                    not hesitate to contact us.`;
    console.log(userData);
    const otherAttachments = [
      {
        filename: "csvLogo.png",
        path: global.__basedir + "/assets/csvLogo.png",
        cid: "csvLogo@123",
      },
    ];
    let emailSubject = `User-${csv_name.split("").join("")}-CSV`;
    let fileName = `${userDetails.reg_username}-${csv_name.split("").join("")}`;
    let selectedTemplate = "analytics";

    if (finalResult.length == 0) {
      return errorResponse(
        res,
        400,
        `No ${csv_name.toLowerCase()} data found`,
        {
          code: "NO_DATA_FOUND",
          description: `We could not find any ${csv_name.toLowerCase()} data matching your request.`,
          suggestion: "Please contact support for further assistance.",
        }
      );
    }

    nodemailerAttachMultipleTbls(
      finalResult,
      emailSubject,
      userData,
      fileName,
      selectedTemplate,
      otherAttachments
    );
  } catch (error) {
    throw error
  }
};

const findAllTradesOfUsingOrders = async (ladderIds) => {
  const executedBuyOrder = await dd_orders.findAll({
    where: {
      // order_ladder_id: lad_id,
      order_type: "BUY",
      order_status: "CLOSED",
      isDeletedOrders: false,
      order_ladder_id: { [Op.in]: ladderIds }
    },
    raw: true
  });

  // console.log("executedBuyOrder", executedBuyOrder, ladderIds);


  const orderIds = executedBuyOrder.map((order) => order.order_id);

  // console.log("orderIds", orderIds);
  let findAllTrades = await dd_trades.findAll({
    // attributes: ["trade_id", "trade_total_units", "trade_order_ticket_number", "trade_unsettled_trade_units", "trade_status"],
    where: {
      // trade_ladder_id: { [Op.in]: ladderIds },
      trade_order_ticket_number: { [Op.in]: orderIds },
      isDeleteTrade: false
    },
    order: [["createdAt", "ASC"]],
    raw: true
  });

  const seenOrders = new Set();
  const tradeIdsToDelete = [];

  for (const trade of findAllTrades) {
    if (seenOrders.has(trade.trade_order_ticket_number)) {
      console.log("DUPLICATE TRADE", trade.trade_id, trade.trade_order_ticket_number);
      tradeIdsToDelete.push(trade.trade_id); // delete 2nd, 3rd, ...
    } else {
      seenOrders.add(trade.trade_order_ticket_number); // keep first
    }
  }

  if (tradeIdsToDelete.length > 0) {
    await dd_trades.destroy({
      where: {
        trade_id: { [Op.in]: tradeIdsToDelete }
      }
    });
  }

  findAllTrades = await dd_trades.findAll({
    // attributes: ["trade_id", "trade_total_units", "trade_order_ticket_number", "trade_unsettled_trade_units", "trade_status"],
    where: {
      // trade_ladder_id: { [Op.in]: ladderIds },
      trade_order_ticket_number: { [Op.in]: orderIds },
      isDeleteTrade: false
    },
    order: [["createdAt", "ASC"]],
    raw: true
  });


  // await dd_trades.destroy({
  //   where: {
  //     trade_ladder_id: lad_id,
  //     trade_order_ticket_number: { [Op.notIn]: orderIds }
  //   },
  // });

  let idx = 0;
  for (const buyOrder of executedBuyOrder) {
    const trade = await dd_trades.findOne({
      where: {
        trade_order_ticket_number: buyOrder.order_id
      },
      raw: true
    });

    if (!trade) {
      console.log("TRAde not having");
      const createdTrade = await createTradeForBuyOrder(buyOrder, buyOrder.order_id, 0, 0);
      findAllTrades.splice(idx, 0, createdTrade);
    }
    idx++;
  }
  return findAllTrades;

}

const findAllTradesOfUsingOrdersForSplitOrder = async (ladderIds, spiltLadderId) => {
  const executedBuyOrder = await dd_orders.findAll({
    where: {
      // order_ladder_id: lad_id,
      order_type: "BUY",
      order_status: "CLOSED",
      isDeletedOrders: false,
      order_ladder_id: { [Op.in]: ladderIds }
    },
    raw: true
  });

  // console.log("executedBuyOrder", executedBuyOrder, ladderIds);


  const orderIds = executedBuyOrder.map((order) => order.order_id);

  // console.log("orderIds", orderIds);
  let findAllTrades = await dd_trades.findAll({
    // attributes: ["trade_id", "trade_total_units", "trade_order_ticket_number", "trade_unsettled_trade_units", "trade_status"],
    where: {
      // trade_ladder_id: { [Op.in]: ladderIds },
      trade_order_ticket_number: { [Op.in]: orderIds },
      // isDeleteTrade: false
    },
    order: [["createdAt", "ASC"]],
    raw: true
  });

  const tradeIdsToDelete = [];
  const seenOrder = {};

  for (const trade of findAllTrades) {
    if (!seenOrder[trade.trade_order_ticket_number]) {
      seenOrder[trade.trade_order_ticket_number] = trade.trade_ladder_id;
    } else {
      const ladderId = seenOrder[trade.trade_order_ticket_number];
      if (ladderId == trade.trade_ladder_id) {
        console.log("DUPLICATE TRADE", trade.trade_id, trade.trade_order_ticket_number);
        tradeIdsToDelete.push(trade.trade_id); // delete 2nd, 3rd, ...
      }
    }
  }

  if (tradeIdsToDelete.length > 0) {
    await dd_trades.destroy({
      where: {
        trade_id: { [Op.in]: tradeIdsToDelete },
        trade_ladder_id: spiltLadderId
      }
    });
  }

  await dd_trades.destroy({
    where: {
      trade_ladder_id: spiltLadderId
    }
  });

  findAllTrades = await dd_trades.findAll({
    where: {
      // trade_ladder_id: { [Op.in]: ladderIds },
      trade_order_ticket_number: { [Op.in]: orderIds },
      trade_ladder_id: { [Op.ne]: spiltLadderId },
      // isDeleteTrade: false
    },
    order: [["createdAt", "ASC"]],
    raw: true
  });


  // await dd_trades.destroy({
  //   where: {
  //     trade_ladder_id: lad_id,
  //     trade_order_ticket_number: { [Op.notIn]: orderIds }
  //   },
  // });

  let idx = 0;
  for (const buyOrder of executedBuyOrder) {
    const trade = await dd_trades.findOne({
      where: {
        trade_order_ticket_number: buyOrder.order_id
      },
      raw: true
    });


    if (!trade) {
      if (buyOrder.order_ladder_id != spiltLadderId) {
        console.log("TRAde__ having");
        const createdTrade = await createTradeForBuyOrder(buyOrder, buyOrder.order_id, 0, 0);
        findAllTrades.splice(idx, 0, createdTrade);
      }
    }
    idx++;
  }

  console.log("findAllTrades", findAllTrades);

  return findAllTrades;

}
// setTimeout(async() => {
//   console.log("CALLING for created trade");
//   await findAllTradesOfUsingOrders([6367, 6554, 6567])
// }, 5000)


const calculateRealizedProfitAndUnsoldStocksCashGain = async (
  soldUnits,
  orderExecutionPrice,
  ladderId,
  totalExtraCashGenerated,
  tradeList,
  trade_idx,
  lad_current_quantity
) => {

  let unitsSoldInThisOrder = -soldUnits;
  const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, {
    attributes: ["lad_current_quantity", "lad_recent_trade_id"],
    raw: true,
  });

  ladderDetails.lad_current_quantity = convertToUnits(lad_current_quantity);
  console.log("lad_current_quantity", lad_current_quantity, unitsSoldInThisOrder, trade_idx);

  let recent_trade_idx = trade_idx;

  if (ladderDetails.lad_current_quantity >= unitsSoldInThisOrder) {
    let remainingQtyToSettle = unitsSoldInThisOrder;

    let currentTradeId = recent_trade_idx;
    let totalRealizedProfit = 0;
    let totalUnsoldStockCashGain = 0;
    while (remainingQtyToSettle > 0) {
      const tradeDetails = findLatestTrades(tradeList, currentTradeId);
      // console.log("currentTradeId", currentTradeId);
      // console.log("trade_idx", trade_idx);
      console.log("tradeDetails", tradeDetails);
      // console.log("tradeList", tradeList);


      const tradeDetailsFromDB = await dd_trades.findByPk(tradeDetails.trade_id, {
        raw: true,
      });

      // console.log("tradeDetailsFromDB", tradeDetailsFromDB);

      let availableQtyInTrade = tradeDetailsFromDB.trade_unsettled_trade_units;

      if (availableQtyInTrade > 0) {
        let qtyToSettle = Math.min(availableQtyInTrade, remainingQtyToSettle);

        console.log("qtyToSettle", qtyToSettle);


        let currentRealizedProfitOfTrade = convertToCurrency(
          tradeDetailsFromDB.trade_realized_profit
        );
        let realizedProfitForThisTrade =
          (orderExecutionPrice -
            convertToCurrency(tradeDetailsFromDB.trade_execution_price)) *
          qtyToSettle;
        let newRealizedProfitForATrade =
          currentRealizedProfitOfTrade + realizedProfitForThisTrade;

        totalRealizedProfit += realizedProfitForThisTrade;

        let extraCashGeneratedForThisTrade =
          totalExtraCashGenerated * (qtyToSettle / unitsSoldInThisOrder);
        let newExtraCashGeneratedForTheTrade =
          convertToCurrency(tradeDetailsFromDB.trade_extra_cash_generated) +
          extraCashGeneratedForThisTrade;

        await dd_trades.update(
          {
            trade_realized_profit: newRealizedProfitForATrade,
            trade_extra_cash_generated: newExtraCashGeneratedForTheTrade,
          },
          { where: { trade_id: tradeDetails.trade_id } }
        );
        const newTradeExecutionPrice = (-convertToCurrency(tradeDetailsFromDB.trade_cash_gain) / convertToUnits(tradeDetailsFromDB.trade_total_units));
        console.log("newTradeExecutionPrice___________", newTradeExecutionPrice, qtyToSettle, realizedProfitForThisTrade,);

        totalUnsoldStockCashGain +=
          convertToCurrency(newTradeExecutionPrice) * qtyToSettle;
        remainingQtyToSettle -= qtyToSettle;
        // console.log("availableQtyInTrade, remainingQtyToSettle, qtyToSettle", availableQtyInTrade, remainingQtyToSettle, qtyToSettle);
        availableQtyInTrade = availableQtyInTrade - qtyToSettle;

        console.log("availableQtyInTrade", availableQtyInTrade);


        if (availableQtyInTrade > 0) {
          await dd_trades.update(
            {
              trade_unsettled_trade_units: Sequelize.literal(`trade_unsettled_trade_units - ${qtyToSettle}`),
              trade_settled_trade_units: Sequelize.literal(`trade_settled_trade_units + ${qtyToSettle}`),
            },
            { where: { trade_id: tradeDetailsFromDB.trade_id } }
          );

          // console.log("tradeDetailsFromDB.trade_unsettled_trade_units", convertToUnits(tradeDetailsFromDB.trade_unsettled_trade_units) - qtyToSettle);

        } else {
          await dd_trades.update(
            { trade_status: "SETTLED", },
            { where: { trade_id: tradeDetailsFromDB.trade_id } }
          );
          tradeList.splice(currentTradeId, 1);
          currentTradeId--;
        }
      }
    }
    return { totalRealizedProfit, totalUnsoldStockCashGain, currentTradeId, tradeList };
  } else {
    // return errorResponse(
    //   res,
    //   new InternalServerError(
    //     error.message,
    //     500,
    //     "An unexpected error occurred while saving Ladder Definition."
    //   ),
    //   req.url
    // );
  }
};


const toCreateNewOrderByExecutedOrder = async (order_id = 154304) => {
  const executedOrder = await dd_orders.findByPk(order_id);
  const orderToCancelOrderId = await dd_orders.findOne({
    attributes: ["order_id"],
    where: {
      previous_ladder_order_id: executedOrder.previous_ladder_order_id,
      order_id: { [Op.ne]: executedOrder.order_id },
    },
    raw: true
  });

  const ladderStepSize = await fetchLadderStepSize(executedOrder.order_ladder_id);

  const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(executedOrder.order_ladder_id);

  // cancel the order
  await dd_orders.update({ order_status: "CANCELED" }, { where: { order_id: orderToCancelOrderId.order_id } });

  const sellOrderObject = {
    order_type: "SELL",
    order_status: "OPEN",
    order_ladder_name: executedOrder.order_ladder_name,
    order_user_id: executedOrder.order_user_id,
    order_position_id: executedOrder.order_position_id,
    order_ladder_id: executedOrder.order_ladder_id,
    order_automated: 1,
    order_open_price: convertToCurrency(executedOrder.order_open_price) + convertToCurrency(ladderStepSize),
    order_trading_mode: executedOrder.order_trading_mode,
    order_units: -ladderDefaultBuySellQty,
    order_closed_units: 0,
    order_cash_gain: 0,
    order_realized_profit: 0,
    order_exchange: executedOrder.order_exchange,
    order_ticker_id: executedOrder.order_ticker_id,
    order_stock_name: executedOrder.order_stock_name,
    previous_ladder_order_id: executedOrder.order_id,
    cumulative_executed_orders:
      executedOrder.cumulative_executed_orders + 1 || 0,
    order_settled_trade_units: 0,
    order_unsettled_trade_units: 0,
    order_lad_unsold_stocks_cash_gain: 0.0,
  };

  // create sell order
  await createOrder(sellOrderObject, executedOrder.order_trading_mode);

  const buyOrderObject = {
    order_type: "BUY",
    order_status: "OPEN",
    order_ladder_name: executedOrder.order_ladder_name,
    order_user_id: executedOrder.order_user_id,
    order_position_id: executedOrder.order_position_id,
    order_ladder_id: executedOrder.order_ladder_id,
    order_automated: 1,
    order_open_price: convertToCurrency(executedOrder.order_open_price) - convertToCurrency(ladderStepSize),
    order_trading_mode: executedOrder.order_trading_mode,
    order_units: ladderDefaultBuySellQty,
    order_closed_units: 0,
    order_cash_gain: 0,
    order_realized_profit: 0,
    order_exchange: executedOrder.order_exchange,
    order_ticker_id: executedOrder.order_ticker_id,
    order_stock_name: executedOrder.order_stock_name,
    previous_ladder_order_id: executedOrder.order_id,
    cumulative_executed_orders:
      executedOrder.cumulative_executed_orders + 1 || 0,
    order_settled_trade_units: 0,
    order_unsettled_trade_units: 0,
    order_lad_unsold_stocks_cash_gain: 0.0,
  };

  // create buy order
  await createOrder(buyOrderObject, executedOrder.order_trading_mode);



}

const findLatestTrades = (tradeList, idx) => {
  return tradeList[idx];
}

const checkPriceData = async () => {

  const result1 = await checkWithPrice(
    convertToCurrency(58.79),
    1263,
    55.81000,
    58.79,
    Math.abs(-116),
    116,
    "1.49",
    116
  );
  console.log("result1", result1);

  const resultDo = await checkWithPrice(
    convertToCurrency(58.79),
    322,
    61.77,
    58.79,
    Math.abs(-116),
    116,
    1.49,
    116
  );

  console.log("resultDo", resultDo);

  const result2 = await checkWithPrice(
    convertToCurrency(116.86),
    1759,
    116.86,
    111.58,
    156,
    156,
    2.64,
    156
  );
  console.log(result2);

  const result3 = await checkWithPrice(
    convertToCurrency(119.5),
    1000,
    119.5,
    114.22,
    156,
    156,
    2.64,
    156
  );
  console.log(result3);

}



const correctRealTimeAccountOfAllUser = async () => {
  try {
    const userAccDetails = await dd_user_account_details.findAll({
      where: {
        account_user_id: 8722,
        account_trading_mode: "REALTIME-PAPER",
        isAccountDetailsDeleted: false
      },
      raw: true
    });

    console.log("total account", userAccDetails.length);

    let cnt = 0;
    for (const user of userAccDetails) {
      cnt++;
      console.log("current account", cnt);

      const ladderList = await dd_ladders_implementation.findAll({
        where: {
          lad_user_id: user.account_user_id,
          lad_status: "ACTIVE",
          lad_trading_mode: "REALTIME-PAPER",
          isDeleteLadImp: false,
        },
        raw: true
      });


      const userId = user.account_user_id;
      const multipleLadderOfSamePostn = [];
      for (const ladder of ladderList) {
        const ladderId = ladder.lad_id;
        await extraCashGenerator(ladderId);
        await updateOrderTradeId(ladderId);
      }

      const positionDetails = await dd_positions.findAll({
        attributes: ["postn_id"],
        where: {
          postn_user_id: userId,
          postn_position_status: "OPEN",
          isDeletedPosition: false,
          postn_trading_mode: "REALTIME-PAPER"
        },
        raw: true
      })

      for (const postn of positionDetails) {
        const postn_id = postn.postn_id;
        console.log("postn_id_____", postn_id);

        const ladderList = await dd_ladders_implementation.findAll({
          attributes: ["lad_id"],
          where: {
            lad_position_id: postn_id,
            lad_status: "ACTIVE",
            lad_trading_mode: "REALTIME-PAPER",
            isDeleteLadImp: false,
          },
          raw: true
        });

        if (ladderList.length > 0) {
          multipleLadderOfSamePostn.push(postn_id)
        }
      }

      // update position having more than one ladder of same position
      for (const postnId of multipleLadderOfSamePostn) {
        console.log("multipleLadderOfSamePostn", multipleLadderOfSamePostn);
        await updatePositionParameters(postnId);
        console.log("position updated");
      }

      await updateAccountParameters(userId);

    }

  } catch (error) {
    console.log("error in correctRealTimeAccountOfAllUser", error);
  }

}

const extraCashGenerator = async (lad_id = 4538) => {
  try {
    // Fetch ladders for the current user
    const ladder = await dd_ladders_implementation.findOne({
      // attributes: [
      //   "lad_last_trade_order_price",
      //   "lad_step_size",
      //   "lad_default_buy_sell_quantity",
      //   "lad_id",
      // ],
      where: { lad_id: lad_id },
      raw: true,
    });

    // Fetch orders related to the current ladder
    const orderDetails = await dd_orders.findAll({
      where: { order_status: "CLOSED", order_ladder_id: ladder.lad_id, isDeletedOrders: false },
      raw: true,
    });


    let cumulative_executed_orders = 0;
    let order_extra_cash_generated = 0;
    let cumulative_cash_gain = 0;
    let lad_current_quantity = 0;
    let lad_recent_order_id = null;
    let lad_recent_trade_id = null;
    let lad_cash_needed = 0;
    let lad_cash_left = 0;
    let lad_last_trade_order_price = 0;
    let lad_executed_orders = 0;

    let trade_idx = -1;
    let findAllTrades = await findAllTradesOfUsingOrders(lad_id);

    if (orderDetails.length > 1) {
      let totalExtraCashGenerated = 0;
      let previousOrderPrice = orderDetails[0].order_open_price;
      let i = 0;
      for (const order of orderDetails) {
        lad_current_quantity += convertToUnits(order.order_closed_units);
        lad_recent_order_id = order.order_id;
        order.order_cash_gain = - (convertToCurrency(order.order_closed_units) * convertToCurrency(order.order_execution_price));
        cumulative_cash_gain += Number(order.order_cash_gain);
        cumulative_executed_orders++;
        lad_executed_orders++;
        lad_last_trade_order_price = order.order_open_price;
        if (i == 0) {
          if (order.order_type == "BUY") {
            trade_idx++;
            const findLatestTrade = findLatestTrades(findAllTrades, trade_idx);
            const updateTradData = {
              trade_cash_gain: order.order_cash_gain,
              trade_extra_cash_generated: 0,
              trade_unsettled_trade_units: order.order_units,
              next_trade_id: null,
              trade_realized_profit: 0,
              trade_execution_price: order.order_execution_price,
            }
            await dd_trades.update(updateTradData, { where: { trade_id: findLatestTrade.trade_id } });

            const updateData = {};
            updateData.lad_unsold_stock_cash_gain = order.order_cash_gain;
            updateData.lad_realized_profit = 0;
            await dd_ladders_implementation.update(updateData, { where: { lad_id: lad_id } });

          }

          i++;
          continue;
        }

        let cashGainForCurrentOrder = Number(order.order_cash_gain);
        let cashNeededOfPreviousOrder =
          (Math.pow(convertToCurrency(previousOrderPrice), 2) *
            ladder.lad_default_buy_sell_quantity) /
          convertToCurrency(ladder.lad_step_size) /
          2;


        let cashNeededForCurrentOrder =
          (Math.pow(convertToCurrency(order.order_open_price), 2) *
            ladder.lad_default_buy_sell_quantity) /
          convertToCurrency(ladder.lad_step_size) /
          2;

        // console.log("cashNeededForCurrentOrder", cashNeededForCurrentOrder);


        let extraCashGeneratedForCurrentOrder =
          cashNeededOfPreviousOrder -
          cashNeededForCurrentOrder +
          cashGainForCurrentOrder;



        console.log("previousOrderPrice,", previousOrderPrice);
        console.log("cashNeededOfPreviousOrder, cashNeededForCurrentOrder,cashGainForCurrentOrder", cashNeededOfPreviousOrder, cashNeededForCurrentOrder, cashGainForCurrentOrder, cashNeededOfPreviousOrder - cashNeededForCurrentOrder);
        console.log("extraCashGeneratedForCurrentOrder order.order_id", extraCashGeneratedForCurrentOrder, order.order_id);
        // console.log("____________________________________________");
        order_extra_cash_generated += (convertToCurrency(extraCashGeneratedForCurrentOrder.toFixed(2)));
        lad_cash_needed = cashNeededForCurrentOrder;
        // console.log("cashNeededForCurrentOrder", cashNeededForCurrentOrder);

        if (order.order_type == "BUY") {
          let previous_trade_id = null;
          if (trade_idx >= 0) {
            const previousTrade = findAllTrades[trade_idx];
            previous_trade_id = previousTrade.trade_id;
          }
          trade_idx++;
          const findLatestTrade = findLatestTrades(findAllTrades, trade_idx);
          // findLatestTrade.trade_cash_gain = cashGainForCurrentOrder;
          // findLatestTrade.trade_extra_cash_generated = extraCashGeneratedForCurrentOrder;

          const updateTradData = {
            trade_cash_gain: cashGainForCurrentOrder,
            trade_extra_cash_generated: extraCashGeneratedForCurrentOrder,
            trade_unsettled_trade_units: order.order_units,
            trade_previous_trade_id: previous_trade_id,
            trade_execution_price: order.order_execution_price,
            next_trade_id: null,
            trade_realized_profit: 0,
          }
          await dd_trades.update({ next_trade_id: findLatestTrade.trade_id }, { where: { trade_id: previous_trade_id } })
          await dd_trades.update(updateTradData, { where: { trade_id: findLatestTrade.trade_id } });
          lad_recent_trade_id = findLatestTrade.trade_id;

          const ladderDetails = await dd_ladders_implementation.findByPk(lad_id);
          const updateData = {};
          updateData.lad_unsold_stock_cash_gain = convertToCurrency(ladderDetails.lad_unsold_stock_cash_gain) + convertToCurrency(order.order_cash_gain);
          await dd_ladders_implementation.update(updateData, { where: { lad_id: lad_id } });

          // console.log("updateData.lad_unsold_stock_cash_gain", updateData.lad_unsold_stock_cash_gain);

        } else {
          const { totalRealizedProfit, totalUnsoldStockCashGain, currentTradeId, tradeList } = await calculateRealizedProfitAndUnsoldStocksCashGain(
            order.order_closed_units,
            order.order_execution_price,
            lad_id,
            extraCashGeneratedForCurrentOrder,
            findAllTrades,
            trade_idx,
            lad_current_quantity
          );
          const ladderDetails = await dd_ladders_implementation.findByPk(lad_id);
          const updateData = {};

          updateData.lad_realized_profit = convertToCurrency(ladderDetails.lad_realized_profit) + convertToCurrency(totalRealizedProfit);
          updateData.lad_unsold_stock_cash_gain = convertToCurrency(ladderDetails.lad_unsold_stock_cash_gain) + convertToCurrency(totalUnsoldStockCashGain);

          // console.log("updateData.lad_realized_profit", updateData.lad_realized_profit);
          // console.log("updateData.lad_unsold_stock_cash_gain", updateData.lad_unsold_stock_cash_gain);
          await dd_orders.update(
            { order_realized_profit: totalRealizedProfit },
            { where: { order_id: order.order_id } }
          );
          await dd_ladders_implementation.update(updateData, { where: { lad_id: lad_id } });
          trade_idx = currentTradeId;
          lad_recent_trade_id = findAllTrades[trade_idx].trade_id;
        }

        console.log("extraCashGeneratedForCurrentOrder", extraCashGeneratedForCurrentOrder);

        await dd_orders.update(
          {
            order_extra_cash_generated: extraCashGeneratedForCurrentOrder,
            cumulative_extra_cash_generated_in_ladder: order_extra_cash_generated,
            cumulative_executed_orders: cumulative_executed_orders,
            cumulative_cash_gain: cumulative_cash_gain,
            order_lad_current_quantity: lad_current_quantity,
            order_cash_gain: order.order_cash_gain,
          },
          { where: { order_id: order.order_id } }
        );

        if (extraCashGeneratedForCurrentOrder < 0) {
          extraCashGeneratedForCurrentOrder = 0;
        }

        totalExtraCashGenerated += Number(
          extraCashGeneratedForCurrentOrder
        );

        previousOrderPrice = order.order_open_price;

      }
      console.log("lad_last_trade_order_price", lad_last_trade_order_price);


      console.log(
        `Total Extra Cash Generated for Ladder ID ${ladder.lad_id
        }: ${totalExtraCashGenerated.toFixed(2)}`
      );

      lad_cash_left = convertToCurrency(ladder.lad_cash_allocated) - convertToCurrency(lad_cash_needed);

      console.log("totalExtraCashGenerated", totalExtraCashGenerated);
      console.log("cumulative_cash_gain", cumulative_cash_gain);
      console.log("cumulative_executed_orders", cumulative_executed_orders);
      console.log("lad_current_quantity", lad_current_quantity);
      console.log("lad_recent_order_id", lad_recent_order_id);
      console.log("lad_cash_left", lad_cash_left);
      console.log("lad_cash_needed", lad_cash_needed);
      console.log("lad_last_trade_order_price", lad_last_trade_order_price);
      const openOrderCnt = await dd_orders.count({ where: { order_status: "OPEN", order_ladder_id: lad_id, isDeletedOrders: false } });
      const [updatedRowCount] = await dd_ladders_implementation.update(
        {
          lad_extra_cash_generated: totalExtraCashGenerated.toFixed(2),
          lad_cash_gain: cumulative_cash_gain.toFixed(2),
          lad_executed_orders: cumulative_executed_orders,
          lad_current_quantity: lad_current_quantity,
          lad_recent_order_id: lad_recent_order_id,
          lad_cash_left: lad_cash_left,
          lad_cash_needed: lad_cash_needed,
          lad_last_trade_order_price: lad_last_trade_order_price,
          lad_recent_trade_id: lad_recent_trade_id,
          no_of_orders: lad_executed_orders,
          lad_open_orders: openOrderCnt
        },
        { where: { lad_id: ladder.lad_id } }
      );

      const updatedLadderDetails = await dd_ladders_implementation.findByPk(lad_id, { raw: true });

      const ladderCnt = await dd_ladders_implementation.count({ where: { lad_position_id: ladder.lad_position_id } });

      const position_details = await dd_positions.findOne({ where: { postn_id: ladder.lad_position_id } });
      const postn_average_purchase_price = -convertToCurrency(updatedLadderDetails.lad_cash_gain) / convertToUnits(updatedLadderDetails.lad_current_quantity);

      position_details.postn_cash_gain = updatedLadderDetails.lad_cash_gain;//
      position_details.postn_realized_profit = updatedLadderDetails.lad_realized_profit;
      position_details.postn_average_purchase_price = postn_average_purchase_price;
      position_details.postn_total_quantity = updatedLadderDetails.lad_current_quantity;
      position_details.postn_cash_needed = updatedLadderDetails.lad_cash_needed;//
      position_details.postn_extra_cash_generated = updatedLadderDetails.lad_extra_cash_generated;//
      position_details.postn_unsold_stock_cash_gain = updatedLadderDetails.lad_unsold_stock_cash_gain;//
      position_details.postn_last_executed_price = updatedLadderDetails.lad_last_trade_order_price;//
      position_details.postn_number_of_ladders = ladderCnt;//

      // console.log("ladderCnt", ladderCnt);
      await position_details.save();
      console.log("position_details", position_details);

      if (updatedRowCount > 0) {
        console.log(`✅ Ladder ${ladder.lad_id} updated successfully.`);
      } else {
        console.log(`⚠️ Ladder ${ladder.lad_id} update failed.`);
      }
    }



  } catch (error) {
    console.log("error", error);
  }
};

const updateOrderTradeId = async (ladderId = 7689) => {
  const tradeDetails = await dd_trades.findOne({
    where: {
      trade_status: 'UNSETTLED',
      trade_ladder_id: ladderId
    },
    order: [["createdAt", "DESC"]],
    raw: true,
  });

  try {
    if (tradeDetails) {
      const openOrderList = await dd_orders.findAll({
        where: {
          order_id: 208209,
          order_status: "CLOSED",
          isDeletedOrders: false,
          order_ladder_id: ladderId
        },
        raw: true
      });

      console.log("openOrderList", openOrderList);


      for (const order of openOrderList) {
        const checkOrderTrade = await dd_orders_trades.findOne({
          where: {
            ot_order_id: order.order_id,
          }
        })
        console.log("checkOrderTrade_", checkOrderTrade);

        if (checkOrderTrade) {
          const orderTradeId = await dd_orders_trades.update(
            {
              ot_trade_units: tradeDetails.trade_unsettled_trade_units,
              ot_order_status: "OPEN",
              ot_trade_id: tradeDetails.trade_id,
            },
            {
              where: {
                ot_order_id: order.order_id,
              }
            }
          );
        } else {
          console.log("In creating orderTrade");

          const previousTradeId = tradeDetails.trade_id;
          if (order.order_type == "BUY") {
            console.log("IN buy order trade relation");

            const orderList = { createOrderList: [order] }
            const ladderDetails = await dd_ladders_implementation.findByPk(order.order_ladder_id, { raw: true });
            await createBuyOrderTradeRelation(orderList, ladderDetails, previousTradeId);
          } else {
            const orderList = { createOrderList: [order] }
            const ladderDetails = await dd_ladders_implementation.findByPk(order.order_ladder_id, { raw: true });
            await createSellOrderTradeRelation(orderList, ladderDetails, previousTradeId);
          }
        }
      }
    }

    console.log("✅ order trade updated__________");
  } catch (error) {
    console.log("error in userId", tradeDetails.trade_user_id);
    console.log("error in user", error);

  }


}

const createOrderTradeIfNotExist = async (order, tradeDetails) => {
  const checkOrderTrade = await dd_orders_trades.findOne({
    where: {
      ot_order_id: order.order_id,
    }
  })
  // console.log("order.order_id", order.order_id, checkOrderTrade);

  if (checkOrderTrade) {
    // console.log("tradeDetails", tradeDetails);

    const orderTradeId = await dd_orders_trades.update(
      {
        ot_trade_units: tradeDetails.trade_unsettled_trade_units,
        ot_order_status: "OPEN",
        ot_trade_id: tradeDetails.trade_id,
      },
      {
        where: {
          ot_order_id: order.order_id,
        }
      }
    );
  } else {
    console.log("In creating orderTrade");

    const previousTradeId = tradeDetails.trade_id;
    if (order.order_type == "BUY") {
      console.log("IN buy order trade relation");
      const orderList = { createOrderList: [order] }
      const ladderDetails = await dd_ladders_implementation.findByPk(order.order_ladder_id, { raw: true });
      await createBuyOrderTradeRelation(orderList, ladderDetails, previousTradeId);
    } else {
      const orderList = { createOrderList: [order] }
      const ladderDetails = await dd_ladders_implementation.findByPk(order.order_ladder_id, { raw: true });
      await createSellOrderTradeRelation(orderList, ladderDetails, previousTradeId);
    }
  }


}

const updateAccountParameters = async (userId = 3859) => {
  const accountList = await dd_user_account_details.findAll({
    where: {
      account_user_id: userId,
      account_trading_mode: "REALTIME-PAPER",
      isAccountDetailsDeleted: false
    }
  });

  const tradingMode = "REALTIME-PAPER";

  console.log("accountList.length", accountList.length);

  let count = 0;

  for (const accountDetails of accountList) {
    const userId = accountDetails.account_user_id;
    console.log("updateAccountParameters count", count++, userId);

    const positionList = await dd_positions.findAll({
      where: {
        postn_user_id: userId,
        postn_position_status: "OPEN",
        isDeletedPosition: false,
        postn_trading_mode: tradingMode,
      }
    })

    const ladderList = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_status: "ACTIVE",
        lad_deleted: false,
        isDeleteLadImp: false,
        lad_trading_mode: tradingMode,

      },
      raw: true
    });

    const ladderActiveList = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_status: "ACTIVE",
        lad_deleted: false,
        isDeleteLadImp: false,
        lad_trading_mode: tradingMode,
      }
    });

    console.log("ladderActiveList", ladderActiveList);


    let totalRealizedProfit = 0;
    let total_extra_cash_left = 0;
    let total_extra_cash_generated = 0;
    let total_unsold_stocks_cash_gain = 0;

    for (const positionDetails of positionList) {
      totalRealizedProfit += convertToCurrency(positionDetails.postn_realized_profit);
      total_extra_cash_left += convertToCurrency(positionDetails.postn_extra_cash_generated);
      total_extra_cash_generated += convertToCurrency(positionDetails.postn_extra_cash_generated);
      total_unsold_stocks_cash_gain += convertToCurrency(positionDetails.postn_unsold_stock_cash_gain);
    }

    let allocatedCash = 0;
    let total_cash_needed = 0;
    for (const ladderDetails of ladderList) {
      allocatedCash += convertToCurrency(ladderDetails.lad_cash_allocated);
      total_cash_needed += convertToCurrency(ladderDetails.lad_cash_needed);
    }

    // let unallocatedCash = convertToCurrency(accountDetails.account_funds_in_play) - convertToCurrency(allocatedCash);
    let unallocatedCash = 0;

    let inactiveCashNeeded = 0;

    for (const ladderDetails of ladderActiveList) {
      // if (ladderDetails.lad_initial_buy_executed == false) {
      //   inactiveCashNeeded = inactiveCashNeeded + convertToCurrency(ladderDetails.lad_cash_allocated);
      // } else {
      //   inactiveCashNeeded = inactiveCashNeeded + convertToCurrency(ladderDetails.lad_cash_needed);
      // }
      // allocatedCash += convertToCurrency(ladderDetails.lad_cash_allocated);
      // total_cash_needed += convertToCurrency(ladderDetails.lad_cash_needed);
    }

    unallocatedCash = convertToCurrency(accountDetails.account_funds_in_play) - convertToCurrency(allocatedCash);
    console.log("convertToCurrency(allocatedCash),convertToCurrency(accountDetails.account_funds_in_play)", convertToCurrency(allocatedCash), convertToCurrency(accountDetails.account_funds_in_play));


    await dd_user_account_details.update(
      {
        account_cash_for_new_ladders: convertToCurrency(unallocatedCash) + convertToCurrency(total_extra_cash_generated),
        account_unallocated_cash: unallocatedCash,
        account_extra_cash_left: total_extra_cash_left,
        account_extra_cash_generated: total_extra_cash_generated,
        account_realized_profit: totalRealizedProfit,
        account_unsold_stocks_cash_gain: total_unsold_stocks_cash_gain,
        account_cash_needed_for_active_ladders: total_cash_needed,
        account_cash_needed_for_inactive_ladders: inactiveCashNeeded,
      },
      {
        where: {
          account_id: accountDetails.account_id
        }
      }
    );

    console.log("Account updated________");

  }
}

const orderTradesDetails = async () => {
  const ladderList = await dd_ladders_implementation.findAll({
    where: {
      lad_status: "ACTIVE",
      lad_trading_mode: "REALTIME-PAPER",
      lad_deleted: false,
      isDeleteLadImp: false,
    },
    raw: true
  });


  for (const ladder of ladderList) {
    const ladderId = ladder.lad_id;
    const openOrders = await dd_orders.findAll({
      where: {
        order_status: "OPEN",
        isDeletedOrders: false,
        order_ladder_id: ladderId
      },
      raw: true
    });

    for (const orderObject of openOrders) {
      const orderTrade = await dd_orders_trades.findOne({
        where: {
          ot_order_status: "OPEN",
          ot_order_id: orderObject.order_id
        }
      })

      if (!orderTrade) {
        console.log("❌ orderTrade not created of orderId, ladderId, userId", orderObject.order_id, orderObject.order_ladder_id, orderObject.order_user_id);
      }
    }

  }

  console.log("✅ Done reading orderTrades");

}


const updateOrderPrice = async () => {
  const orderList = await dd_orders.findAll({
    // attributes: ["order_id"],
    where: {
      order_ladder_id: 4985,
      isDeletedOrders: false,
      order_id: { [Op.gte]: 88888 }
    },
    raw: true
  })

  for (const order of orderList) {
    if (order.order_status == "CLOSED") {
      let sellPrice = null;
      let sellUnits = null;
      let buyUnits = null;
      let buyPrice = null;
      if (order.order_type == "SELL") {
        sellPrice = order.order_open_price;
        sellUnits = order.order_units;
        const nextBuy = await dd_orders.findOne({ where: { order_id: { [Op.ne]: order.order_id }, previous_ladder_order_id: order.previous_ladder_order_id } })
        buyPrice = nextBuy.order_open_price
        buyUnits = nextBuy.order_units;
        console.log("order.order_execution_price", order.order_execution_price, order.order_id);
        console.log("sellPrice", sellPrice);
        console.log("sellUnits", sellUnits);
        console.log("buyPrice", buyPrice);
        console.log("buyUnits", buyUnits);


        const result1 = await checkWithPrice(
          convertToCurrency(order.order_execution_price),
          1759,
          convertToCurrency(sellPrice),
          convertToCurrency(buyPrice),
          sellUnits,
          buyUnits,
          2.64,
          156
        );

        console.log(result1);


        const nextExecutedOrder = await dd_orders.findOne({ where: { order_id: order.next_ladder_order_id } })
        if (nextExecutedOrder) {
          if (nextExecutedOrder.order_type == "SELL") {
            const nextBuy = await dd_orders.findOne({ where: { order_id: { [Op.ne]: nextExecutedOrder.order_id }, previous_ladder_order_id: nextExecutedOrder.previous_ladder_order_id } })
            nextExecutedOrder.order_open_price = result1[0];
            nextExecutedOrder.order_units = -result1[1];
            nextExecutedOrder.order_closed_units = -result1[1];
            await nextExecutedOrder.save();

            nextBuy.order_open_price = result1[2];
            nextBuy.order_units = result1[3];
            nextBuy.order_closed_units = result1[3];
            await nextBuy.save();
          } else {
            const nextSell = await dd_orders.findOne({ where: { order_id: { [Op.ne]: nextExecutedOrder.order_id }, previous_ladder_order_id: nextExecutedOrder.previous_ladder_order_id } })
            nextSell.order_open_price = result1[0];
            nextSell.order_units = -result1[1];
            nextSell.order_closed_units = -result1[1];
            await nextSell.save();

            nextExecutedOrder.order_open_price = result1[2];
            nextExecutedOrder.order_units = result1[3];
            nextExecutedOrder.order_closed_units = result1[3];
            await nextExecutedOrder.save();
          }
        }

      }
      else {
        buyPrice = order.order_open_price;
        buyUnits = order.order_units;
        const nextSell = await dd_orders.findOne({ where: { order_id: { [Op.ne]: order.order_id }, previous_ladder_order_id: order.previous_ladder_order_id } })

        sellPrice = nextSell.order_open_price
        sellUnits = nextSell.order_units;
        console.log("order.order_execution_price", order.order_execution_price, order.order_id);
        console.log("sellPrice", sellPrice);
        console.log("sellUnits", sellUnits);
        console.log("buyPrice", buyPrice);
        console.log("buyUnits", buyUnits);

        const result1 = await checkWithPrice(
          convertToCurrency(order.order_execution_price),
          1759,
          convertToCurrency(sellPrice),
          convertToCurrency(buyPrice),
          sellUnits,
          buyUnits,
          2.64,
          156
        );

        console.log(result1);
        const nextExecutedOrder = await dd_orders.findOne({ where: { order_id: order.next_ladder_order_id } })
        if (nextExecutedOrder) {
          if (nextExecutedOrder.order_type == "SELL") {
            const nextBuy = await dd_orders.findOne({ where: { order_id: { [Op.ne]: nextExecutedOrder.order_id }, previous_ladder_order_id: nextExecutedOrder.previous_ladder_order_id } })
            nextBuy.order_open_price = result1[2];
            nextBuy.order_units = result1[3];
            nextBuy.order_closed_units = result1[3];
            await nextBuy.save();

            nextExecutedOrder.order_open_price = result1[0]
            nextExecutedOrder.order_units = -result1[1]
            nextExecutedOrder.order_closed_units = -result1[1]
            await nextExecutedOrder.save();

          } else {
            const nextSell = await dd_orders.findOne({ where: { order_id: { [Op.ne]: nextExecutedOrder.order_id }, previous_ladder_order_id: nextExecutedOrder.previous_ladder_order_id } })
            nextSell.order_open_price = result1[0]
            nextSell.order_units = -result1[1]
            nextSell.order_closed_units = -result1[1]
            await nextSell.save();

            nextExecutedOrder.order_open_price = result1[2];
            nextExecutedOrder.order_units = result1[3];
            nextExecutedOrder.order_closed_units = result1[3];
            await nextExecutedOrder.save();
          }
        }
      }
    }
  }
  // console.log(orderList);
}


const updateCashGain = async () => {
  const orderList = await dd_orders.findAll({
    where: {
      order_status: "CLOSED",
      order_ladder_id: 4985,
      isDeletedOrders: false,
      order_id: { [Op.gte]: 88888 }
    },
    raw: true
  })

  console.log("orderList.length", orderList.length);

  for (const order of orderList) {
    const cashGain = -convertToCurrency(order.order_execution_price) * convertToUnits(order.order_units);
    await dd_orders.update({ order_cash_gain: cashGain }, { where: { order_id: order.order_id } })
  }

}

const updatePositionParameters = async (postnId) => {
  const positionDetails = await dd_positions.findOne({
    where: {
      postn_id: postnId
    }
  });

  console.log("positionDetails.postn_ticker", positionDetails.postn_ticker);

  const ladderList = await dd_ladders_implementation.findAll({
    where: {
      lad_status: "ACTIVE",
      lad_position_id: postnId,
      isDeleteLadImp: false
    },
    raw: true
  });

  let totalPositionQty = 0;
  let total_postn_cash_allocated = 0;
  let total_postn_extra_cash_generated = 0;
  let total_postn_cash_needed = 0;
  let total_postn_unsold_stock_cash_gain = 0;
  let total_postn_cash_gain = 0;
  let total_postn_realized_profit = 0;
  let total_number_of_orders = 0;
  for (const ladderDetails of ladderList) {
    totalPositionQty = totalPositionQty + (convertToUnits(ladderDetails.lad_current_quantity) || 0);
    total_postn_cash_allocated += convertToCurrency(ladderDetails.lad_cash_allocated);
    total_postn_extra_cash_generated += convertToCurrency(ladderDetails.lad_extra_cash_generated);
    total_postn_cash_needed += convertToCurrency(ladderDetails.lad_cash_needed);
    total_postn_unsold_stock_cash_gain += convertToCurrency(ladderDetails.lad_unsold_stock_cash_gain);
    total_postn_cash_gain += convertToCurrency(ladderDetails.lad_cash_gain);
    total_postn_realized_profit += convertToCurrency(ladderDetails.lad_realized_profit);
    total_number_of_orders += convertToCurrency(ladderDetails.lad_executed_orders);
  }

  let postn_average_purchase_price = -(total_postn_cash_gain / totalPositionQty);

  console.log("totalPositionQty", totalPositionQty);
  console.log("total_postn_cash_allocated", total_postn_cash_allocated);
  console.log("total_postn_extra_cash_generated", total_postn_extra_cash_generated);
  console.log("total_postn_cash_needed", total_postn_cash_needed);
  console.log("total_postn_cash_gain", total_postn_cash_gain);
  console.log("total_postn_realized_profit", total_postn_realized_profit);
  console.log("total_number_of_orders", total_number_of_orders);
  console.log("postn_average_purchase_price", postn_average_purchase_price);

  positionDetails.postn_total_quantity = totalPositionQty;
  positionDetails.total_postn_cash_allocated = total_postn_cash_allocated;
  positionDetails.postn_extra_cash_generated = total_postn_extra_cash_generated;
  positionDetails.postn_cash_needed = total_postn_cash_needed;
  positionDetails.postn_unsold_stock_cash_gain = total_postn_unsold_stock_cash_gain;
  positionDetails.postn_cash_gain = total_postn_cash_gain;
  positionDetails.postn_realized_profit = total_postn_realized_profit;
  positionDetails.number_of_orders = total_number_of_orders;

  await positionDetails.save();
}


const updateExtraCashForAccount = async () => {
  const accountList = await dd_user_account_details.findAll({
    where: {
      account_trading_mode: "REALTIME-PAPER",
      isAccountDetailsDeleted: false
    }
  });



}

const createTradeForBuyOrder = async (orderDetails, orderId, tradeCashGain, tradeExtraCashGenerated, previousTradeId = null) => {
  const tradeObject = {
    trade_order_ticket_number: orderId,
    trade_type: orderDetails.order_type,
    trade_status: "UNSETTLED",
    trade_ladder_name: orderDetails.order_ladder_name,
    trade_position_id: orderDetails.order_position_id,
    trade_user_id: orderDetails.order_user_id,
    trade_ladder_id: orderDetails.order_ladder_id,
    trade_total_units: orderDetails.order_units,
    trade_execution_price: orderDetails.order_execution_price,
    trade_automated: 1,
    trade_trading_mode: orderDetails.order_trading_mode,
    trade_settled_trade_units: 0,
    trade_cash_gain: tradeCashGain,
    trade_realized_profit: 0,
    trade_exchange: orderDetails.order_exchange,
    trade_ticker_id: orderDetails.order_ticker_id,
    trade_ticker: orderDetails.order_stock_name,
    trade_unsettled_trade_units: orderDetails.order_units,
    trade_extra_cash_generated: tradeExtraCashGenerated,
    trade_previous_trade_id: previousTradeId,
    recent_run: orderDetails.recent_run,
  };

  const createdTrade = await dd_trades.create(tradeObject);
  return createdTrade;
}

const updateData = async () => {
  await dd_registrations.update(
    {
      reg_mobile: "+91-9284355802"
    },
    {
      where: {
        reg_id: 1103
      }
    }
  )
  console.log("updated__Data");

}



// setTimeout(async () => {
//   // await correctRealTimeAccountOfAllUser()
// }, 2000)
// setTimeout(async () => {
//   // await extraCashGenerator()
// }, 2000)
// setTimeout(async () => {
//   // await orderToDelete()
// }, 2000)




// setTimeout(async () => {
//   // await resetAllAccountsOtherThanInstructors()
// }, 2000)


const openOrderSee = async () => {
  const userIds = [3201, 3657, 3200, 3215, 3860, 3859];

  const ladderList = await dd_ladders_implementation.findAll({
    where: {
      lad_status: "ACTIVE",
      lad_trading_mode: "REALTIME-PAPER",
      isDeleteLadImp: false,
      lad_deleted: false,
      lad_user_id: { [Op.in]: userIds },
    }
  });
  let cnt = 0;
  for (const ladder of ladderList) {
    const openOrderList = await dd_orders.findAll({
      where: {
        order_ladder_id: ladder.lad_id,
        order_status: "OPEN",
        isDeletedOrders: false
      }
    });

    if (openOrderList.length > 0) {
      for (const order of openOrderList) {
        console.log(++cnt);
      }
    }
  }

  console.log("___END___");

}

const resetUserAccountData = async (userId, tradingMode) => {
  try {
    await dd_run.update(
      { Deleted: "yes" },
      {
        where: {
          userId: userId,
        },
      }
    );

    const runDetails = await dd_run.create(
      {
        userId: userId,
        TradingMode: tradingMode,
      },
    );

    await dd_recent_run.update(
      { recent_run_id: runDetails.run_id },
      { where: { user_id: userId, trading_mode: tradingMode } }
    );

    const recent_run = await dd_recent_run.findOne({
      where: { user_id: userId, trading_mode: tradingMode },
      raw: true,
    });
    const watchListCount = await dd_watchlist.findAll({
      attributes: ["wl_ticker_id"],
      where: {
        wl_reg_id: userId,
        trading_mode: tradingMode,
        isDeleteWatchList: false,
      },
      raw: true,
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
      }
    );

    await dd_ladders_definition.update(
      { isDeleteLadDef: true },
      { where: { lad_definition_user_id: userId } }
    );

    await dd_orders.update(
      { isDeletedOrders: true },
      {
        where: { order_user_id: userId, order_trading_mode: tradingMode },
      }
    );

    await dd_trades.update(
      { isDeleteTrade: true },
      {
        where: { trade_user_id: userId, trade_trading_mode: tradingMode },
      }
    );

    await dd_positions.update(
      { isDeletedPosition: true },
      {
        where: { postn_user_id: userId, postn_trading_mode: tradingMode },
      }
    );

    await dd_user_activity.update(
      { isDeleteUserActivity: true },
      {
        where: { act_user_id: userId, activity_trading_mode: tradingMode },
      }
    );

    const updateUserStock = await dd_user_stock.update(
      { isDeleteUserStock: true },
      { where: { user_id: userId, trading_mode: tradingMode } }
    );
    console.log("here is the update user stock: ", updateUserStock);

    await dd_watchlist.update(
      { isDeleteWatchList: true },
      { where: { wl_reg_id: userId, trading_mode: tradingMode } }
    );

    await deleteSelectedStock({ ss_reg_id: userId, trading_mode: tradingMode });

    await dd_user_account_details.update(
      { isAccountDetailsDeleted: true },
      {
        where: { account_user_id: userId, account_trading_mode: tradingMode },
      }
    );

    const isCreated = await dd_user_account_details.create(
      {
        account_funds_in_play: 1000000,
        account_cash_left: 1000000,
        account_cash_deposit: 1000000,
        account_unallocated_cash: 1000000,
        account_cash_for_new_ladders: 1000000,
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
      },
    );

    // console.log("isUpdated", isUpdated);

    await dd_registrations.update(
      { reg_trading_status: false },
      { where: { reg_id: userId } }
    );

    console.log(`user: ${userId} account reset done ✅`)
  } catch (error) {
    console.log("error", error);
  }
};


// setTimeout(async () => {
//   // await openOrderSee()
// }, 2000)


// setTimeout(async () => {
//   // const userIds = [3201, 3657, 3200, 3215, 3860, 3859];
//   // const userIds = [3859];

//   for (const userId of userIds) {
//     console.log("user:", userId);

//     const ladderList = await dd_ladders_implementation.findAll({
//       where: {
//         lad_user_id: userId,
//         isDeleteLadImp: false,
//         lad_deleted: false,
//         lad_status: "ACTIVE",
//       },
//       raw: true
//     });

//     console.log("ladderList.length", ladderList.length);
//     let ladCnt = 0;
//     for (const ladderDetails of ladderList) {
//       console.log("ladCnt",ladCnt++,ladderDetails.lad_id);

//       const openOrders = await dd_orders.findAll({
//         where: {
//           order_ladder_id: ladderDetails.lad_id,
//           order_status: "OPEN",
//           isDeletedOrders: false,
//         },
//         raw: true
//       });
//       console.log("openOrders.length",openOrders.length);
//       if (openOrders.length > 0) {
//         for (const order of openOrders) {
//           const checkOrderTrade = await dd_orders_trades.findOne({
//             where: {
//               ot_order_id: order.order_id,
//             }
//           })
//           if (checkOrderTrade) {
//             console.log("✅ order trade exist");
//           } else {
//             console.log("❌ order trade not exist for ladder: ", ladderDetails.lad_id);
//           }
//         }
//       }
//     }
//   }

// }, 2000)

const getOrderInformation = async () => {
  try {
    console.log("IN getOrderInformation");

    const orderId = 197511;
    const orderToCancel = await dd_orders.findByPk(orderId, { raw: true });
    console.log("orderToCancel", orderToCancel)
    if (orderToCancel && orderToCancel.broker_uid) {
      const user = {
        broker: "AngelOne",
        userId: orderToCancel.order_user_id,
      };
      const traTradingService = new TradingService(user);
      const orderStatusResponse = await traTradingService.getOrderDetails(
        orderToCancel
      );

      console.log("orderStatusResponse", orderStatusResponse);

      // if (orderStatusResponse.status == "rejected") {
      //   await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
      // } else {
      //   const cancelOrderResponse = await traTradingService.cancelOrder(
      //     orderToCancel
      //   );

      //   console.log(cancelOrderResponse, "cancelOrderResponse8142")
      //   if (cancelOrderResponse.status == true) {
      //     await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
      //   }
      // }
    } else {
      // if (orderToCancel.order_id) {
      //   await cancelOrderAndOrderTradesFromDb(orderToCancel.order_id);
      //   console.log("Order does not exist to cancel.");
      // }
    }
  } catch (error) {
    throw error;
  }
}

const updateSellOrderPrice = async (orderId = 197913) => {
  try {
    const orderDetails = await dd_orders.findByPk(orderId, { raw: true })
    // const user = { broker: "AngelOne", userId: orderDetails.order_user_id };
    // const tradingService = new TradingService(user);
    orderDetails.order_open_price = 335.25;
    // console.log("____orderDetails____", orderDetails);

    // return;

    // let modifyResponse = {};
    // if (orderDetails.broker_gtt_id) {
    //   modifyResponse = await tradingService.modifyGttOrder(orderDetails);
    // } else {
    //   modifyResponse = await tradingService.modifyOrder(orderDetails);
    // }

    // if (modifyResponse?.status == true) {
    // }
    await dd_orders.update(
      {
        order_open_price: orderDetails.order_open_price,
        order_units: -10,

      },
      { where: { order_id: orderDetails.order_id } }
    )

    console.log("Done updation price");


  } catch (error) {
    console.log("Error in updateSellOrder", error);

  }

}

const updateExtraCash = async () => {
  try {
    const ladderId = 6367;
    const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, { raw: true });
    const orderList = await dd_orders.findAll({
      where: {
        order_status: "CLOSED",
        order_ladder_id: ladderId,
        isDeletedOrders: false
      },
      raw: true
    });

    console.log("ladderDetails", ladderDetails);

    let d = convertToUnits(ladderDetails.lad_default_buy_sell_quantity);
    let s = convertToCurrency(ladderDetails.lad_step_size);
    let idx = 0;
    let stockToBuy = 0;
    let i = convertToUnits(ladderDetails.lad_initial_buy_quantity);
    let p01 = convertToCurrency(ladderDetails.lad_initial_buy_price);
    let stockOwn = 0;
    let cashNeeded = 0;
    let extraCash = 0;
    let cumulativeExtraCash = 0;

    for (const order of orderList) {
      const orderPrice = convertToCurrency(order.order_open_price);
      const units = convertToUnits(order.order_closed_units);
      const cashGain = convertToCurrency(order.order_cash_gain);
      stockOwn = stockOwn + units;
      const nb = orderPrice / s;
      const app = (p01 - (stockOwn - i) * s / d) / 2;
      console.log("app", order.order_id, app);
      if (idx == 0) {
        stockToBuy = nb * d;
        const cn = app * stockToBuy;
        cashNeeded = cn;
        console.log("cn", order.order_id, cn);
        console.log("stockToBuy", order.order_id, stockToBuy);
        // await dd_ladders_implementation.update(
        //   {
        //     future_stock_to_buy: stockToBuy,
        //     // lad_cash_needed: cashNeeded
        //   },
        //   { where: { lad_id: ladderId } }
        // )
        console.log("extraCash", order.order_id, extraCash);
        idx++;
        continue;
      }

      stockToBuy = stockToBuy - units;
      const cn = app * stockToBuy;
      extraCash = cashNeeded - cn + cashGain;
      cumulativeExtraCash = cumulativeExtraCash + extraCash;
      cashNeeded = cn;
      console.log("cn", order.order_id, cn);
      console.log("stockToBuy", order.order_id, stockToBuy);
      // await dd_orders.update(
      //   {
      //     order_extra_cash_generated: extraCash,
      //     cumulative_extra_cash_generated_in_ladder: cumulativeExtraCash
      //   },
      //   { where: { order_id: order.order_id } }
      // );
      // await dd_ladders_implementation.update(
      //   {
      //     future_stock_to_buy: stockToBuy,
      //     // lad_cash_needed: cashNeeded,
      //     // lad_extra_cash_generated: cumulativeExtraCash
      //   },
      //   { where: { lad_id: ladderId } }
      // );

      // await dd_positions.update(
      //   {
      //     postn_cash_needed: cashNeeded,
      //     postn_extra_cash_generated: cumulativeExtraCash,
      //   },
      //   { where: { postn_id: ladderDetails.lad_position_id } }
      // );

      console.log("extraCash", order.order_id, extraCash);
      idx++;
    }

    // const accountDetails = await dd_user_account_details.findOne({
    //   where: {
    //     account_user_id: ladderDetails.lad_user_id,
    //     isAccountDetailsDeleted: false,
    //     account_trading_mode: ladderDetails.lad_trading_mode
    //   }
    // })

    // await dd_user_account_details.update(
    //   {
    //     account_extra_cash_generated: cumulativeExtraCash,
    //     account_cash_needed_for_active_ladders: cashNeeded,
    //     account_cash_for_new_ladders: convertToCurrency(accountDetails.account_unallocated_cash) + cumulativeExtraCash
    //   },
    //   { where: { account_user_id: ladderDetails.lad_user_id, isAccountDetailsDeleted: false, account_trading_mode: ladderDetails.lad_trading_mode } }
    // );

  } catch (error) {
    console.log("Error in updating extra cash", error);
  }

}


const updateTradeExtraCash = async () => {
  await dd_trades.update(
    {
      trade_extra_cash_generated: 28.123076923075132 + 26.876923076924868
    },
    {
      where: {
        trade_id: 56131
      }
    }
  )
}


module.exports = {
  customCsvFunctionForBackupUsersTbl,
  extraCashGenerator
}



const calculateBrokerage = async () => {
  const brokerageCalculator = new BrokerageCalculator("Angel one");
  await brokerageCalculator.loadBrokerDetails();
  const orderDetails = await dd_orders.findByPk(197398, { raw: true });
  const orderClosedUnits = convertToUnits(orderDetails.order_closed_units);
  const orderExecutionPrice = convertToCurrency(orderDetails.order_execution_price);
  const units = Math.abs(orderClosedUnits);
  const price = convertToCurrency(orderExecutionPrice);
  // const orderDetails = await dd_orders.findByPk(orderId, {
  //   attributes: ["order_type"],
  //   raw: true,
  // });
  const brokerage = brokerageCalculator.calculationBrokerage(units, price);

  const tax_details = brokerageCalculator.taxCalculation(
    units,
    price,
    brokerage,
    orderDetails.order_type == "BUY" ? true : false
  );
  const updateData = {};
  updateData.actual_brokerage_cost = brokerage.toFixed(2);
  updateData.total_tax_cost = tax_details.total.toFixed(2);
  updateData.tax_details = tax_details
  console.log("___updateData_____", updateData);

}




function addAndWithdrawLadderCash(Ca) {
  if (false) {// is withdraw here is false
    Ca = -parseFloat(Ca);
  } else {
    Ca = parseFloat(Ca);
  }

  let T = 80;
  let quantities_hold = 3800;
  let old_step_size = 1;
  let current_price = 61;
  let orderSize = 200;

  let old_number_of_steps = (T - current_price) / old_step_size;

  let old_cash_needed = 372100;

  const values = calculateNewValues(
    true,
    5000,
    Ca,
    T,
    quantities_hold,
    25,
    61,
    old_cash_needed,
    current_price,
  );


  function calculateNewValues(
    ladInitialBuyExecuted,
    ladInitialBuyQuantity,
    Ca,
    T,
    stocks_owned,
    old_number_of_steps,
    old_number_of_steps_below,
    old_cash_needed,
    current_price) {

    let X = (Ca / current_price) * (2 * T - 2 * current_price) / (2 * T - current_price);
    let total_stocks_to_be_sold;
    if (!ladInitialBuyExecuted) {
      stocks_owned = ladInitialBuyQuantity;
    } else {
      console.log(`here is the ${stocks_owned} and ${X}`);
    }
    total_stocks_to_be_sold = Math.floor(stocks_owned + X);

    let d = false // isWithdraw == false
      ? Math.ceil(total_stocks_to_be_sold / old_number_of_steps)
      : Math.floor(total_stocks_to_be_sold / old_number_of_steps)
    let number_of_steps_above = total_stocks_to_be_sold / d;
    let step_size = (T - current_price) / number_of_steps_above;
    let calculated_number_of_steps_below = Math.floor(current_price / step_size)
    let c_used = (X * current_price) + (current_price / (2 * (old_number_of_steps_below * orderSize)));
    let x_new = Math.floor(X);
    let c_used_new = c_used;
    let d_new = d;
    let step_size_new = step_size;
    let na_new = number_of_steps_above;
    let nb_new = calculated_number_of_steps_below;
    let new_total_stocks_to_be_sold = total_stocks_to_be_sold;
    while (c_used_new <= Ca) {
      X = x_new;
      c_used = c_used_new;
      d = d_new;
      step_size = step_size_new;
      number_of_steps_above = na_new;
      calculated_number_of_steps_below = nb_new;
      total_stocks_to_be_sold = new_total_stocks_to_be_sold;
      x_new++;
      new_total_stocks_to_be_sold = Math.floor(stocks_owned + x_new)
      d_new = Math.floor(new_total_stocks_to_be_sold / number_of_steps_above)
      na_new = new_total_stocks_to_be_sold / d_new;
      step_size_new = (T - current_price) / na_new;
      nb_new = Math.floor(current_price / step_size_new);
      c_used_new = (x_new * current_price) + (current_price / 2 * (nb_new * d_new - old_number_of_steps_below * orderSize));
    }

    let extra_cash_generated_per_trade = d * step_size / 2;
    let new_cash_needed = calculated_number_of_steps_below * current_price / 2 * d;

    let cash_to_be_returned = Ca - (current_price * X + (new_cash_needed - old_cash_needed));

    if (true) {
      return {
        'cash_used': c_used,
        'number_of_steps_above': number_of_steps_above,
        'order_size': d,
        'final_stocks_to_be_bought': Math.floor(X),
        'cash_to_be_returned': cash_to_be_returned,
        'extra_cash_generated_per_trade': extra_cash_generated_per_trade,
        'new_cash_needed': new_cash_needed,
        'new_step_size': step_size,
      };
    } else {
      print("not executed $X and $stocks_owned");
      return {
        'cash_used': c_used,
        'number_of_steps_above': number_of_steps_above,
        'order_size': d,
        'initial_buy_quantity': X.floor() + stocks_owned,
        'cash_to_be_returned': cash_to_be_returned,
        'extra_cash_generated_per_trade': extra_cash_generated_per_trade,
        'new_cash_needed': new_cash_needed,
        'new_step_size': step_size,
      };
    }
  }
}

const fixRealLadderValues = async (userId = 3859) => {
  try {
    console.log("IN fix");

    const ladderList = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        // lad_trading_mode: "REAL",
        lad_id: 4538,
        // lad_status: "ACTIVE",
        isDeleteLadImp: false
      },
      raw: true
    });

    let acc_idx = -1;

    console.log("ladderList");

    for (const ladderDetails of ladderList) {
      acc_idx++;
      let currIdx = -1;
      let i = 0;
      let prevCn = 0;
      let totalExtraCashGenerated = 0;
      let lad_current_quantity = 0;

      // const ladderIds = ladderList.map((ladder) => ladder.lad_id);
      const ladderIds = [ladderDetails.lad_id]
      let trade_idx = -1;
      let findAllTrades = await findAllTradesOfUsingOrders(ladderIds);
      let cumulative_executed_orders = 0;
      let cumulativeExtraCashGenerated = 0;
      let cumulative_cash_gain = 0;
      let lad_recent_order_id = null;
      let lad_last_trade_order_price = 0;
      let lad_executed_orders = 0;
      let lad_recent_trade_id = null;
      let lad_cash_needed = 0;
      let lad_cash_left = 0;
      let order_extra_cash_generated = 0;
      let previous_trade_id = null;
      let cumulativeRealizedProfit = 0;
      let cumulativeUnsoldStockCashGain = 0;
      let totalBrokerage = 0;
      let totalTax = 0;
      let cashNeededOfPreviousOrder = 0;
      let stockOwn = 0;
      let accCashLeft = 0;

      const orderList = await dd_orders.findAll({
        where: {
          order_status: "CLOSED",
          order_ladder_id: ladderDetails.lad_id,
          isDeletedOrders: false
        },
        raw: true
      });

      let fstb = 0;
      let s = convertToCurrency(ladderDetails.lad_step_size);
      let d = convertToUnits(ladderDetails.lad_default_buy_sell_quantity);

      const p01 = convertToCurrency(ladderDetails.lad_initial_buy_price);
      let i1 = convertToUnits(ladderDetails.lad_initial_buy_quantity);

      if (i != 0) {
        const nb = convertToCurrency(ladderDetails.lad_initial_buy_price) / s;
        fstb = convertToCurrency((nb * d).toFixed(6));

        // const app = convertToCurrency((p01 / 2).toFixed(6));
        // cashNeededOfPreviousOrder = convertToCurrency((app * fstb).toFixed(2));
      }


      let orderIx = -1;
      if (orderList.length > 0) {
        let previousOrderPrice = orderList[0].order_open_price;
        let lad_lvl_extra_Cash = 0;
        for (const order of orderList) {
          cumulative_cash_gain += convertToCurrency(order.order_cash_gain);
          accCashLeft = convertToCurrency(ladderDetails.lad_cash_allocated) + cumulative_cash_gain;
          console.log("accCashLeft", accCashLeft);

          const updateData = {};
          updateData.account_cash_left_in_ladders = convertToCurrency(accCashLeft);
          // await dd_user_account_details.update(updateData, { where: { account_id: order.order_user_id, isAccountDetailsDeleted: false, account_trading_mode: "REAL" } })

          stockOwn += convertToUnits(order.order_closed_units);
          currIdx++
          orderIx++;
          totalBrokerage += convertToCurrency(order.actual_brokerage_cost);
          totalTax += convertToCurrency(order.total_tax_cost);
          lad_recent_order_id = order.order_id;
          // cumulativeExtraCashGenerated += convertToCurrency(order.order_extra_cash_generated);
          // order.order_cash_gain = - (convertToCurrency(order.order_closed_units) * convertToCurrency(order.order_execution_price));
          cumulative_executed_orders++;
          lad_executed_orders++;
          lad_last_trade_order_price = order.order_open_price;
          if (i == 0) {
            const app = convertToCurrency((convertToCurrency(order.order_open_price) / 2).toFixed(6));
            const nb = convertToCurrency((convertToCurrency(order.order_open_price) / s).toFixed(6));

            fstb = convertToCurrency((nb * d).toFixed(6));
            // console.log("nb,d", nb, d);
            const cashNeededForCurrentOrder = convertToCurrency((app * fstb).toFixed(4));
            // console.log("fstb", fstb);
            cashNeededOfPreviousOrder = cashNeededForCurrentOrder;

            if (order.order_type == "BUY") {
              trade_idx++;
              const findLatestTrade = findLatestTrades(findAllTrades, trade_idx);
              // console.log("findLatestTrade", findLatestTrade);
              const updateTradData = {
                trade_cash_gain: order.order_cash_gain,
                trade_extra_cash_generated: 0,
                trade_unsettled_trade_units: order.order_units,
                trade_settled_trade_units: 0,
                next_trade_id: null,
                trade_realized_profit: 0,
                trade_status: "UNSETTLED",
                trade_execution_price: order.order_execution_price,
                // actual_brokerage_cost: convertToCurrency(findLatestTrade.actual_brokerage_cost) + convertToCurrency(order.actual_brokerage_cost),
                // total_tax_cost: convertToCurrency(findLatestTrade.actual_brokerage_cost) + convertToCurrency(order.actual_brokerage_cost),
              }
              await dd_trades.update(updateTradData, { where: { trade_id: findLatestTrade.trade_id } });

              const updateOrderTradData = {
                ot_trade_units: updateTradData.trade_unsettled_trade_units,
                ot_order_units: order.order_units,
                ot_trade_order_units: order.order_units,
              }

              await dd_orders_trades.update(updateOrderTradData, { where: { ot_order_id: order.order_id } });

              const updateData = {};
              updateData.lad_unsold_stock_cash_gain = order.order_cash_gain;
              updateData.lad_realized_profit = 0;
              await dd_ladders_implementation.update(updateData, { where: { lad_id: ladderDetails.lad_id } });

            }


            const updateData = {};
            const newLadderCashUnAllocated = convertToCurrency((convertToCurrency(ladderDetails.lad_cash_assigned) + convertToCurrency(order.order_cash_gain) - convertToCurrency(cashNeededForCurrentOrder)).toFixed(4));
            const newLadderCashAllocated = convertToCurrency((convertToCurrency(ladderDetails.lad_cash_assigned) - convertToCurrency(newLadderCashUnAllocated)).toFixed(4));

            const accountDetails = await dd_user_account_details.findOne({ where: { account_user_id: order.order_user_id, account_trading_mode: order.order_trading_mode, isAccountDetailsDeleted: false }, raw: true });

            if (acc_idx == 0) {
              updateData.account_unallocated_cash = convertToCurrency((convertToCurrency(accountDetails.account_funds_in_play) - newLadderCashAllocated).toFixed(4));
              updateData.account_cash_for_new_ladders = convertToCurrency((convertToCurrency(accountDetails.account_funds_in_play) - newLadderCashAllocated).toFixed(4));
            } else {
              updateData.account_unallocated_cash += convertToCurrency((convertToCurrency(accountDetails.account_funds_in_play) - newLadderCashAllocated).toFixed(4));
              updateData.account_cash_for_new_ladders += convertToCurrency((convertToCurrency(accountDetails.account_funds_in_play) - newLadderCashAllocated).toFixed(4));
            }
            const updateLadderData = {};
            updateLadderData.lad_cash_allocated = newLadderCashAllocated;
            await dd_ladders_implementation.update(updateLadderData, { where: { lad_id: ladderDetails.lad_id } });
            // const diffOldAndNewCashAllocated = oldLadderCashAllocated - newLadderCashAllocated;
            // await dd_user_account_details.update(updateData, { where: { account_id: accountDetails.account_id } })
            lad_current_quantity += convertToUnits(order.order_closed_units);
            i++;
            continue;
          }

          // let cashGainForCurrentOrder = -convertToCurrency(order.order_execution_price) * convertToUnits(order.order_closed_units);
          let cashGainForCurrentOrder = convertToCurrency(order.order_cash_gain);

          let extraCashGeneratedForCurrentOrder = 0;
          let cashNeededForCurrentOrder = 0;
          if (order.order_follow_up == "ADD_CASH" || order.order_follow_up == "WITHDRAW_CASH" || order.order_follow_up == "MODIFY_TARGET") {
            extraCashGeneratedForCurrentOrder = 0;
            console.log("lad_current_quantity", lad_current_quantity);
            i1 = lad_current_quantity;

            const app = convertToCurrency((convertToCurrency(order.order_open_price) / 2).toFixed(6));
            const nb = convertToCurrency((convertToCurrency(order.order_open_price) / s).toFixed(6));

            fstb = convertToCurrency((nb * d).toFixed(6));

            const cashNeededForCurrentOrder = convertToCurrency((app * fstb).toFixed(4));

            const value = cashNeededOfPreviousOrder - cashNeededForCurrentOrder + cashGainForCurrentOrder;
            extraCashGeneratedForCurrentOrder = convertToCurrency((Math.round(value * 100) / 100).toFixed(2));

            cashNeededOfPreviousOrder = convertToCurrency((cashNeededForCurrentOrder).toFixed(4));
          }
          else if (order.order_follow_up == "NO_FOLLOW_UP") {
            extraCashGeneratedForCurrentOrder = 0;
            fstb = convertToCurrency((fstb - convertToUnits(order.order_closed_units)).toFixed(6));
            cashNeededForCurrentOrder = cashNeededOfPreviousOrder;
          }
          else {
            let app = 0;
            if (orderIx == 0) {
              fstb = convertToCurrency((fstb - convertToUnits(order.order_closed_units)).toFixed(6));
              console.log("fstb______________", fstb);
              console.log("s______________", s);
              console.log("d______________", d);
              app = convertToCurrency((convertToCurrency(p01) / 2).toFixed(6));
              console.log("________________app", app);
              cashNeededForCurrentOrder = convertToCurrency((app * fstb).toFixed(4));

            } else {
              fstb = convertToCurrency((fstb - convertToUnits(order.order_closed_units)).toFixed(6));
              app = convertToCurrency(((p01 - (stockOwn - i1) * s / d) / 2).toFixed(6));
              console.log("________________app", app);
              console.log("fstb_____________", fstb);
              cashNeededForCurrentOrder = convertToCurrency((app * fstb).toFixed(4));
              console.log("________________cashNeededForCurrentOrder", cashNeededOfPreviousOrder);

            }

            const value = cashNeededOfPreviousOrder - cashNeededForCurrentOrder + cashGainForCurrentOrder;
            extraCashGeneratedForCurrentOrder = convertToCurrency((Math.round(value * 100) / 100).toFixed(2));
            cashNeededOfPreviousOrder = convertToCurrency((cashNeededForCurrentOrder).toFixed(4));

            // extraCashGeneratedForCurrentOrder = convertToCurrency(order.order_extra_cash_generated);
          }
          order_extra_cash_generated = convertToCurrency(order_extra_cash_generated.toFixed(2)) + convertToCurrency(extraCashGeneratedForCurrentOrder.toFixed(2));
          console.log("order_extra_cash_generated________", order_extra_cash_generated);


          // lad_cash_needed = cashNeededForCurrentOrder;
          lad_cash_needed = convertToCurrency(cashNeededForCurrentOrder.toFixed(4));

          console.log("extraCashGeneratedForCurrentOrder", extraCashGeneratedForCurrentOrder);

          lad_cash_left = convertToCurrency(ladderDetails.lad_cash_allocated) + convertToCurrency(cumulative_cash_gain);
          let order_lad_cash_left = lad_cash_left;
          // lad_cash_left = convertToCurrency(order.order_lad_cash_left);
          // lad_cash_left = convertToCurrency(ladderDetails.lad_cash_allocated) - convertToCurrency(lad_cash_needed);


          if (order.order_type == "BUY") {
            if (trade_idx >= 0) {
              const previousTrade = findAllTrades[trade_idx];
              previous_trade_id = previousTrade.trade_id;
            }
            trade_idx++;
            const findLatestTrade = findLatestTrades(findAllTrades, trade_idx);
            // await createOrderTradeIfNotExist(order, findLatestTrade);

            findLatestTrade.trade_cash_gain = cashGainForCurrentOrder;
            findLatestTrade.trade_extra_cash_generated = extraCashGeneratedForCurrentOrder;

            const updateTradData = {
              trade_cash_gain: cashGainForCurrentOrder,
              trade_extra_cash_generated: extraCashGeneratedForCurrentOrder,
              trade_unsettled_trade_units: order.order_units,
              trade_settled_trade_units: 0,
              trade_status: "UNSETTLED",
              trade_previous_trade_id: previous_trade_id,
              trade_execution_price: order.order_execution_price,
              next_trade_id: null,
              trade_realized_profit: 0,
              // actual_brokerage_cost: convertToCurrency(findLatestTrade.actual_brokerage_cost) + convertToCurrency(order.actual_brokerage_cost),
              // total_tax_cost: convertToCurrency(findLatestTrade.actual_brokerage_cost) + convertToCurrency(order.actual_brokerage_cost),
            }

            await dd_trades.update({ next_trade_id: findLatestTrade.trade_id }, { where: { trade_id: previous_trade_id } })
            await dd_trades.update(updateTradData, { where: { trade_id: findLatestTrade.trade_id } });

            const updateOrderTradData = {
              ot_trade_units: updateTradData.trade_unsettled_trade_units,
              ot_order_units: order.order_units,
              ot_trade_order_units: order.order_units,
            }
            await dd_orders_trades.update(updateOrderTradData, { where: { ot_order_id: order.order_id } });
            lad_recent_trade_id = findLatestTrade.trade_id;

            const ladder = await dd_ladders_implementation.findByPk(ladderDetails.lad_id);
            const updateData = {};
            updateData.lad_unsold_stock_cash_gain = convertToCurrency(ladder.lad_unsold_stock_cash_gain) + convertToCurrency(order.order_cash_gain);
            await dd_ladders_implementation.update(updateData, { where: { lad_id: ladderDetails.lad_id } });

            // console.log("updateData.lad_unsold_stock_cash_gain", updateData.lad_unsold_stock_cash_gain);

          } else {

            const findLatestTrade = findLatestTrades(findAllTrades, trade_idx);
            // await createOrderTradeIfNotExist(order, findLatestTrade);
            const tradeDetailsFromDB = await dd_trades.findByPk(findLatestTrade.trade_id, {
              raw: true,
            });
            const updateOrderTradData = {
              ot_trade_units: tradeDetailsFromDB.trade_unsettled_trade_units,
              ot_order_units: order.order_units,
              ot_trade_order_units: order.order_units,
            }
            await dd_orders_trades.update(updateOrderTradData, { where: { ot_order_id: order.order_id } });

            console.log("Sell order executed latest trade", findLatestTrade);

            const { totalRealizedProfit, totalUnsoldStockCashGain, currentTradeId, tradeList } = await calculateRealizedProfitAndUnsoldStocksCashGain(
              order.order_closed_units,
              order.order_execution_price,
              ladderDetails.lad_id,
              extraCashGeneratedForCurrentOrder,
              findAllTrades,
              trade_idx,
              lad_current_quantity,
              order
            );

            await updateOrderTradesParameters(order.order_id, order.order_closed_units, order.order_execution_price);
            const updateData = {};

            cumulativeRealizedProfit += convertToCurrency(totalRealizedProfit);
            cumulativeUnsoldStockCashGain += convertToCurrency(totalUnsoldStockCashGain);
            updateData.lad_realized_profit = cumulativeRealizedProfit;
            updateData.lad_unsold_stock_cash_gain = cumulativeUnsoldStockCashGain;

            // console.log("updateData.lad_realized_profit", updateData.lad_realized_profit);
            // console.log("updateData.lad_unsold_stock_cash_gain", updateData.lad_unsold_stock_cash_gain);
            await dd_orders.update(
              { order_realized_profit: totalRealizedProfit },
              { where: { order_id: order.order_id } }
            );
            await dd_ladders_implementation.update(updateData, { where: { lad_id: ladderDetails.lad_id } });
            trade_idx = currentTradeId;
            console.log("currentTradeId", currentTradeId);

            lad_recent_trade_id = findAllTrades[trade_idx]?.trade_id || null;
          }

          lad_current_quantity += convertToUnits(order.order_closed_units);

          await dd_orders.update(
            {
              order_extra_cash_generated: extraCashGeneratedForCurrentOrder,
              cumulative_extra_cash_generated_in_ladder: order_extra_cash_generated,
              cumulative_executed_orders: cumulative_executed_orders,
              cumulative_cash_gain: cumulative_cash_gain,
              order_lad_current_quantity: lad_current_quantity,
              order_cash_gain: order.order_cash_gain,
              order_lad_cash_left: order_lad_cash_left,
              order_lad_cash_needed: convertToCurrency(cashNeededForCurrentOrder.toFixed(4)),
            },
            { where: { order_id: order.order_id } }
          );

          previousOrderPrice = order.order_open_price;

          lad_lvl_extra_Cash = convertToCurrency(lad_cash_left) - convertToCurrency(cashNeededForCurrentOrder)

          totalExtraCashGenerated += Number(
            extraCashGeneratedForCurrentOrder
          );
        }

        const openOrderCnt = await dd_orders.count({ where: { order_status: "OPEN", order_ladder_id: ladderDetails.lad_id, isDeletedOrders: false } });
        const [updatedRowCount] = await dd_ladders_implementation.update(
          {
            lad_extra_cash_generated: lad_lvl_extra_Cash,
            lad_cash_gain: cumulative_cash_gain,
            lad_executed_orders: lad_executed_orders,
            lad_current_quantity: lad_current_quantity,
            lad_recent_order_id: lad_recent_order_id,
            lad_cash_left: lad_cash_left,
            lad_cash_needed: lad_cash_needed,
            lad_last_trade_order_price: lad_last_trade_order_price,
            lad_recent_trade_id: lad_recent_trade_id,
            no_of_orders: lad_executed_orders,
            lad_open_orders: openOrderCnt,
            future_stock_to_buy: fstb[currIdx],
            // actual_brokerage_cost: totalBrokerage,
            // total_tax_cost: totalTax
          },
          { where: { lad_id: ladderDetails.lad_id } }
        );

        console.log("totalExtraCashGenerated__________", totalExtraCashGenerated);

        const updatedLadderDetails = await dd_ladders_implementation.findByPk(ladderDetails.lad_id, { raw: true });
        const ladderCnt = await dd_ladders_implementation.count({ where: { lad_position_id: ladderDetails.lad_position_id } });
        const position_details = await dd_positions.findOne({ where: { postn_id: ladderDetails.lad_position_id } });
        const postn_average_purchase_price = -convertToCurrency(updatedLadderDetails.lad_cash_gain) / convertToUnits(updatedLadderDetails.lad_current_quantity);


        position_details.postn_cash_gain = updatedLadderDetails.lad_cash_gain;//
        position_details.postn_realized_profit = cumulativeRealizedProfit;
        position_details.postn_average_purchase_price = postn_average_purchase_price;
        position_details.postn_total_quantity = updatedLadderDetails.lad_current_quantity;
        position_details.postn_cash_needed = updatedLadderDetails.lad_cash_needed;//
        position_details.postn_extra_cash_generated = lad_lvl_extra_Cash;//
        position_details.postn_unsold_stock_cash_gain = cumulativeUnsoldStockCashGain;//
        position_details.postn_last_executed_price = updatedLadderDetails.lad_last_trade_order_price;//
        position_details.postn_number_of_ladders = ladderCnt;

        // position_details.actual_brokerage_cost = totalBrokerage;
        // position_details.total_tax_cost = totalTax;

        // console.log("ladderCnt", ladderCnt);
        await position_details.save();

        console.log("position_details", position_details);

        if (updatedRowCount > 0) {
          console.log(`✅ Ladder ${ladderDetails.lad_id} updated successfully.`);
        } else {
          console.log(`⚠️ Ladder ${ladderDetails.lad_id} update failed.`);
        }
      }
    }

  } catch (error) {
    throw error;
  }
}


const updateOrderTradesParameters = async (
  orderId,
  orderClosedUnits,
  orderExecutionPrice
) => {
  try {
    const orderDetails = await dd_orders.findByPk(orderId, { raw: true });
    const unsettledTrades = await dd_orders_trades.findAll({
      where: {
        ot_order_id: orderId,
        ot_user_id: orderDetails.order_user_id,
        // ot_order_status: "OPEN",
      },
      order: [["createdAt", "DESC"]],
      raw: true,
    });

    // console.log("unsettledTradesorderId", unsettledTrades, orderId);


    let remainingQtyToSettle = orderClosedUnits;

    for (const orderTrade of unsettledTrades) {
      let qtyToSettle = Math.min(
        remainingQtyToSettle,
        orderTrade.ot_trade_order_units
      );

      remainingQtyToSettle -= qtyToSettle;

      let cashGain = await calculateCashGain(orderTrade, orderExecutionPrice);

      await dd_orders_trades.update(
        {
          ot_order_closed_units: Math.max(0, qtyToSettle),
          ot_trade_execution_price: orderExecutionPrice,
          ot_order_status: "CLOSED",
          ot_cash_gain: cashGain,
        },
        { where: { ot_id: orderTrade.ot_id } }
      );

      const fetchUnsettledTradeUnits = await dd_trades.findByPk(
        orderTrade.ot_trade_id,
        { raw: true }
      );

      let newUnsettledTradeUnits =
        convertToCurrency(
          fetchUnsettledTradeUnits.trade_unsettled_trade_units
        ) + qtyToSettle;

      if (newUnsettledTradeUnits < 0) {
        remainingQtyToSettle = newUnsettledTradeUnits;
        newUnsettledTradeUnits = 0;
      }

      await dd_trades.update(
        { trade_unsettled_trade_units: newUnsettledTradeUnits },
        { where: { trade_id: orderTrade.ot_trade_id } }
      );

      const tradeDetails = await dd_trades.findByPk(orderTrade.ot_trade_id, {
        raw: true,
      });

      if (tradeDetails.trade_unsettled_trade_units == 0) {
        await dd_trades.update(
          { trade_status: "SETTLED" },
          { where: { trade_id: orderTrade.ot_trade_id } }
        );
      }
    }

    if (unsettledTrades.length == 0) {
      await updateTradesParameters(orderId, orderClosedUnits);
    }
  } catch (error) {
  }
};

const updateTradesParameters = async (orderId, qtyToSettle, res) => {
  try {
    // console.log("updateTradesParameters", updateTradesParameters)
    const orderDetails = await dd_orders.findByPk(orderId, { raw: true });

    let ladderDetails = await dd_ladders_implementation.findByPk(
      orderDetails.order_ladder_id
    );

    console.log("orderDetails.manual_order_trade_id----", orderDetails);
    console.log(
      "orderDetails.manual_order_trade_id----",
      orderDetails.manual_order_trade_id
    );

    ladderDetails.lad_recent_trade_id =
      orderDetails.order_follow_up == "replicate_trade_no_follow_up"
        ? orderDetails.manual_order_trade_id
        : ladderDetails.lad_recent_trade_id;

    //update in trades tabel
    const fetchUnsettledTradeUnits = await dd_trades.findByPk(
      ladderDetails.lad_recent_trade_id,
      { raw: true }
    );

    //doing adding bcz in sell units are store in orders tabel in negative
    const newUnsettledTradeUnits =
      convertToCurrency(fetchUnsettledTradeUnits.trade_unsettled_trade_units) +
      convertToCurrency(qtyToSettle);
    // console.log("newUnsettledTradeUnits", newUnsettledTradeUnits)
    await dd_trades.update(
      { trade_unsettled_trade_units: newUnsettledTradeUnits },
      { where: { trade_id: ladderDetails.lad_recent_trade_id } }
    );

    //find if trade_unsettled_trade_units == zero update it to settled
    const tradeDetails = await dd_trades.findByPk(
      ladderDetails.lad_recent_trade_id,
      { raw: true }
    );
    if (tradeDetails.trade_unsettled_trade_units == 0) {
      await dd_trades.update(
        { trade_status: "SETTLED" },
        { where: { trade_id: ladderDetails.lad_recent_trade_id } }
      );
    }
  } catch (error) {
    console.log("error in updateTradesParameters", error);

  }
};

const createBuyAndSellOrder = async () => {
  const orderObject = await dd_orders.findByPk(206942, { raw: true });
  const ladderDetails = await dd_ladders_implementation.findByPk(orderObject.order_ladder_id, { raw: true });
  const s = convertToCurrency(ladderDetails.lad_step_size);
  const d = convertToUnits(ladderDetails.lad_default_buy_sell_quantity);

  const newOpenOrderDetails = {
    sellPrice:
      convertToCurrency(s) +
      convertToCurrency(orderObject.order_open_price),
    buyPrice:
      convertToCurrency(orderObject.order_open_price) -
      convertToCurrency(s),
    buyQty: convertToUnits(d),
    sellQty: convertToUnits(d),
  };

  const previousTrade = await dd_trades.findOne({
    where: {
      trade_user_id: orderObject.order_user_id,
      trade_ladder_id: orderObject.order_ladder_id,
      trade_status: "UNSETTLED",
      trade_type: "BUY",
    },
    raw: true,
    order: [["trade_id", "DESC"]], // Order by trade_id in descending order to get the latest one
  });
  console.log("previousTrade-----", previousTrade);
  const previousTradeId = previousTrade.trade_id;

  const orderValidationDetails = await handleLimitOrdersValidations(
    orderObject.order_id,
    orderObject.order_user_id,
    newOpenOrderDetails.buyPrice,
    newOpenOrderDetails.buyQty,
    newOpenOrderDetails.sellPrice,
    newOpenOrderDetails.sellQty,
    ""
  );

  console.log("reached_______");
  // return;


  const createOrderList = await handleLimitOrders(
    orderObject.order_id,
    orderObject.order_user_id,
    previousTradeId,
    newOpenOrderDetails.buyPrice,
    newOpenOrderDetails.buyQty,
    newOpenOrderDetails.sellPrice,
    newOpenOrderDetails.sellQty,
    orderValidationDetails.tradesToSettle,
    ""
  );

}

const updateAccountParametersForRealAccount = async (userId) => {
  const accountList = await dd_user_account_details.findAll({
    where: {
      account_user_id: userId,
      account_trading_mode: "REAL",
      isAccountDetailsDeleted: false
    }
  });

  const tradingMode = "REAL";
  let count = 0;
  for (const accountDetails of accountList) {
    const userId = accountDetails.account_user_id;
    console.log("updateAccountParameters count", count++, userId);

    const positionList = await dd_positions.findAll({
      where: {
        postn_user_id: userId,
        // postn_position_status: "OPEN",
        isDeletedPosition: false,
        postn_trading_mode: tradingMode,
      }
    })

    const ladderActiveList = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_status: "ACTIVE",
        lad_deleted: false,
        isDeleteLadImp: false,
        lad_trading_mode: tradingMode,
        lad_current_status: "CURRENT"
      }
    });

    const ladderInActiveList = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_status: "INACTIVE",
        lad_deleted: false,
        isDeleteLadImp: false,
        lad_trading_mode: tradingMode,
        lad_current_status: "CURRENT"
      }
    });


    let totalRealizedProfit = 0;
    let total_extra_cash_left = 0;
    let total_extra_cash_generated = 0;
    let total_unsold_stocks_cash_gain = 0;

    for (const positionDetails of positionList) {
      totalRealizedProfit += convertToCurrency(positionDetails.postn_realized_profit);
      total_extra_cash_left += convertToCurrency(positionDetails.postn_extra_cash_generated);
      total_extra_cash_generated += convertToCurrency(positionDetails.postn_extra_cash_generated);
      total_unsold_stocks_cash_gain += convertToCurrency(positionDetails.postn_unsold_stock_cash_gain);
    }

    let inactiveCashNeeded = 0;
    let activeCashNeeded = 0;

    for (const ladderDetails of ladderActiveList) {
      activeCashNeeded += convertToCurrency(ladderDetails.lad_cash_needed);
    }

    for (const ladderDetails of ladderInActiveList) {
      inactiveCashNeeded += convertToCurrency(ladderDetails.lad_cash_needed);
    }

    console.log("convertToCurrency(activeCashNeeded),convertToCurrency(inactiveCashNeeded)", convertToCurrency(activeCashNeeded), convertToCurrency(inactiveCashNeeded));


    await dd_user_account_details.update(
      {
        account_cash_for_new_ladders: convertToCurrency(accountDetails.account_unallocated_cash) + convertToCurrency(total_extra_cash_generated),
        account_extra_cash_left: total_extra_cash_left - convertToCurrency(accountDetails.account_cash_withdrawn),
        account_extra_cash_generated: total_extra_cash_generated,
        account_realized_profit: totalRealizedProfit,
        account_unsold_stocks_cash_gain: total_unsold_stocks_cash_gain,
        account_cash_needed_for_active_ladders: activeCashNeeded,
        account_cash_needed_for_inactive_ladders: inactiveCashNeeded,
      },
      {
        where: {
          account_id: accountDetails.account_id
        }
      }
    );

  }
}

const fixLadderOrderExecutionEntryCreatedMultipleTimes = async (ladderDefinitionId) => {
  try {
    const ladderList = await dd_ladders_implementation.findAll({
      where: {
        lad_definition_id: ladderDefinitionId,
        isDeleteLadImp: false
      },
      raw: true
    });


    let ladderIds = ladderList.map((ladder) => ladder.lad_id)

    let acc_idx = -1;
    let cumulative_cash_gain = 0;
    let lad_current_quantity = 0;
    let cumulativeRealizedProfit = 0;
    let cumulativeUnsoldStockCashGain = 0;
    let lad_executed_orders = 0;
    let lad_cash_left = 0;
    let lad_cash_needed = 0;
    let lad_recent_order_id = null;
    let cumulativeExtraCashGenerated = 0;
    let lad_last_trade_order_price = 0;
    let lad_recent_trade_id = null;
    let order_extra_cash_generated = 0;
    let previous_trade_id = null;
    let cumulative_executed_orders = 0;
    let totalExtraCashGenerated = 0;

    let trade_idx = -1;
    let findAllTrades = await findAllTradesOfUsingOrders(ladderIds);
    for (const ladderDetails of ladderList) {
      if (ladderDetails.lad_id == 7728) { // condition for split order
        ladderIds = [7728]
        const previousTrades = findAllTrades;
        findAllTrades = await dd_trades.findAll({
          where: {
            trade_ladder_id: 7728,
            isDeleteTrade: false
          },
          raw: true
        });
        let preTradeIdx = -1;
        for (const trade of previousTrades) {
          preTradeIdx++;
          const newTrade = findAllTrades[preTradeIdx];
          const updateTradData = {
            trade_unsettled_trade_units: trade.trade_unsettled_trade_units * 2,
            trade_settled_trade_units: trade.trade_settled_trade_units * 2,
            trade_execution_price: trade.order_execution_price / 2,
            trade_total_units: trade.trade_total_units * 2,
            trade_status: "UNSETTLED",
            trade_realized_profit: trade.trade_realized_profit,
          }
          await dd_trades.update(updateTradData, { where: { trade_id: newTrade.trade_id } });
        }
      }
      const userId = ladderDetails.lad_user_id;
      acc_idx++;
      let currIdx = -1;
      let i = 0;
      let prevCn = 0;

      // const ladderIds = ladderList.map((ladder) => ladder.lad_id);
      let totalBrokerage = 0;
      let totalTax = 0;
      let cashNeededOfPreviousOrder = 0;
      let stockOwn = 0;
      let accCashLeft = 0;

      const orderList = await dd_orders.findAll({
        where: {
          order_status: "CLOSED",
          order_ladder_id: ladderDetails.lad_id,
          isDeletedOrders: false
        },
        raw: true
      });

      let fstb = 0;
      let s = convertToCurrency(ladderDetails.lad_step_size);
      let d = convertToUnits(ladderDetails.lad_default_buy_sell_quantity);

      const p01 = convertToCurrency(ladderDetails.lad_initial_buy_price);
      let i1 = convertToUnits(ladderDetails.lad_initial_buy_quantity);

      if (acc_idx != 0) {
        const nb = convertToCurrency(ladderDetails.lad_initial_buy_price) / s;
        fstb = convertToCurrency((nb * d).toFixed(6));
        const app = convertToCurrency((p01 / 2).toFixed(6));
        cashNeededOfPreviousOrder = convertToCurrency((app * fstb).toFixed(4));
        stockOwn = convertToUnits(ladderDetails.lad_initial_buy_quantity);
        console.log("fstb_______________", fstb, cashNeededOfPreviousOrder);
      }


      let orderIx = -1;
      if (orderList.length > 0) {
        let lad_lvl_extra_Cash = 0;
        for (const order of orderList) {
          cumulative_cash_gain += convertToCurrency(order.order_cash_gain);
          accCashLeft = convertToCurrency(ladderDetails.lad_cash_allocated) + cumulative_cash_gain;

          const updateData = {};
          updateData.account_cash_left_in_ladders = convertToCurrency(accCashLeft);
          // await dd_user_account_details.update(updateData, { where: { account_id: order.order_user_id, isAccountDetailsDeleted: false, account_trading_mode: "REAL" } })

          stockOwn += convertToUnits(order.order_closed_units);
          currIdx++
          orderIx++;
          console.log("orderIx, orderList.length", orderIx, orderList.length);
          totalBrokerage += convertToCurrency(order.actual_brokerage_cost);
          totalTax += convertToCurrency(order.total_tax_cost);
          lad_recent_order_id = order.order_id;
          // cumulativeExtraCashGenerated += convertToCurrency(order.order_extra_cash_generated);
          // order.order_cash_gain = - (convertToCurrency(order.order_closed_units) * convertToCurrency(order.order_execution_price));
          cumulative_executed_orders++;
          lad_executed_orders++;
          lad_last_trade_order_price = order.order_open_price;
          if (i == 0 && acc_idx == 0) {
            const app = convertToCurrency((convertToCurrency(order.order_open_price) / 2).toFixed(6));
            const nb = convertToCurrency((convertToCurrency(order.order_open_price) / s).toFixed(6));

            fstb = convertToCurrency((nb * d).toFixed(6));
            const cashNeededForCurrentOrder = convertToCurrency((app * fstb).toFixed(4));
            cashNeededOfPreviousOrder = cashNeededForCurrentOrder;

            if (order.order_type == "BUY") {
              trade_idx++;
              const findLatestTrade = findLatestTrades(findAllTrades, trade_idx);
              // console.log("findLatestTrade", findLatestTrade);
              const updateTradData = {
                trade_cash_gain: order.order_cash_gain,
                trade_extra_cash_generated: 0,
                trade_unsettled_trade_units: order.order_units,
                trade_settled_trade_units: 0,
                next_trade_id: null,
                trade_realized_profit: 0,
                trade_total_units: order.order_units,
                trade_status: "UNSETTLED",
                trade_execution_price: order.order_execution_price,
              }
              await dd_trades.update(updateTradData, { where: { trade_id: findLatestTrade.trade_id } });
              cumulativeUnsoldStockCashGain += convertToCurrency(order.order_cash_gain);
              const updateOrderTradData = {
                ot_trade_units: updateTradData.trade_unsettled_trade_units,
                ot_order_units: order.order_units,
                ot_trade_order_units: order.order_units,
              }

              await dd_orders_trades.update(updateOrderTradData, { where: { ot_order_id: order.order_id } });

              const updateData = {};
              updateData.lad_unsold_stock_cash_gain = order.order_cash_gain;
              updateData.lad_realized_profit = 0;
              await dd_ladders_implementation.update(updateData, { where: { lad_id: ladderDetails.lad_id } });

            }

            lad_current_quantity += convertToUnits(order.order_closed_units);
            i++;
            continue;
          }

          let cashGainForCurrentOrder = convertToCurrency(order.order_cash_gain);

          let extraCashGeneratedForCurrentOrder = 0;
          let cashNeededForCurrentOrder = 0;
          if (order.order_follow_up == "ADD_CASH" || order.order_follow_up == "WITHDRAW_CASH" || order.order_follow_up == "MODIFY_TARGET") {
            extraCashGeneratedForCurrentOrder = 0;
            console.log("lad_current_quantity", lad_current_quantity);
            i1 = lad_current_quantity;

            const app = convertToCurrency((convertToCurrency(order.order_open_price) / 2).toFixed(6));
            const nb = convertToCurrency((convertToCurrency(order.order_open_price) / s).toFixed(6));

            fstb = convertToCurrency((nb * d).toFixed(6));

            const cashNeededForCurrentOrder = convertToCurrency((app * fstb).toFixed(4));

            const value = cashNeededOfPreviousOrder - cashNeededForCurrentOrder + cashGainForCurrentOrder;
            extraCashGeneratedForCurrentOrder = 0;
            // extraCashGeneratedForCurrentOrder = convertToCurrency((Math.round(value * 100) / 100).toFixed(2));

            cashNeededOfPreviousOrder = convertToCurrency((cashNeededForCurrentOrder).toFixed(4));
          }
          else if (order.order_follow_up == "NO_FOLLOW_UP") {
            extraCashGeneratedForCurrentOrder = 0;
            fstb = convertToCurrency((fstb - convertToUnits(order.order_closed_units)).toFixed(6));
            cashNeededForCurrentOrder = cashNeededOfPreviousOrder;
          }
          else {
            fstb = convertToCurrency((fstb - convertToUnits(order.order_closed_units)).toFixed(6));
            app = convertToCurrency(((p01 - (stockOwn - i1) * s / d) / 2).toFixed(6));
            cashNeededForCurrentOrder = convertToCurrency((app * fstb).toFixed(4));
            const value = cashNeededOfPreviousOrder - cashNeededForCurrentOrder + cashGainForCurrentOrder;
            extraCashGeneratedForCurrentOrder = convertToCurrency((Math.round(value * 100) / 100).toFixed(2));
            cashNeededOfPreviousOrder = convertToCurrency((cashNeededForCurrentOrder).toFixed(4));
          }
          order_extra_cash_generated = convertToCurrency(order_extra_cash_generated.toFixed(2)) + convertToCurrency(extraCashGeneratedForCurrentOrder.toFixed(2));
          console.log("order_extra_cash_generated________", convertToCurrency(extraCashGeneratedForCurrentOrder.toFixed(2)), order.order_id);

          lad_cash_needed = convertToCurrency(cashNeededForCurrentOrder.toFixed(4));

          console.log("extraCashGeneratedForCurrentOrder", extraCashGeneratedForCurrentOrder);

          lad_cash_left = convertToCurrency(ladderDetails.lad_cash_allocated) + convertToCurrency(cumulative_cash_gain);

          if (order.order_type == "BUY") {
            if (trade_idx >= 0) {
              const previousTrade = findAllTrades[trade_idx];
              previous_trade_id = previousTrade.trade_id;
            }
            trade_idx++;
            const findLatestTrade = findLatestTrades(findAllTrades, trade_idx);
            await createOrderTradeIfNotExist(order, findLatestTrade);

            findLatestTrade.trade_cash_gain = cashGainForCurrentOrder;
            findLatestTrade.trade_extra_cash_generated = extraCashGeneratedForCurrentOrder;

            const updateTradData = {
              trade_cash_gain: cashGainForCurrentOrder,
              trade_extra_cash_generated: extraCashGeneratedForCurrentOrder,
              trade_unsettled_trade_units: order.order_units,
              trade_settled_trade_units: 0,
              trade_status: "UNSETTLED",
              trade_previous_trade_id: previous_trade_id,
              trade_execution_price: order.order_execution_price,
              trade_total_units: order.order_units,
              next_trade_id: null,
              trade_realized_profit: 0,
            }
            cumulativeUnsoldStockCashGain += cashGainForCurrentOrder;
            await dd_trades.update({ next_trade_id: findLatestTrade.trade_id }, { where: { trade_id: previous_trade_id } })
            await dd_trades.update(updateTradData, { where: { trade_id: findLatestTrade.trade_id } });

            const updateOrderTradData = {
              ot_trade_units: updateTradData.trade_unsettled_trade_units,
              ot_order_units: order.order_units,
              ot_trade_order_units: order.order_units,
            }
            await dd_orders_trades.update(updateOrderTradData, { where: { ot_order_id: order.order_id } });
            lad_recent_trade_id = findLatestTrade.trade_id;

            const ladder = await dd_ladders_implementation.findByPk(ladderDetails.lad_id);
            const updateData = {};
            updateData.lad_unsold_stock_cash_gain = convertToCurrency(ladder.lad_unsold_stock_cash_gain) + convertToCurrency(order.order_cash_gain);
            await dd_ladders_implementation.update(updateData, { where: { lad_id: ladderDetails.lad_id } });

            await dd_ladders_implementation.update(
              {
                lad_current_quantity: lad_current_quantity,
                lad_recent_trade_id: lad_recent_trade_id,
              },
              { where: { lad_id: ladderDetails.lad_id } }
            );
            // console.log("updateData.lad_unsold_stock_cash_gain", updateData.lad_unsold_stock_cash_gain);

          } else {
            const findLatestTrade = findLatestTrades(findAllTrades, trade_idx);
            await createOrderTradeIfNotExist(order, findLatestTrade);
            const tradeDetailsFromDB = await dd_trades.findByPk(findLatestTrade.trade_id, {
              raw: true,
            });
            const updateOrderTradData = {
              ot_trade_units: tradeDetailsFromDB.trade_unsettled_trade_units,
              ot_order_units: order.order_units,
              ot_trade_order_units: order.order_units,
            }
            await dd_orders_trades.update(updateOrderTradData, { where: { ot_order_id: order.order_id } });

            const { totalRealizedProfit, totalUnsoldStockCashGain, currentTradeId } = await calculateRealizedProfitAndUnsoldStocksCashGain(
              order.order_closed_units,
              order.order_execution_price,
              ladderDetails.lad_id,
              extraCashGeneratedForCurrentOrder,
              findAllTrades,
              trade_idx,
              lad_current_quantity,
              order
            );

            await updateOrderTradesParameters(order.order_id, order.order_closed_units, order.order_execution_price);
            const updateData = {};

            cumulativeRealizedProfit += convertToCurrency(totalRealizedProfit);
            cumulativeUnsoldStockCashGain += convertToCurrency(totalUnsoldStockCashGain);
            updateData.lad_realized_profit = cumulativeRealizedProfit;
            updateData.lad_unsold_stock_cash_gain = cumulativeUnsoldStockCashGain;

            await dd_orders.update(
              { order_realized_profit: totalRealizedProfit },
              { where: { order_id: order.order_id } }
            );
            await dd_ladders_implementation.update(updateData, { where: { lad_id: ladderDetails.lad_id } });
            trade_idx = currentTradeId;

            lad_recent_trade_id = findAllTrades[trade_idx]?.trade_id || null;
            await dd_ladders_implementation.update(
              {
                lad_current_quantity: lad_current_quantity,
                lad_recent_trade_id: lad_recent_trade_id,
              },
              { where: { lad_id: ladderDetails.lad_id } }
            );

          }

          lad_current_quantity += convertToUnits(order.order_closed_units);

          await dd_orders.update(
            {
              order_extra_cash_generated: extraCashGeneratedForCurrentOrder,
              cumulative_extra_cash_generated_in_ladder: order_extra_cash_generated,
              cumulative_executed_orders: cumulative_executed_orders,
              cumulative_cash_gain: cumulative_cash_gain,
              order_lad_current_quantity: lad_current_quantity,
              // order_cash_gain: order.order_cash_gain,
              order_lad_cash_left: lad_cash_left,
              order_lad_cash_needed: convertToCurrency(cashNeededForCurrentOrder.toFixed(4)),
            },
            { where: { order_id: order.order_id } }
          );

          lad_lvl_extra_Cash = convertToCurrency(lad_cash_left) - convertToCurrency(cashNeededForCurrentOrder)

          totalExtraCashGenerated += convertToCurrency(
            extraCashGeneratedForCurrentOrder
          );
        }

        const openOrderCnt = await dd_orders.count({ where: { order_status: "OPEN", order_ladder_id: ladderDetails.lad_id, isDeletedOrders: false } });

        console.log("fstb[currIdx]", fstb);

        const [updatedRowCount] = await dd_ladders_implementation.update(
          {
            lad_extra_cash_generated: totalExtraCashGenerated,
            lad_cash_gain: cumulative_cash_gain,
            lad_executed_orders: lad_executed_orders,
            lad_current_quantity: lad_current_quantity,
            lad_recent_order_id: lad_recent_order_id,
            lad_cash_left: lad_cash_left,
            lad_cash_needed: lad_cash_needed,
            lad_last_trade_order_price: lad_last_trade_order_price,
            lad_recent_trade_id: lad_recent_trade_id,
            no_of_orders: lad_executed_orders,
            // lad_open_orders: openOrderCnt,
            future_stock_to_buy: fstb,
            // actual_brokerage_cost: totalBrokerage,
            // total_tax_cost: totalTax
          },
          { where: { lad_id: ladderDetails.lad_id } }
        );

        console.log("totalExtraCashGenerated__________", totalExtraCashGenerated);

        const updatedLadderDetails = await dd_ladders_implementation.findByPk(ladderDetails.lad_id, { raw: true });
        const ladderCnt = await dd_ladders_implementation.count({ where: { lad_position_id: ladderDetails.lad_position_id } });
        const position_details = await dd_positions.findOne({ where: { postn_id: ladderDetails.lad_position_id } });
        const postn_average_purchase_price = -convertToCurrency(updatedLadderDetails.lad_cash_gain) / convertToUnits(updatedLadderDetails.lad_current_quantity);


        position_details.postn_cash_gain = updatedLadderDetails.lad_cash_gain;//
        position_details.postn_realized_profit = cumulativeRealizedProfit;
        position_details.postn_average_purchase_price = postn_average_purchase_price;
        position_details.postn_total_quantity = updatedLadderDetails.lad_current_quantity;
        position_details.postn_cash_needed = updatedLadderDetails.lad_cash_needed;//
        position_details.postn_extra_cash_generated = totalExtraCashGenerated;//
        position_details.postn_unsold_stock_cash_gain = cumulativeUnsoldStockCashGain;//
        position_details.postn_last_executed_price = updatedLadderDetails.lad_last_trade_order_price;//
        // position_details.postn_number_of_ladders = ladderCnt;

        // position_details.actual_brokerage_cost = totalBrokerage;
        // position_details.total_tax_cost = totalTax;

        // console.log("ladderCnt", ladderCnt);
        await position_details.save();

        console.log("position_details", position_details);

        if (updatedRowCount > 0) {
          console.log(`✅ Ladder ${ladderDetails.lad_id} updated successfully.`);
        } else {
          console.log(`⚠️ Ladder ${ladderDetails.lad_id} update failed.`);
        }
      }
    }

  } catch (error) {
    throw error;
  }
}

const createNewTrades = async (ladderDetails, newLadder, splitRatioQty) => {
  try {
    const tradeList = await dd_trades.findAll({
      attributes: { exclude: ["trade_id", "timezone", "createdAt", "updatedAt"] },
      where: { trade_ladder_id: ladderDetails.lad_id, isDeleteTrade: false },
      raw: true,
    })

    let recentTradeId = null;

    for (const trade of tradeList) {
      trade.trade_ladder_id = newLadder.lad_id;
      trade.trade_total_units = convertToUnits(trade.trade_total_units) * splitRatioQty;
      trade.trade_unsettled_trade_units = convertToUnits(trade.trade_unsettled_trade_units) * splitRatioQty;
      trade.trade_execution_price = convertToCurrency((-convertToCurrency(trade.trade_cash_gain) / trade.trade_total_units).toFixed(2));
      trade.trade_settled_trade_units = convertToUnits(trade.trade_settled_trade_units) * splitRatioQty;
      const newTrade = await dd_trades.create(trade);
      if (newLadder.lad_recent_trade_id == trade.trade_id) {
        recentTradeId = newTrade.trade_id;
      }
    }

    const newTrades = await dd_trades.findAll({ where: { trade_ladder_id: newLadder.lad_id, isDeleteTrade: false }, raw: true });
    return { newTrades, recentTradeId };
  } catch (error) {
    throw error;
  }
}

const fixLadderOrderExecutionEntryCreatedMultipleTimesUpdatedForMaitreesAcc = async (ladderDefinitionId, spiltLadderId) => {
  try {
    const ladderList = await dd_ladders_implementation.findAll({
      where: {
        lad_definition_id: ladderDefinitionId,
        isDeleteLadImp: false
      },
      raw: true
    });


    let ladderIds = ladderList.map((ladder) => ladder.lad_id)

    let acc_idx = -1;
    let cumulative_cash_gain = 0;
    let lad_current_quantity = 0;
    let cumulativeRealizedProfit = 0;
    let cumulativeUnsoldStockCashGain = 0;
    let lad_executed_orders = 0;
    let lad_cash_left = 0;
    let lad_cash_needed = 0;
    let lad_recent_order_id = null;
    let cumulativeExtraCashGenerated = 0;
    let lad_last_trade_order_price = 0;
    let lad_recent_trade_id = null;
    let order_extra_cash_generated = 0;
    let previous_trade_id = null;
    let cumulative_executed_orders = 0;
    let totalExtraCashGenerated = 0;
    let currQty = 0;
    let ladderIdx = -1;
    let prevFstb = 0;
    let prevApp = 0;
    let trade_idx = -1;
    let prevStockOwn = 0;
    let findAllTrades = await findAllTradesOfUsingOrdersForSplitOrder(ladderIds, spiltLadderId);
    let initialBuyQty = 0;
    let prevInitialBuyQty = 0;
    let prevLadderIds = []
    for (const ladderDetails of ladderList) {
      if (ladderDetails.lad_id == spiltLadderId) { // condition for split order
        ladderIds = [spiltLadderId]
        const previousTrades = findAllTrades;
        await dd_trades.update(
          { isDeleteTrade: true },
          {
            where: {
              [Op.and]: [
                { trade_ladder_id: { [Op.in]: prevLadderIds } },
                { trade_ladder_id: { [Op.ne]: spiltLadderId } },
              ],
            },
          }
        );

        let preTradeIdx = -1;
        findAllTrades = [];
        for (const trade of previousTrades) {
          preTradeIdx++;
          const newDBTrade = await dd_trades.findOne({
            where: {
              trade_order_ticket_number: trade.trade_order_ticket_number,
              trade_ladder_id: spiltLadderId
            },
            raw: true
          });

          if (!newDBTrade) {
            delete trade.trade_id;
            delete trade.timezone;
            delete trade.createdAt;
            delete trade.updatedAt;
            trade.trade_ladder_id = spiltLadderId;
            trade.trade_total_units = convertToUnits(trade.trade_total_units) * 2;
            trade.trade_unsettled_trade_units = convertToUnits(trade.trade_unsettled_trade_units) * 2;
            trade.trade_execution_price = convertToCurrency(trade.trade_execution_price) / 2;
            trade.trade_settled_trade_units = convertToUnits(trade.trade_settled_trade_units) * 2;
            const newTrade = await dd_trades.create(trade);
            findAllTrades.push(newTrade);
          }
        }

        const splitLadderIds = [ladderDetails.lad_id];
        const newCreatedTrades = await findAllTradesOfUsingOrders(splitLadderIds);
        findAllTrades.push(...newCreatedTrades);
      } else {
        prevLadderIds.push(ladderDetails.lad_id);
      }

      acc_idx++;
      let currIdx = -1;
      let i = 0;
      let prevCn = 0;

      // const ladderIds = ladderList.map((ladder) => ladder.lad_id);
      let totalBrokerage = 0;
      let totalTax = 0;
      let cashNeededOfPreviousOrder = 0;
      let stockOwn = 0;
      let accCashLeft = 0;

      const orderList = await dd_orders.findAll({
        where: {
          order_status: "CLOSED",
          order_ladder_id: ladderDetails.lad_id,
          isDeletedOrders: false
        },
        raw: true
      });


      initialBuyQty = convertToUnits(ladderDetails.lad_initial_buy_quantity);
      console.log("NEW LADDER", initialBuyQty, prevInitialBuyQty);
      let fstb = 0;
      let s = convertToCurrency(ladderDetails.lad_step_size);
      let d = convertToUnits(ladderDetails.lad_default_buy_sell_quantity);
      let isSplitOrder = false;
      let ratio = 0;
      if (orderList.length > 0 && initialBuyQty !== prevInitialBuyQty && ladderIdx !== -1) {
        const followUp = (orderList[0]?.order_follow_up || "").trim();

        isSplitOrder = ![
          "ADD_CASH",
          "WITHDRAW_CASH",
          "MODIFY_TARGET"
        ].includes(followUp);

        if (isSplitOrder) {
          ratio = initialBuyQty / prevInitialBuyQty; // 1000/500 = 2
          console.log("ratio initialBuyQty currQty", ratio, initialBuyQty, currQty);

          lad_current_quantity = lad_current_quantity * ratio;
          lad_last_trade_order_price = lad_last_trade_order_price / ratio;
          prevInitialBuyQty = initialBuyQty;
          // console.log("i, currQty, expectedStockOwned, orderPrice, prevOrderPrice, ratio",i, currQty, expectedStockOwned, orderPrice, prevOrderPrice, ratio);
        }
      }

      let p01 = convertToCurrency(lad_last_trade_order_price);
      let i1 = convertToUnits(lad_current_quantity);

      if (ladderIdx == -1) {
        p01 = convertToCurrency(ladderDetails.lad_initial_buy_price);
        i1 = convertToUnits(ladderDetails.lad_initial_buy_quantity);
        initialBuyQty = convertToUnits(ladderDetails.lad_initial_buy_quantity);
        prevInitialBuyQty = initialBuyQty;
      }
      // const p01 = convertToCurrency(ladderDetails.lad_initial_buy_price);

      if (acc_idx != 0) {
        const nb = convertToCurrency(p01) / s;
        let app = null;
        if (isSplitOrder) {
          fstb = prevFstb * ratio;
          app = convertToCurrency((prevApp / ratio).toFixed(6));
          prevApp = app;
        } else {
          fstb = convertToCurrency((nb * d).toFixed(6));
          app = convertToCurrency((p01 / 2).toFixed(6));
          prevApp = app;
        }
        prevFstb = fstb;
        cashNeededOfPreviousOrder = convertToCurrency((app * fstb).toFixed(4));
        if (isSplitOrder) {
          console.log("p01, i1,app, fstb,cashNeededOfPreviousOrder", p01, i1, app, fstb, cashNeededOfPreviousOrder);
        }
        prevStockOwn = stockOwn;
        stockOwn = convertToUnits(i1);
        console.log("fstb_______________", fstb, cashNeededOfPreviousOrder);
      }

      let orderIx = -1;

      if (orderList.length > 0) {
        let lad_lvl_extra_Cash = 0;
        for (const order of orderList) {
          ladderIdx++;
          currQty += convertToUnits(order.order_units);

          cumulative_cash_gain += convertToCurrency(order.order_cash_gain);
          accCashLeft = convertToCurrency(ladderDetails.lad_cash_allocated) + cumulative_cash_gain;

          const updateData = {};
          updateData.account_cash_left_in_ladders = convertToCurrency(accCashLeft);
          // await dd_user_account_details.update(updateData, { where: { account_id: order.order_user_id, isAccountDetailsDeleted: false, account_trading_mode: "REAL" } })

          prevStockOwn = stockOwn;
          stockOwn += convertToUnits(order.order_closed_units);
          console.log("stockOwn, prevStockOwn", stockOwn, prevStockOwn);
          currIdx++
          orderIx++;
          console.log("orderIx, orderList.length", orderIx, orderList.length);
          totalBrokerage += convertToCurrency(order.actual_brokerage_cost);
          totalTax += convertToCurrency(order.total_tax_cost);
          lad_recent_order_id = order.order_id;
          // cumulativeExtraCashGenerated += convertToCurrency(order.order_extra_cash_generated);
          // order.order_cash_gain = - (convertToCurrency(order.order_closed_units) * convertToCurrency(order.order_execution_price));
          cumulative_executed_orders++;
          lad_executed_orders++;
          lad_last_trade_order_price = order.order_open_price;
          if (i == 0 && acc_idx == 0) {
            const app = convertToCurrency((convertToCurrency(order.order_open_price) / 2).toFixed(6));
            prevApp = app;

            const nb = convertToCurrency((convertToCurrency(order.order_open_price) / s).toFixed(6));

            fstb = convertToCurrency((nb * d).toFixed(6));
            prevFstb = fstb;

            const cashNeededForCurrentOrder = convertToCurrency((app * fstb).toFixed(4));
            cashNeededOfPreviousOrder = cashNeededForCurrentOrder;

            if (order.order_type == "BUY") {
              trade_idx++;
              const findLatestTrade = findLatestTrades(findAllTrades, trade_idx);
              // console.log("findLatestTrade", findLatestTrade);
              const updateTradData = {
                trade_cash_gain: order.order_cash_gain,
                trade_extra_cash_generated: 0,
                trade_unsettled_trade_units: order.order_units,
                trade_settled_trade_units: 0,
                trade_total_units: order.order_units,
                next_trade_id: null,
                trade_realized_profit: 0,
                trade_status: "UNSETTLED",
                trade_execution_price: order.order_execution_price,
              }
              cumulativeUnsoldStockCashGain += convertToCurrency(order.order_cash_gain);
              console.log("cumulativeRealizedProfit cumulativeUnsoldStockCashGain order.cashGAIN cumulative_cash_gain id", cumulativeRealizedProfit, cumulativeUnsoldStockCashGain, order.order_cash_gain, cumulative_cash_gain, order.order_id);

              await dd_trades.update(updateTradData, { where: { trade_id: findLatestTrade.trade_id } });

              const updateOrderTradData = {
                ot_trade_units: updateTradData.trade_unsettled_trade_units,
                ot_order_units: order.order_units,
                ot_trade_order_units: order.order_units,
              }

              await dd_orders_trades.update(updateOrderTradData, { where: { ot_order_id: order.order_id } });

              const updateData = {};
              updateData.lad_unsold_stock_cash_gain = order.order_cash_gain;
              updateData.lad_realized_profit = 0;
              await dd_ladders_implementation.update(updateData, { where: { lad_id: ladderDetails.lad_id } });

            }

            lad_current_quantity += convertToUnits(order.order_closed_units);
            i++;
            continue;
          }

          let cashGainForCurrentOrder = convertToCurrency(order.order_cash_gain);

          let extraCashGeneratedForCurrentOrder = 0;
          let cashNeededForCurrentOrder = 0;
          if (order.order_follow_up == "ADD_CASH" || order.order_follow_up == "WITHDRAW_CASH" || order.order_follow_up == "MODIFY_TARGET") {
            extraCashGeneratedForCurrentOrder = 0;
            console.log("lad_current_quantity", lad_current_quantity);
            i1 = lad_current_quantity;
            p01 = convertToCurrency(order.order_open_price);
            const app = convertToCurrency((convertToCurrency(order.order_open_price) / 2).toFixed(6));
            prevApp = app;

            const nb = convertToCurrency((convertToCurrency(order.order_open_price) / s).toFixed(6));

            fstb = convertToCurrency((nb * d).toFixed(6));
            prevFstb = fstb;

            const cashNeededForCurrentOrder = convertToCurrency((app * fstb).toFixed(4));

            const value = cashNeededOfPreviousOrder - cashNeededForCurrentOrder + cashGainForCurrentOrder;
            extraCashGeneratedForCurrentOrder = 0;
            extraCashGeneratedForCurrentOrder = convertToCurrency((3270.51).toFixed(2));
            // extraCashGeneratedForCurrentOrder = convertToCurrency((Math.round(value * 100) / 100).toFixed(2));

            cashNeededOfPreviousOrder = convertToCurrency((cashNeededForCurrentOrder).toFixed(4));
          }
          else if (order.order_follow_up == "NO_FOLLOW_UP") {
            extraCashGeneratedForCurrentOrder = 0;
            fstb = convertToCurrency((fstb - convertToUnits(order.order_closed_units)).toFixed(6));
            prevFstb = fstb;

            cashNeededForCurrentOrder = cashNeededOfPreviousOrder;
          }
          else {
            fstb = convertToCurrency((fstb - convertToUnits(order.order_closed_units)).toFixed(6));
            // app = convertToCurrency(((p01 - (stockOwn - i1) * s / d) / 2).toFixed(6));
            const diffStockOWn = (stockOwn - prevStockOwn) * s / d / 2;
            app = prevApp - diffStockOWn;
            if (isSplitOrder) {
              console.log("app, fstb, prevApp, stockOwn, prevStockOwn, s, d, diffStockOWn", app, fstb, prevApp, stockOwn, prevStockOwn, s, d, diffStockOWn);
            }
            prevApp = app;
            cashNeededForCurrentOrder = convertToCurrency((app * fstb).toFixed(4));
            const value = cashNeededOfPreviousOrder - cashNeededForCurrentOrder + cashGainForCurrentOrder;
            extraCashGeneratedForCurrentOrder = convertToCurrency((Math.round(value * 100) / 100).toFixed(2));
            cashNeededOfPreviousOrder = convertToCurrency((cashNeededForCurrentOrder).toFixed(4));
            prevFstb = fstb;
          }
          order_extra_cash_generated = convertToCurrency(order_extra_cash_generated.toFixed(2)) + convertToCurrency(extraCashGeneratedForCurrentOrder.toFixed(2));
          console.log("order_extra_cash_generated________", convertToCurrency(extraCashGeneratedForCurrentOrder.toFixed(2)), order.order_id);

          lad_cash_needed = convertToCurrency(cashNeededForCurrentOrder.toFixed(4));

          console.log("extraCashGeneratedForCurrentOrder", extraCashGeneratedForCurrentOrder);

          lad_cash_left = convertToCurrency(ladderDetails.lad_cash_allocated) + convertToCurrency(cumulative_cash_gain);

          if (order.order_type == "BUY") {
            if (trade_idx >= 0) {
              const previousTrade = findAllTrades[trade_idx];
              previous_trade_id = previousTrade.trade_id;
            }
            trade_idx++;
            const findLatestTrade = findLatestTrades(findAllTrades, trade_idx);
            await createOrderTradeIfNotExist(order, findLatestTrade);

            findLatestTrade.trade_cash_gain = cashGainForCurrentOrder;
            findLatestTrade.trade_extra_cash_generated = extraCashGeneratedForCurrentOrder;

            const updateTradData = {
              trade_cash_gain: cashGainForCurrentOrder,
              trade_extra_cash_generated: extraCashGeneratedForCurrentOrder,
              trade_unsettled_trade_units: order.order_units,
              trade_settled_trade_units: 0,
              trade_status: "UNSETTLED",
              trade_previous_trade_id: previous_trade_id,
              trade_execution_price: order.order_execution_price,
              trade_total_units: order.order_units,
              next_trade_id: null,
              trade_realized_profit: 0,
            }
            cumulativeUnsoldStockCashGain += cashGainForCurrentOrder;

            await dd_trades.update({ next_trade_id: findLatestTrade.trade_id }, { where: { trade_id: previous_trade_id } })
            await dd_trades.update(updateTradData, { where: { trade_id: findLatestTrade.trade_id } });

            const updateOrderTradData = {
              ot_trade_units: updateTradData.trade_unsettled_trade_units,
              ot_order_units: order.order_units,
              ot_trade_order_units: order.order_units,
            }
            await dd_orders_trades.update(updateOrderTradData, { where: { ot_order_id: order.order_id } });
            lad_recent_trade_id = findLatestTrade.trade_id;

            const ladder = await dd_ladders_implementation.findByPk(ladderDetails.lad_id);
            const updateData = {};
            updateData.lad_unsold_stock_cash_gain = convertToCurrency(ladder.lad_unsold_stock_cash_gain) + convertToCurrency(order.order_cash_gain);
            await dd_ladders_implementation.update(updateData, { where: { lad_id: ladderDetails.lad_id } });

            await dd_ladders_implementation.update(
              {
                lad_current_quantity: lad_current_quantity,
                lad_recent_trade_id: lad_recent_trade_id,
              },
              { where: { lad_id: ladderDetails.lad_id } }
            );
            // console.log("updateData.lad_unsold_stock_cash_gain", updateData.lad_unsold_stock_cash_gain);

          } else {
            const findLatestTrade = findLatestTrades(findAllTrades, trade_idx);
            await createOrderTradeIfNotExist(order, findLatestTrade);
            const tradeDetailsFromDB = await dd_trades.findByPk(findLatestTrade.trade_id, {
              raw: true,
            });
            const updateOrderTradData = {
              ot_trade_units: tradeDetailsFromDB.trade_unsettled_trade_units,
              ot_order_units: order.order_units,
              ot_trade_order_units: order.order_units,
            }
            await dd_orders_trades.update(updateOrderTradData, { where: { ot_order_id: order.order_id } });

            const { totalRealizedProfit, totalUnsoldStockCashGain, currentTradeId } = await calculateRealizedProfitAndUnsoldStocksCashGain(
              order.order_closed_units,
              order.order_execution_price,
              ladderDetails.lad_id,
              extraCashGeneratedForCurrentOrder,
              findAllTrades,
              trade_idx,
              lad_current_quantity,
              order
            );

            await updateOrderTradesParameters(order.order_id, order.order_closed_units, order.order_execution_price);
            const updateData = {};

            cumulativeRealizedProfit += convertToCurrency(totalRealizedProfit);
            cumulativeUnsoldStockCashGain += convertToCurrency(totalUnsoldStockCashGain);
            updateData.lad_realized_profit = cumulativeRealizedProfit;
            updateData.lad_unsold_stock_cash_gain = cumulativeUnsoldStockCashGain;

            await dd_orders.update(
              { order_realized_profit: totalRealizedProfit },
              { where: { order_id: order.order_id } }
            );
            await dd_ladders_implementation.update(updateData, { where: { lad_id: ladderDetails.lad_id } });
            trade_idx = currentTradeId;

            lad_recent_trade_id = findAllTrades[trade_idx]?.trade_id || null;
            await dd_ladders_implementation.update(
              {
                lad_current_quantity: lad_current_quantity,
                lad_recent_trade_id: lad_recent_trade_id,
              },
              { where: { lad_id: ladderDetails.lad_id } }
            );

          }

          console.log("cumulativeRealizedProfit cumulativeUnsoldStockCashGain order.cashGAIN cumulative_cash_gain id", cumulativeRealizedProfit, cumulativeUnsoldStockCashGain, order.order_cash_gain, cumulative_cash_gain, order.order_id);

          lad_current_quantity += convertToUnits(order.order_closed_units);

          await dd_orders.update(
            {
              order_extra_cash_generated: extraCashGeneratedForCurrentOrder,
              cumulative_extra_cash_generated_in_ladder: order_extra_cash_generated,
              cumulative_executed_orders: cumulative_executed_orders,
              cumulative_cash_gain: cumulative_cash_gain,
              order_lad_current_quantity: lad_current_quantity,
              // order_cash_gain: order.order_cash_gain,
              order_lad_cash_left: lad_cash_left,
              order_lad_cash_needed: convertToCurrency(cashNeededForCurrentOrder.toFixed(4)),
            },
            { where: { order_id: order.order_id } }
          );

          lad_lvl_extra_Cash = convertToCurrency(lad_cash_left) - convertToCurrency(cashNeededForCurrentOrder)

          totalExtraCashGenerated += convertToCurrency(
            extraCashGeneratedForCurrentOrder
          );
        }

        const openOrderCnt = await dd_orders.count({ where: { order_status: "OPEN", order_ladder_id: ladderDetails.lad_id, isDeletedOrders: false } });

        console.log("fstb[currIdx]", fstb);

        const [updatedRowCount] = await dd_ladders_implementation.update(
          {
            lad_extra_cash_generated: totalExtraCashGenerated,
            lad_cash_gain: cumulative_cash_gain,
            lad_executed_orders: lad_executed_orders,
            lad_current_quantity: lad_current_quantity,
            lad_recent_order_id: lad_recent_order_id,
            lad_cash_left: lad_cash_left,
            lad_cash_needed: lad_cash_needed,
            lad_last_trade_order_price: lad_last_trade_order_price,
            lad_recent_trade_id: lad_recent_trade_id,
            no_of_orders: lad_executed_orders,
            // lad_open_orders: openOrderCnt,
            future_stock_to_buy: fstb,
            // actual_brokerage_cost: totalBrokerage,
            // total_tax_cost: totalTax
          },
          { where: { lad_id: ladderDetails.lad_id } }
        );

        console.log("totalExtraCashGenerated__________", totalExtraCashGenerated);

        const updatedLadderDetails = await dd_ladders_implementation.findByPk(ladderDetails.lad_id, { raw: true });
        const ladderCnt = await dd_ladders_implementation.count({ where: { lad_position_id: ladderDetails.lad_position_id } });
        const position_details = await dd_positions.findOne({ where: { postn_id: ladderDetails.lad_position_id } });
        const postn_average_purchase_price = -convertToCurrency(updatedLadderDetails.lad_cash_gain) / convertToUnits(updatedLadderDetails.lad_current_quantity);


        position_details.postn_cash_gain = updatedLadderDetails.lad_cash_gain;//
        position_details.postn_realized_profit = cumulativeRealizedProfit;
        position_details.postn_average_purchase_price = postn_average_purchase_price;
        position_details.postn_total_quantity = updatedLadderDetails.lad_current_quantity;
        position_details.postn_cash_needed = updatedLadderDetails.lad_cash_needed;//
        position_details.postn_extra_cash_generated = totalExtraCashGenerated;//
        position_details.postn_unsold_stock_cash_gain = cumulativeUnsoldStockCashGain;//
        position_details.postn_last_executed_price = updatedLadderDetails.lad_last_trade_order_price;//
        position_details.postn_number_of_ladders = ladderCnt;

        // position_details.actual_brokerage_cost = totalBrokerage;
        // position_details.total_tax_cost = totalTax;

        // console.log("ladderCnt", ladderCnt);
        await position_details.save();

        console.log("position_details", position_details);

        if (updatedRowCount > 0) {
          console.log(`✅ Ladder ${ladderDetails.lad_id} updated successfully.`);
        } else {
          console.log(`⚠️ Ladder ${ladderDetails.lad_id} update failed.`);
        }
      }
    }

  } catch (error) {
    throw error;
  }
}


const updateLadderValues = async (ladderId = 7728) => {
  // await dd_orders.update({
  //   // order_automated: 1,
  //   // order_ticker_id: 11066,
  //   // order_stock_name: "GOKULAGRO",
  //   // order_ladder_id: 7728,
  //   order_status: "CLOSED",
  //   // order_position_id: 3388,
  // }, {
  //   where: {
  //     order_ladder_id: ladderId,
  //     order_user_id: 1099,
  //     order_trading_mode: "REAL",
  //     order_status: "OPEN",
  //     isDeletedOrders: false
  //   }
  // });

  const orderList = await dd_orders.findAll({
    where: {
      order_ladder_id: ladderId,
      order_user_id: 1099,
      order_trading_mode: "REAL",
      order_status: "OPEN",
      isDeletedOrders: false
    },
    raw: true
  });
  const orderType = []

  const orderUnits = [];

  const orderCasGain = [];
  const orderExePrice = [];
  const orderOpnPrice = []

  let idx = -1;
  for (const order of orderList) {
    idx++
    // await dd_orders.update({
    //   order_type: orderType[idx],
    //   order_units: orderUnits[idx],
    //   order_open_price: orderOpnPrice[idx],
    //   order_closed_units: orderUnits[idx],
    //   order_cash_gain: orderCasGain[idx],
    //   order_execution_price: orderExePrice[idx]
    // }, {
    //   where: {
    //     order_id: order.order_id,
    //   }
    // });
  }
  console.log("DONE updated");
}

const addBrokerageAndTaxes = async (userId = 1099) => {
  const tax_and_other_charges = [
    0.45,
    0.61,
    2.31,
    0.12,
    1.56,
    1.92,
    11.19,
    9.11,
    0.00,
    3.12
  ];
  const orderIds = [
    212509,
    212510,
    212511,
    212512,
    212513,
    212514,
    212515,
    212516,
    212517,
    0,
    212518
  ];
  const cumulativeCharges = [
    8208.64,
    8211.71,
    8214.02,
    8214.14,
    8218.67,
    8224.55,
    8257.02,
    8283.45,
    8307.05,
    8316.11
  ];
  const charges = [
    2.49,
    2.46,
    0.00,
    0.00,
    2.97,
    3.96,
    21.28,
    17.32,
    23.60,
    5.94
  ];


  const brokerageChargesList = await dd_brokerage_and_taxes.findAll({
    where: {
      cumulative_charges: { [Op.eq]: 0.00 },
      reg_id: userId
    }
  })

  let idx = -1;
  for (const brokerageCharges of tax_and_other_charges) {
    idx++;
    const brokerAndTaxObj = {
      reg_id: userId,
      orderId: orderIds[idx],
      tax_and_other_charges: convertToCurrency(tax_and_other_charges[idx]),
      cumulative_charges: convertToCurrency(cumulativeCharges[idx]),
      brokerage_charges: convertToCurrency(charges[idx]),
    }
    if (orderIds[idx] != 0) {
      await dd_brokerage_and_taxes.create(brokerAndTaxObj);

      // await dd_brokerage_and_taxes.create(brokerAndTaxObj);
      // await dd_brokerage_and_taxes.update(brokerAndTaxObj, {
      //   where: {
      //     cumulative_charges: { [Op.eq]: 0.00 },
      //     reg_id: userId,
      //     id: brokerageCharges.id
      //   }
      // })
    } else {
      const brokerAndTaxObj = {
        reg_id: userId,
        tax_and_other_charges: convertToCurrency(tax_and_other_charges[idx]),
        cumulative_charges: convertToCurrency(cumulativeCharges[idx]),
        brokerage_charges: convertToCurrency(charges[idx]),
      }
      await dd_brokerage_and_taxes.create(brokerAndTaxObj);

    }

  }

  console.log("DONE update addBrokerageAndTaxes");

}

// (async () => {
//   await updateAccountParameters()
// })()
// (async () => {
//   await addBrokerageAndTaxes()
// })()

// (async () => {
//   await updateLadderValues()
// })()
// (async () => {
//   await createBuyAndSellOrder()
// })()

// (async () => {
//   await fixRealLadderValues()
// })()
// (async () => {
//   await fixLadderOrderExecutionEntryCreatedMultipleTimes(7375)
// })()
// (async () => {
//   await fixLadderOrderExecutionEntryCreatedMultipleTimesUpdatedForMaitreesAcc(6847, 7728)
// })()
// (async () => {
//   await updateAccountParametersForRealAccount(1099)
// })()

