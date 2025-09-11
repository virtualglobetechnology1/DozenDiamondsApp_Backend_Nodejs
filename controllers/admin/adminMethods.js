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
const { handleLimitOrders } = require("../order/orderMethods.js");
const { fetchLadderStepSize, fetchDefaultBuySellQtyOfLadder } = require("../reuse/reuseable2Methods.js");
const { fetchLadderQuantity } = require("../reuse/reusableMethods.js");
const { checkWithPrice } = require("../order/orderGenerationMethods.js");
const { dd_user_account_details } = require("../../models/userAcount/userAccountModel.js");
const { BrokerInterface } = require("../../broker/broker.js");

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

const getMarketPrice = async (ladder) => {
  const stockData = await dd_user_stock.findOne({
    attributes: ["us_simulated_price"],
    where: {
      user_id: ladder.lad_user_id,
      us_ticker_id: ladder.lad_ticker_id,
      isDeleteUserStock: false,
    },
    raw: true,
  });

  const ltpStockPrice = await dd_stock.findOne({
    where: {
      ticker_id: ladder.lad_ticker_id,
    },
    attributes: ["ticker_price"],
    raw: true,
  });

  let price;
  if (
    ladder.lad_trading_mode === "REALTIME-PAPER" ||
    ladder.lad_trading_mode === "REAL"
  ) {
    price = ltpStockPrice.ticker_price;
  } else if (ladder.lad_trading_mode === "SIMULATION-PAPER") {
    price = stockData.us_simulated_price;
  }
  return price;
}

const extraCashGenerator = async (lad_id = 4391) => {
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
          (Math.pow(Number(previousOrderPrice), 2) *
            ladder.lad_default_buy_sell_quantity) /
          Number(ladder.lad_step_size) /
          2;


        let cashNeededForCurrentOrder =
          (Math.pow(Number(order.order_open_price), 2) *
            ladder.lad_default_buy_sell_quantity) /
          Number(ladder.lad_step_size) /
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

        // console.log("extraCashGeneratedForCurrentOrder", extraCashGeneratedForCurrentOrder);

        await dd_orders.update(
          {
            order_extra_cash_generated: extraCashGeneratedForCurrentOrder,
            cumulative_extra_cash_generated_in_ladder: order_extra_cash_generated,
            cumulative_executed_orders: cumulative_executed_orders,
            cumulative_cash_gain: cumulative_cash_gain,
            order_lad_current_quantity: lad_current_quantity,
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

      // console.log("totalExtraCashGenerated",totalExtraCashGenerated);
      // console.log("cumulative_cash_gain",cumulative_cash_gain);
      // console.log("cumulative_executed_orders",cumulative_executed_orders);
      // console.log("lad_current_quantity",lad_current_quantity);
      // console.log("lad_recent_order_id",lad_recent_order_id);
      // console.log("lad_cash_left",lad_cash_left);
      // console.log("lad_cash_needed",lad_cash_needed);
      // console.log("lad_last_trade_order_price",lad_last_trade_order_price);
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

const findAllTradesOfUsingOrders = async (lad_id) => {
  const executedBuyOrder = await dd_orders.findAll({
    where: {
      order_ladder_id: lad_id,
      order_status: "CLOSED",
      isDeletedOrders: false
    },
    raw: true
  });

  const orderIds = executedBuyOrder.map((order) => order.order_id);

  console.log("orderIds", orderIds);
  const findAllTrades = await dd_trades.findAll({
    attributes: ["trade_id", "trade_total_units", "trade_order_ticket_number", "trade_unsettled_trade_units", "trade_status"],
    where: {
      trade_ladder_id: lad_id,
      trade_order_ticket_number: { [Op.in]: orderIds }
    },
    order: [["createdAt", "ASC"]],
    raw: true
  });

  await dd_trades.destroy({
    where: {
      trade_ladder_id: lad_id,
      trade_order_ticket_number: { [Op.notIn]: orderIds }
    },
  });

  console.log("findAllTrades", findAllTrades);

  return findAllTrades;

}

const calculateRealizedProfitAndUnsoldStocksCashGain = async (
  soldUnits,
  orderExecutionPrice,
  ladderId,
  totalExtraCashGenerated,
  tradeList,
  trade_idx,
  res
) => {
  let unitsSoldInThisOrder = -soldUnits;
  const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, {
    attributes: ["lad_current_quantity", "lad_recent_trade_id"],
    raw: true,
  });


  let recent_trade_idx = trade_idx;
  if (ladderDetails.lad_current_quantity >= unitsSoldInThisOrder) {
    let remainingQtyToSettle = unitsSoldInThisOrder;

    let currentTradeId = recent_trade_idx;
    let totalRealizedProfit = 0;
    let totalUnsoldStockCashGain = 0;
    while (remainingQtyToSettle > 0) {
      const tradeDetails = findLatestTrades(tradeList, currentTradeId);
      const tradeDetailsFromDB = await dd_trades.findByPk(tradeDetails.trade_id, {
        raw: true,
      });

      let availableQtyInTrade = tradeDetailsFromDB.trade_unsettled_trade_units;

      if (availableQtyInTrade > 0) {
        let qtyToSettle = Math.min(availableQtyInTrade, remainingQtyToSettle);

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

        totalUnsoldStockCashGain +=
          convertToCurrency(tradeDetailsFromDB.trade_execution_price) * qtyToSettle;
        remainingQtyToSettle -= qtyToSettle;
        // console.log("availableQtyInTrade, remainingQtyToSettle, qtyToSettle", availableQtyInTrade, remainingQtyToSettle, qtyToSettle);
        availableQtyInTrade = availableQtyInTrade - qtyToSettle;

        console.log("availableQtyInTrade", availableQtyInTrade);


        if (availableQtyInTrade > 0) {
          await dd_trades.update(
            { trade_unsettled_trade_units: Sequelize.literal(`trade_unsettled_trade_units - ${qtyToSettle}`) },
            { where: { trade_id: tradeDetailsFromDB.trade_id } }
          );
        } else {
          await dd_trades.update(
            { trade_status: "SETTLED", trade_unsettled_trade_units: remainingQtyToSettle, },
            { where: { trade_id: tradeDetailsFromDB.trade_id } }
          );
          tradeList.splice(currentTradeId, 1);
          currentTradeId--;
        }
      }

    }
    return { totalRealizedProfit, totalUnsoldStockCashGain, currentTradeId, tradeList };
  } else {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while saving Ladder Definition."
      ),
      req.url
    );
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
  const brokerInterface = new BrokerInterface()
  await brokerInterface.createOrder(sellOrderObject, executedOrder.order_trading_mode);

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
  await brokerInterface.createOrder(buyOrderObject, executedOrder.order_trading_mode);



}

const findLatestTrades = (tradeList, idx) => {
  return tradeList[idx];
}

const checkPriceData = async () => {

  const result1 = await checkWithPrice(
    convertToCurrency(116.86),
    1759,
    116.86,
    111.58,
    156,
    156,
    2.64,
    156
  );
  console.log(result1);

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

// setTimeout(async () => {
//   await extraCashGenerator()
// }, 2000)

// setTimeout(async () => {
//   await toCreateNewOrderByExecutedOrder()
// }, 2000)
// setTimeout(async () => {
//   await checkPriceData()
// }, 2000)
// setTimeout(async () => {
//   await extraCashGenerator()
// }, 2000)
// setTimeout(async () => {
//   const ladderDetails = await dd_ladders_implementation.findAll({
//     attributes: ["lad_id"],
//     where: {
//       lad_user_id: { [Op.in]: [3201, 3657, 3200, 3215, 3860, 3859] },
//       lad_id: { [Op.notIn]: [4528, 4526, 4532, 5149, 4986, 5303, 5150, 5282] },
//       lad_status: "ACTIVE",
//       isDeleteLadImp: false,
//       lad_deleted: false
//     },
//     raw: true
//   })

//   console.log("ladderDetails________",ladderDetails,ladderDetails.length);
//   let cnt = 0;
//   for (const ladder of ladderDetails){
//     try {
//       cnt++;
//       await extraCashGenerator(ladder.lad_id)
//       console.log("Ladder cnt_______________", cnt);
//     } catch (error) {
//       console.log(error);
//     }

//   }
// }, 2000)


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

const updatePositionParameters = async () => {
  const positionDetails = await dd_positions.findOne({
    where: {
      postn_id: 2639
    }
  });

  console.log("positionDetails.postn_ticker", positionDetails.postn_ticker);

  const ladderList = await dd_ladders_implementation.findAll({
    where: {
      lad_status: "ACTIVE",
      lad_position_id: 2639,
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


const updateAccountParameters = async () => {
  const accountList = await dd_user_account_details.findAll({
    where: {
      account_trading_mode: "REALTIME-PAPER",
      isAccountDetailsDeleted: false
    }
  })

  console.log("accountList.length", accountList.length);

  let count = 0;
  // return;

  for (const accountDetails of accountList) {
    const userId = accountDetails.account_user_id;
    console.log("updateAccountParameters count", count++, userId);

    const positionList = await dd_positions.findAll({
      where: {
        postn_user_id: userId,
        postn_position_status: "OPEN",
        isDeletedPosition: false,
        postn_trading_mode: "REALTIME-PAPER",
      }
    })

    const ladderList = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_status: "ACTIVE",
        lad_deleted: false,
        isDeleteLadImp: false,
        lad_trading_mode: "REALTIME-PAPER",

      }
    });

    const ladderInactiveList = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_status: "INACTIVE",
        lad_deleted: false,
        isDeleteLadImp: false,
        lad_trading_mode: "REALTIME-PAPER",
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

    let allocatedCash = 0;
    let total_cash_needed = 0;
    for (const ladderDetails of ladderList) {
      allocatedCash += convertToCurrency(ladderDetails.lad_cash_allocated);
      total_cash_needed += convertToCurrency(ladderDetails.lad_cash_needed);
    }

    let unallocatedCash = convertToCurrency(accountDetails.account_funds_in_play) - convertToCurrency(allocatedCash);

    let inactiveCashNeeded = 0;
    for (const ladderDetails of ladderInactiveList) {
      if (ladderDetails.lad_initial_buy_executed == false) {
        inactiveCashNeeded = inactiveCashNeeded + convertToCurrency(ladderDetails.lad_cash_allocated);
      } else {
        inactiveCashNeeded = inactiveCashNeeded + convertToCurrency(ladderDetails.lad_cash_needed);
      }
      allocatedCash += convertToCurrency(ladderDetails.lad_cash_allocated);
      total_cash_needed += convertToCurrency(ladderDetails.lad_cash_needed);
    }

    console.log('unallocatedCash, total_extra_cash_left, total_extra_cash_generated, totalRealizedProfit, total_unsold_stocks_cash_gain, total_cash_needed, inactiveCashNeeded',unallocatedCash, total_extra_cash_left, total_extra_cash_generated, totalRealizedProfit, total_unsold_stocks_cash_gain, total_cash_needed, inactiveCashNeeded);
    

    await dd_user_account_details.update(
      {
        account_cash_for_new_ladders: unallocatedCash,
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

  }
}

const updateExtraCashForAccount = async () => {
  const accountList = await dd_user_account_details.findAll({
    where: {
      account_trading_mode: "REALTIME-PAPER",
      isAccountDetailsDeleted: false
    }
  });



}


// setTimeout(async () => {
//   await updateAccountParameters()
// }, 2000)
// setTimeout(async () => {
//   await updatePositionParameters()
// }, 2000)

module.exports = {
  customCsvFunctionForBackupUsersTbl,
  extraCashGenerator
}