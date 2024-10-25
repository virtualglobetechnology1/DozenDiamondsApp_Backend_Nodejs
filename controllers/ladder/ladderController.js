const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const {
  createLadderName,
  transformedLadderData,
  updateLadderParameters,
  handleStartTradingMode,
  handleStopTradingMode,
  findNameAndExchange,
} = require("./ladderMethods");
const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const {
  dd_registrations,
  dd_user_configurations,
  dd_selected_stocks,
} = require("../../util/associations");
const {
  getLadderCreationTickers,
} = require("../selectedStocks/selectedStockMethods");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const {
  dd_ladders_definition,
} = require("../../models/ladder/ladderDefinitationModel");
const { sequelizeInstance } = require("../../util/database");
const { updateCountFieldsInAccountTbl } = require("../account/accountMethods");
const { create_user_activity } = require("../activity/activityMethods");
const { Sequelize } = require("sequelize");
const {
  cancelSimulatedOrderOfLadder,
  createOrder,
  updateOrderStatusParameters,
} = require("../order/orderMethods");
const {
  addLadderCashNeededInAccountUnallocatedCash,
  updateAccountPerformanceParameters,
  updateAccountCalculatedValuesParameters,
} = require("../account/accountUpdateMethods");
const { simulatedBroker } = require("../broker/simulatedBrokerMethods");
const { createOrderTrades } = require("../orderTrade/orderTradeMethods");
const {
  calculateCashGain,
  calculateExtraCashGenerated,
  calculateRealizedProfitAndUnsoldStocksCashGain,
  calculateCashNeededForCurrentOrder,
  calculateCashNeededForPreviousOrder,
} = require("../calculations/calculations");
const { createOrUpdatePosition } = require("../position/positionMethods");
const { dd_trades } = require("../../models/trade/tradeModels");
const { dd_positions } = require("../../models/position/positionModels");
const {
  errorResponse,
  successResponse,
} = require("../errorhandler/responseHandler");
const { dd_orders } = require("../../models/order/orderModel");

const implementTheLadder = async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id);
    const tradingMode = req.current_trading_mode;
    const ladderDefinitionId = req.lad_definition_id;
    // console.log("there is the req", req.body);
    const {
      lad_ticker_id,
      lad_cash_allocated,
      lad_minimum_price,
      lad_initial_buy_quantity,
      lad_default_buy_sell_quantity,
      lad_target_price,
      lad_num_of_steps_above,
      lad_num_of_steps_below,
      lad_cash_needed,
      lad_initial_buy_price,
      lad_step_size,
      target_price_multiplier,
      continue_trading_after_hitting_target_price,
    } = req.body;

    const newLadderName = await createLadderName(userId, lad_ticker_id);

    const stockDetails = await findNameAndExchange(lad_ticker_id);
    const ticker = stockDetails.ticker;
    const stockExchange = stockDetails.ticker_exchange;

    const ladderImplementationDetails = await dd_ladders_implementation.create({
      lad_definition_id: ladderDefinitionId,
      lad_user_id: userId,
      lad_position_id: null,
      lad_ticker: ticker,
      lad_name: newLadderName,
      lad_status: "INACTIVE",
      lad_ticker_id: lad_ticker_id,
      lad_exchange: stockExchange,
      lad_trading_mode: tradingMode,
      lad_cash_allocated: lad_cash_allocated,
      lad_cash_gain: 0.0,
      lad_cash_left: lad_cash_allocated,
      lad_minimum_price: lad_minimum_price,
      lad_initial_buy_quantity: lad_initial_buy_quantity,
      lad_default_buy_sell_quantity: lad_default_buy_sell_quantity,
      lad_target_price: lad_target_price,
      lad_num_of_steps_above: lad_num_of_steps_above,
      lad_num_of_steps_below: lad_num_of_steps_below,
      lad_cash_needed:
        lad_cash_needed + lad_initial_buy_price * lad_initial_buy_quantity,
      lad_initial_buy_price: lad_initial_buy_price,
      lad_current_quantity: 0,
      lad_step_size: lad_step_size,
      target_price_multiplier: target_price_multiplier,
      continue_trading_after_hitting_target_price:
        continue_trading_after_hitting_target_price,
    });

    await updateCountFieldsInAccountTbl(userId, tradingMode);

    let type = "Create Ladder";
    let jsonData = {
      target_price: convertToCurrency(
        ladderImplementationDetails.dataValues.lad_target_price
      ),
      initial_purchase_price: convertToCurrency(
        ladderImplementationDetails.dataValues.lad_initial_buy_price
      ),
      minimum_price: convertToCurrency(
        ladderImplementationDetails.dataValues.lad_minimum_price
      ),
      step_size: convertToCurrency(
        ladderImplementationDetails.dataValues.lad_step_size
      ),
      lad_amount: convertToCurrency(
        ladderImplementationDetails.dataValues.lad_cash_left
      ),
    };

    await create_user_activity(
      `${ladderImplementationDetails.dataValues.lad_ticker} ${ladderImplementationDetails.dataValues.lad_name} Created.`,
      ladderImplementationDetails.dataValues.lad_user_id,
      ladderImplementationDetails.dataValues.lad_id,
      jsonData,
      type,
      res
    );

    next();
  } catch (error) {
    console.log(error);
    await errorResponse(res, 500);
  }
};

const saveLadderDefinition = async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id);

    const {
      lad_ticker_id,
      lad_cash_allocated,
      lad_minimum_price,
      lad_initial_buy_quantity,
      lad_default_buy_sell_quantity,
      lad_target_price,
      lad_num_of_steps_above,
      lad_initial_buy_price,
    } = req.body;
    console.log("lad_initial_buy_price", lad_initial_buy_price);
    //create ladder definition
    const createdladderDefinition = await dd_ladders_definition.create({
      lad_definition_user_id: userId,
      lad_definition_ticker_id: lad_ticker_id,
      lad_definition_cash_allocation: lad_cash_allocated,
      lad_definition_minimum_price: lad_minimum_price,
      lad_definition_initial_buy_quantity: lad_initial_buy_quantity,
      lad_definition_default_buy_sell_quantity: lad_default_buy_sell_quantity,
      lad_definition_target_price: lad_target_price,
      lad_definition_num_of_steps_above: lad_num_of_steps_above,
      lad_definition_initial_buy_price: lad_initial_buy_price,
    });

    console.log("createdladderDefinition", createdladderDefinition.dataValues);

    req.lad_definition_id =
      createdladderDefinition.dataValues.lad_definition_id;

    next();
    // await successResponse(res, 201, "Ladder created successfully")
  } catch (error) {
    console.log(error);
    await errorResponse(res, 500);
  }
};

const getImplementedLadders = async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    const tradingMode = req.current_trading_mode;
    const ladderDetails = await dd_ladders_implementation.findAll({
      attributes: { exclude: ["lad_deleted", "createdAt", "updatedAt"] },
      where: {
        lad_user_id: userId,
        lad_deleted: 0,
        lad_trading_mode: tradingMode,
      },
      raw: true,
    });
    for (let ladder of ladderDetails) {
      let orderList = await dd_orders.findAll({
        where: {
          order_user_id: userId,
          order_status: "OPEN",
          order_trading_mode: tradingMode,
          order_ladder_id: ladder.lad_id,
        },
        raw: true,
      });

      if (orderList.length === 0) {
        orderList = await dd_orders.findAll({
          where: {
            order_user_id: userId,
            order_status: "OPEN",
            order_trading_mode: tradingMode,
            order_position_id: ladder.lad_position_id,
          },
          raw: true,
        });
      }
      let isNoFollowUp = true;
      if (orderList.length === 0) {
        isNoFollowUp = false;
      }
      for (let order of orderList) {
        if (order.order_follow_up == "Buy & Sell") {
          isNoFollowUp = false;
        }
      }
      if (isNoFollowUp) {
        ladder.order_follow_up = "NO_FOLLOW_UP";
      } else {
        ladder.order_follow_up = "Buy & Sell";
      }
    }
    const transformedData = await transformedLadderData(ladderDetails);
    const finalData = Object.values(transformedData);
    await successResponse(res, 200, "Ladder fetched successfully", finalData);
  } catch (error) {
    console.log(error);
    await errorResponse(res, 500);
  }
};

const getLadderdefinition = async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    const ladderDefinitionDetails = await dd_ladders_definition.findAll({
      where: { lad_definition_user_id: userId, lad_definition_deleted: 0 },
      raw: true,
    });
    await successResponse(
      res,
      200,
      "Ladder definition fetched successfully",
      ladderDefinitionDetails
    );
  } catch (error) {
    console.log(error);
    await errorResponse(res, 500);
  }
};
const fetchLadderCreationTickers = async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    const tradingMode = req.current_trading_mode;

    let ladderCreationTickersList = await getLadderCreationTickers(userId);
    const accountCashdetails = await dd_user_account_details.findOne({
      attributes: [
        "account_cash_for_new_ladders",
        "account_unallocated_cash",
        "account_extra_cash_left",
        "account_extra_cash_generated",
      ],
      where: { account_user_id: userId, account_trading_mode: tradingMode },
      raw: true,
    });

    await Promise.all(
      ladderCreationTickersList.data.ladder_creation_ticker_list.map(
        async (ticker) => {
          let ladderDetails = await dd_ladders_implementation.findAll({
            attributes: [
              "lad_id",
              "lad_user_id",
              "lad_ticker",
              "lad_name",
              "lad_status",
              "lad_ticker_id",
              "lad_exchange",
              "lad_cash_allocated",
              "lad_minimum_price",
              "lad_extra_cash_generated",
              "lad_initial_buy_quantity",
              "lad_default_buy_sell_quantity",
              "lad_target_price",
              "lad_initial_buy_price",
              "lad_definition_id",
              "lad_num_of_steps_above",
            ],
            where: {
              lad_user_id: userId,
              lad_ticker_id: ticker.ss_ticker_id,
              lad_deleted: 0,
              lad_trading_mode: tradingMode,
            },
            raw: true,
          });
          ticker.ladder_details = ladderDetails;
        }
      )
    );
    ladderCreationTickersList.data.account_cash_for_new_ladders =
      accountCashdetails.account_cash_for_new_ladders;
    ladderCreationTickersList.data.account_unallocated_cash =
      accountCashdetails.account_unallocated_cash;
    // ladderCreationTickersList.data.account_extra_cash_left = accountCashdetails.account_extra_cash_left
    ladderCreationTickersList.data.account_extra_cash_generated =
      accountCashdetails.account_extra_cash_generated;
    await successResponse(
      res,
      200,
      "ladder creation tickers fetched successfully",
      ladderCreationTickersList.data
    );
  } catch (error) {
    console.log(error);
    await errorResponse(res, 500);
  }
};
const updateLadder = async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    const ladId = parseInt(req.body.lad_id);
    console.log("ladId", ladId);
    const allowedParametersToUpdate = [
      "lad_cash_allocated",
      "lad_minimum_price",
    ];

    let requestedUpdateParameterObject = {};
    allowedParametersToUpdate.forEach((ele) => {
      if (req.body[ele] !== undefined && req.body[ele] !== null) {
        requestedUpdateParameterObject[ele] = req.body[ele];
      }
    });

    // console.log("requestedUpdateParameterObject", requestedUpdateParameterObject)

    if (!requestedUpdateParameterObject.lad_cash_allocated) {
      return errorResponse(res, 400, "parameter not allowed to update");
    }
    const result = await updateLadderParameters(
      ladId,
      userId,
      requestedUpdateParameterObject
    );

    if (result.status == true) {
      return successResponse(res, 200, "Parameters updated successfully");
    } else {
      return successResponse(res, 200, "Nothing to Update");
    }
  } catch (error) {
    await errorResponse(res, 500);
  }
};
const updateLadderImplementationStatus = async (req, res) => {
  try {
    const userId = convertToUnits(req.params.id);
    const ladderId = convertToUnits(req.body.lad_id);
    const ladderStatus = req.body.lad_status;
    const ladderReinvestExtraCash = req.body.lad_reinvest_extra_cash;
    const tradingMode = req.current_trading_mode;
    const updateObject = {};
    if (ladderStatus !== null && ladderStatus !== undefined) {
      updateObject.lad_status = ladderStatus;
    }
    if (
      ladderReinvestExtraCash !== null &&
      ladderReinvestExtraCash !== undefined
    ) {
      updateObject.lad_reinvest_extra_cash = ladderReinvestExtraCash;
    }
    const isLadderImplementationStatusUpdated =
      await dd_ladders_implementation.update(updateObject, {
        where: {
          lad_id: ladderId,
          lad_user_id: userId,
          lad_deleted: 0,
          lad_trading_mode: tradingMode,
        },
      });
    const ladderImplementationDetails =
      await dd_ladders_implementation.findByPk(ladderId, { raw: true });
    // Updating account cash needed for inactive ladders
    const {
      account_cash_needed_for_inactive_ladders,
      account_cash_needed_for_active_ladders,
    } = await dd_user_account_details.findOne({
      where: { account_user_id: userId, account_trading_mode: tradingMode },
      raw: true,
    });
    const updateAccountData = {};
    if (ladderStatus === "INACTIVE") {
      updateAccountData.account_cash_needed_for_inactive_ladders =
        convertToCurrency(account_cash_needed_for_inactive_ladders) +
        convertToCurrency(ladderImplementationDetails.lad_cash_needed);
      updateAccountData.account_cash_needed_for_active_ladders =
        convertToCurrency(account_cash_needed_for_active_ladders) -
        convertToCurrency(ladderImplementationDetails.lad_cash_needed);
    } else {
      updateAccountData.account_cash_needed_for_inactive_ladders =
        convertToCurrency(account_cash_needed_for_inactive_ladders) -
        convertToCurrency(ladderImplementationDetails.lad_cash_needed);
      updateAccountData.account_cash_needed_for_active_ladders =
        convertToCurrency(account_cash_needed_for_active_ladders) +
        convertToCurrency(ladderImplementationDetails.lad_cash_needed);
    }
    dd_user_account_details.update(updateAccountData, {
      where: {
        account_user_id: userId,
        account_trading_mode: tradingMode,
      },
      raw: true,
    });
    //create Activity
    let type = "Ladder Update";
    let jsonData = {};
    jsonData.target_price = convertToCurrency(
      ladderImplementationDetails.lad_target_price
    );
    jsonData.minimum_price = convertToCurrency(
      ladderImplementationDetails.lad_minimum_price
    );
    jsonData.step_size = convertToCurrency(
      ladderImplementationDetails.lad_step_size
    );
    await create_user_activity(
      `${ladderImplementationDetails.lad_ticker} ${ladderImplementationDetails.lad_name} Updated`,
      userId,
      ladderId,
      jsonData,
      type,
      res
    );
    return successResponse(res, 200, "ladder status updated successfully.", []);
  } catch (error) {
    return errorResponse(res, 500);
  }
};
const updateLadderImplementationAllLadderStatus = async (req, res) => {
  try {
    const userId = convertToUnits(req.params.id);
    const ladderStatus = req.body.lad_status;
    const tradingMode = req.current_trading_mode;
    const userLadders = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_deleted: 0,
        lad_trading_mode: tradingMode,
      },
    });

    if (userLadders.length === 0) {
      return errorResponse(res, 404, "Ladder Not Found", {
        description: "The requested resource was not found.",
        suggestion:
          "Please check the request parameters to ensure they are correct. If you believe this is an error, contact support for further assistance.",
      });
    }
    const updateLadderData = {};
    const updateAccountData = {};

    for (let i = 0; i < userLadders.length; i++) {
      const {
        account_cash_needed_for_inactive_ladders,
        account_cash_needed_for_active_ladders,
      } = await dd_user_account_details.findOne({
        where: { account_user_id: userId, account_trading_mode: tradingMode },
        raw: true,
      });
      if (ladderStatus === "INACTIVE") {
        updateLadderData.lad_status = "INACTIVE";
        updateAccountData.account_cash_needed_for_inactive_ladders =
          convertToCurrency(account_cash_needed_for_inactive_ladders) +
          convertToCurrency(userLadders[i].lad_cash_needed);
        updateAccountData.account_cash_needed_for_active_ladders =
          convertToCurrency(account_cash_needed_for_active_ladders) -
          convertToCurrency(userLadders[i].lad_cash_needed);
      } else {
        updateLadderData.lad_status = "ACTIVE";
        updateAccountData.account_cash_needed_for_inactive_ladders =
          convertToCurrency(account_cash_needed_for_inactive_ladders) -
          convertToCurrency(userLadders[i].lad_cash_needed);
        updateAccountData.account_cash_needed_for_active_ladders =
          convertToCurrency(account_cash_needed_for_active_ladders) +
          convertToCurrency(userLadders[i].lad_cash_needed);
      }
      if (ladderStatus !== userLadders[i].lad_status) {
        const isLadderImplementationStatusUpdated =
          await dd_ladders_implementation.update(updateLadderData, {
            where: { lad_id: userLadders[i].lad_id },
          });

        await dd_user_account_details.update(updateAccountData, {
          where: {
            account_user_id: userId,
            account_trading_mode: tradingMode,
          },
          raw: true,
        });
      }
    }

    return successResponse(res, 200, "Success");
  } catch (error) {
    console.log("error", error);
    return errorResponse(res, 500, error);
  }
};

const softDeleteLadderApi = async (req, res) => {
  try {
    const userId = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const ladderId = convertToUnits(req.body.lad_id);
    const productType = req.body.productType;
    const limitPrice = req.body.limitPrice;

    const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, {
      raw: true,
    });
    //first soft delete orders of that ladder
    await cancelSimulatedOrderOfLadder(ladderId, tradingMode, res);
    //add cash needed of that ladder in account_unallocated_cash
    await addLadderCashNeededInAccountUnallocatedCash(
      ladderDetails.lad_cash_needed,
      userId,
      tradingMode,
      res
    );

    //sell stocks at market price , after sell add stockQty*marketPrice in account_unallocated_cash

    //fetch market price
    const simulatedPriceData = await dd_selected_stocks.findOne({
      attributes: ["ss_simulated_price"],
      where: { ss_ticker_id: ladderDetails.lad_ticker_id, ss_reg_id: userId },
      raw: true,
    });

    const simulatedPrice = simulatedPriceData
      ? convertToCurrency(simulatedPriceData.ss_simulated_price)
      : null;

    console.log("simulatedPrice", simulatedPrice);
    //create order
    let sellOrderObject = {
      order_type: "SELL",
      order_status: "OPEN",
      order_ladder_name: ladderDetails.lad_name,
      order_user_id: userId,
      order_position_id: ladderDetails.lad_position_id,
      order_ladder_id: ladderDetails.lad_id,
      order_automated: 1,
      order_open_price: productType == "LIMIT" ? limitPrice : simulatedPrice,
      order_trading_mode: ladderDetails.lad_trading_mode,
      order_units: -ladderDetails.lad_current_quantity,
      order_closed_units: 0,
      order_cash_gain: 0,
      order_realized_profit: 0,
      order_exchange: ladderDetails.lad_exchange,
      order_ticker_id: ladderDetails.lad_ticker_id,
      order_stock_name: ladderDetails.lad_ticker,
    };

    if (productType == "LIMIT") {
      sellOrderObject.order_follow_up = "NO_FOLLOW_UP";
    }

    // console.log("sellOrderObject", sellOrderObject);
    //create sell order
    const sellOrderDetails = await createOrder(
      sellOrderObject,
      ladderDetails.lad_trading_mode,
      res
    );

    // console.log("sellOrderDetails", sellOrderDetails);

    const order = {
      units: sellOrderDetails.createOrderList[0].order_units,
      price: null,
      productType: productType == "LIMIT" ? "LIMIT" : "MARKET",
      orderType: "SELL",
      tickerId: ladderDetails.lad_ticker_id,
      userId: userId,
    };
    // // console.log("order", order);

    if (simulatedPrice < limitPrice) {
      console.log("Sell order for ladder created successfully.");
      return successResponse(
        res,
        200,
        "Sell order for ladder created successfully."
      );
    }

    // execute sell order
    const brokerOrderDetails = await simulatedBroker(order);
    console.log("brokerOrderDetails", brokerOrderDetails);

    if (
      brokerOrderDetails.status == "Executed" &&
      brokerOrderDetails.orderType == "SELL"
    ) {
      let type = `SELL Trade Execute`;
      let jsonData = {};

      jsonData.trade_exe_price = convertToCurrency(
        brokerOrderDetails.executedPrice
      );
      jsonData.ticketNumber = ladderDetails.lad_ticker_id;
      jsonData.buyQuantity = brokerOrderDetails.executedUnits;
      // console.log("result from activity", jsonData);
      // const orderDetails = await dd_orders.findByPk(sellOrderDetails.createOrderList[0].order_id, {
      //     raw: true,
      // });
      // console.log("order details ", orderDetails);
      await create_user_activity(
        `${sellOrderDetails.createOrderList[0].order_stock_name} Sell Order Executed.`,
        order.userId,
        sellOrderDetails.createOrderList[0].order_ladder_id,
        jsonData,
        type,
        res
      );
      // type = `buyOrderClosed`;
      //add in unallocated cash
      //calculate cash gain
      const cashGain = await calculateCashGain(
        brokerOrderDetails.executedUnits,
        brokerOrderDetails.executedPrice
      );
      const extraCashGenerated = await calculateExtraCashGenerated(
        cashGain,
        sellOrderDetails.createOrderList[0].order_id,
        sellOrderDetails.createOrderList[0].order_ladder_id
      );

      console.log("extraCashGenerated", extraCashGenerated);
      const { totalRealizedProfit, totalUnsoldStockCashGain } =
        await calculateRealizedProfitAndUnsoldStocksCashGain(
          brokerOrderDetails.executedUnits,
          brokerOrderDetails.executedPrice,
          sellOrderDetails.createOrderList[0].order_ladder_id,
          extraCashGenerated,
          res
        );

      //update in order table
      await updateOrderStatusParameters(
        sellOrderDetails.createOrderList[0].order_id,
        "CLOSED",
        brokerOrderDetails.executedUnits,
        cashGain,
        brokerOrderDetails.executedPrice,
        res
      );
      //add cash needed of that ladder in account_unallocated_cash
      await addLadderCashNeededInAccountUnallocatedCash(
        cashGain,
        userId,
        tradingMode,
        res
      );

      //find out all unsettled trades
      const unsettledTrades = await dd_trades.findAll({
        where: {
          trade_ladder_id: ladderId, // replace `ladderId` with the actual ladder ID
          trade_status: "UNSETTLED",
        },
      });
      if (!unsettledTrades.length === 0) {
        let totalUnsettledUnits = 0;

        await Promise.all(
          unsettledTrades.map(async (trade) => {
            // Add the trade's unsettled units to the total
            totalUnsettledUnits += trade.trade_unsettled_trade_units;

            // Update the trade's status to 'SETTLED' and unsettle the units
            trade.trade_status = "SETTLED";
            trade.trade_unsettled_trade_units = 0;

            // Save the updated trade record
            await trade.save();
          })
        );

        // Find the position for the ladder
        const position = await dd_positions.findOne({
          where: {
            postn_user_id: userId, // Assuming you have userId from context
            postn_ticker_id: unsettledTrades[0].trade_ticker_id, // Assuming all trades are for the same ticker
            postn_position_status: "OPEN",
          },
        });

        // Update position's total quantity
        if (position) {
          position.postn_total_quantity -= totalUnsettledUnits;
          position.postn_realized_profit += totalRealizedProfit;
          // If total quantity becomes zero, close the position
          if (position.postn_total_quantity <= 0) {
            position.postn_position_status = "CLOSED";
            position.postn_total_quantity = 0;
          }

          await position.save();
        }
      }
      //update ladder status
      await dd_ladders_implementation.update(
        { lad_status: "INACTIVE", lad_deleted: 1 },
        { where: { lad_id: ladderId } }
      );
      //
    }
    return successResponse(res, 200, "ladder deleted successfully.");
    //after all selling reconsulate position values like qty and realized profit.
    // await dd_ladders_implementation.update({ lad_status: "INACTIVE", lad_deleted: 1 }, { where: { lad_id: ladderId, lad_user_id: userId } })
  } catch (error) {
    console.log("error", error);
    errorResponse(res, 500);
  }
};

const checkSellOrderForLadder = async (userId) => {
  console.log("checkSellOrderForLadder--------------------");
  // let isSellOrderForLadderExecuted = false;
  // try {
  //   // access ladders using userId
  //   const ladders = await dd_ladders_implementation.findAll({
  //     where: { lad_user_id: userId },
  //     raw: true,
  //   });
  //   for (const ladder of ladders) {
  //     const userId = userId;
  //     const tradingMode = ladder.lad_trading_mode;
  //     const ladderId = ladder.lad_id;
  //     const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, {
  //       raw: true,
  //     });
  //     // Access NO_FOLLOW_UP sell orders using ladder
  //     const sellOrder = await dd_orders.findOne({
  //       where: {
  //         order_user_id: userId,
  //         order_ladder_id: ladderId,
  //         order_follow_up: "NO_FOLLOW_UP",
  //       },
  //       raw: true,
  //     });
  //     if (sellOrder) {
  //       console.log("sellOrder----", sellOrder);
  //       console.log(
  //         "sellOrder.order_open_price----",
  //         sellOrder.order_open_price
  //       );
  //       return;
  //     }
  //     return;
  //     //first soft delete orders of that ladder
  //     await cancelSimulatedOrderOfLadder(ladderId, tradingMode, res);
  //     //add cash needed of that ladder in account_unallocated_cash
  //     await addLadderCashNeededInAccountUnallocatedCash(
  //       ladderDetails.lad_cash_needed,
  //       userId,
  //       tradingMode,
  //       res
  //     );
  //     //sell stocks at market price , after sell add stockQty*marketPrice in account_unallocated_cash
  //     //fetch market price
  //     const simulatedPriceData = await dd_selected_stocks.findOne({
  //       attributes: ["ss_simulated_price"],
  //       where: { ss_ticker_id: ladderDetails.lad_ticker_id, ss_reg_id: userId },
  //       raw: true,
  //     });
  //     const simulatedPrice = simulatedPriceData
  //       ? convertToCurrency(simulatedPriceData.ss_simulated_price)
  //       : null;
  //     console.log("simulatedPrice", simulatedPrice);
  //     //create order
  //     let sellOrderObject = {
  //       order_type: "SELL",
  //       order_status: "OPEN",
  //       order_ladder_name: ladderDetails.lad_name,
  //       order_user_id: userId,
  //       order_position_id: ladderDetails.lad_position_id,
  //       order_ladder_id: ladderDetails.lad_id,
  //       order_automated: 1,
  //       order_open_price: productType == "LIMIT" ? limitPrice : simulatedPrice,
  //       order_trading_mode: ladderDetails.lad_trading_mode,
  //       order_units: -ladderDetails.lad_current_quantity,
  //       order_closed_units: 0,
  //       order_cash_gain: 0,
  //       order_realized_profit: 0,
  //       order_exchange: ladderDetails.lad_exchange,
  //       order_ticker_id: ladderDetails.lad_ticker_id,
  //       order_stock_name: ladderDetails.lad_ticker,
  //     };
  //     if (productType == "LIMIT") {
  //       sellOrderObject.order_follow_up = "NO_FOLLOW_UP";
  //     }
  //     // console.log("sellOrderObject", sellOrderObject);
  //     //create sell order
  //     const sellOrderDetails = await createOrder(
  //       sellOrderObject,
  //       ladderDetails.lad_trading_mode,
  //       res
  //     );
  //     // console.log("sellOrderDetails", sellOrderDetails);
  //     const order = {
  //       units: sellOrderDetails.createOrderList[0].order_units,
  //       price: null,
  //       productType: productType == "LIMIT" ? "LIMIT" : "MARKET",
  //       orderType: "SELL",
  //       tickerId: ladderDetails.lad_ticker_id,
  //       userId: userId,
  //     };
  //     // // console.log("order", order);
  //     if (simulatedPrice < limitPrice) {
  //       console.log("Sell order for ladder created successfully.");
  //       return successResponse(
  //         res,
  //         200,
  //         "Sell order for ladder created successfully."
  //       );
  //     }
  //     // execute sell order
  //     const brokerOrderDetails = await simulatedBroker(order);
  //     console.log("brokerOrderDetails", brokerOrderDetails);
  //     if (
  //       brokerOrderDetails.status == "Executed" &&
  //       brokerOrderDetails.orderType == "SELL"
  //     ) {
  //       let type = `SELL Trade Execute`;
  //       let jsonData = {};
  //       jsonData.trade_exe_price = convertToCurrency(
  //         brokerOrderDetails.executedPrice
  //       );
  //       jsonData.ticketNumber = ladderDetails.lad_ticker_id;
  //       jsonData.buyQuantity = brokerOrderDetails.executedUnits;
  //       // console.log("result from activity", jsonData);
  //       // const orderDetails = await dd_orders.findByPk(sellOrderDetails.createOrderList[0].order_id, {
  //       //     raw: true,
  //       // });
  //       // console.log("order details ", orderDetails);
  //       await create_user_activity(
  //         `${sellOrderDetails.createOrderList[0].order_stock_name} Sell Order Executed.`,
  //         order.userId,
  //         sellOrderDetails.createOrderList[0].order_ladder_id,
  //         jsonData,
  //         type,
  //         res
  //       );
  //       // type = `buyOrderClosed`;
  //       //add in unallocated cash
  //       //calculate cash gain
  //       const cashGain = await calculateCashGain(
  //         brokerOrderDetails.executedUnits,
  //         brokerOrderDetails.executedPrice
  //       );
  //       const extraCashGenerated = await calculateExtraCashGenerated(
  //         cashGain,
  //         sellOrderDetails.createOrderList[0].order_id,
  //         sellOrderDetails.createOrderList[0].order_ladder_id
  //       );
  //       console.log("extraCashGenerated", extraCashGenerated);
  //       const { totalRealizedProfit, totalUnsoldStockCashGain } =
  //         await calculateRealizedProfitAndUnsoldStocksCashGain(
  //           brokerOrderDetails.executedUnits,
  //           brokerOrderDetails.executedPrice,
  //           sellOrderDetails.createOrderList[0].order_ladder_id,
  //           extraCashGenerated,
  //           res
  //         );
  //       //update in order table
  //       await updateOrderStatusParameters(
  //         sellOrderDetails.createOrderList[0].order_id,
  //         "CLOSED",
  //         brokerOrderDetails.executedUnits,
  //         cashGain,
  //         brokerOrderDetails.executedPrice,
  //         res
  //       );
  //       //add cash needed of that ladder in account_unallocated_cash
  //       await addLadderCashNeededInAccountUnallocatedCash(
  //         cashGain,
  //         userId,
  //         tradingMode,
  //         res
  //       );
  //       //find out all unsettled trades
  //       const unsettledTrades = await dd_trades.findAll({
  //         where: {
  //           trade_ladder_id: ladderId, // replace `ladderId` with the actual ladder ID
  //           trade_status: "UNSETTLED",
  //         },
  //       });
  //       if (!unsettledTrades.length === 0) {
  //         let totalUnsettledUnits = 0;
  //         await Promise.all(
  //           unsettledTrades.map(async (trade) => {
  //             // Add the trade's unsettled units to the total
  //             totalUnsettledUnits += trade.trade_unsettled_trade_units;
  //             // Update the trade's status to 'SETTLED' and unsettle the units
  //             trade.trade_status = "SETTLED";
  //             trade.trade_unsettled_trade_units = 0;
  //             // Save the updated trade record
  //             await trade.save();
  //           })
  //         );
  //         // Find the position for the ladder
  //         const position = await dd_positions.findOne({
  //           where: {
  //             postn_user_id: userId, // Assuming you have userId from context
  //             postn_ticker_id: unsettledTrades[0].trade_ticker_id, // Assuming all trades are for the same ticker
  //             postn_position_status: "OPEN",
  //           },
  //         });
  //         // Update position's total quantity
  //         if (position) {
  //           position.postn_total_quantity -= totalUnsettledUnits;
  //           position.postn_realized_profit += totalRealizedProfit;
  //           // If total quantity becomes zero, close the position
  //           if (position.postn_total_quantity <= 0) {
  //             position.postn_position_status = "CLOSED";
  //             position.postn_total_quantity = 0;
  //           }
  //           await position.save();
  //         }
  //       }
  //       //update ladder status
  //       await dd_ladders_implementation.update(
  //         { lad_status: "INACTIVE", lad_deleted: 1 },
  //         { where: { lad_id: ladderId } }
  //       );
  //       //
  //     }
  //     return successResponse(res, 200, "ladder deleted successfully.");
  //     //after all selling reconsulate position values like qty and realized profit.
  //     // await dd_ladders_implementation.update({ lad_status: "INACTIVE", lad_deleted: 1 }, { where: { lad_id: ladderId, lad_user_id: userId } })
  //   }
  // } catch (error) {
  //   console.log("error", error);
  //   errorResponse(res, 500);
  // }
  // return isSellOrderForLadderExecuted;
};

const handleLadderStartStopStatus = async (req, res) => {
  try {
    const userId = convertToUnits(req.params.id);
    const requestedData = req.body;
    let ladderStartTradingMode = requestedData.reg_trading_status;
    let tradingMode = req.current_trading_mode;

    console.log("UserCurrentTradingMode", tradingMode);
    if (ladderStartTradingMode) {
      await handleStartTradingMode(true, userId, tradingMode, res, req);
    } else {
      await handleStopTradingMode(false, userId, tradingMode, res);
    }
    // return successResponse(res, 200, 'Success.')
  } catch (error) {
    return errorResponse(res, 500);
  }
};

const validateCash = async (req, res, next) => {
  try {
    const userId = convertToUnits(req.params.id);
    const requestedCashAllocation = req.body.lad_cash_allocated;

    const accountCashDetails = await dd_user_account_details.findOne({
      attributes: ["account_cash_for_new_ladders", "account_unallocated_cash"],
      where: { account_user_id: userId },
      raw: true,
    });

    // console.log("accountCashDetails", accountCashDetails)
    if (
      requestedCashAllocation >
      convertToCurrency(accountCashDetails.account_cash_for_new_ladders)
    ) {
      errorResponse(
        res,
        400,
        "Insufficient Cash in account to create this ladder, Please add sufficient funds to implement this ladder."
      );
    } else {
      next();
    }
  } catch (error) {
    console.log("error", error);
    errorResponse(res, 500);
  }
};

const updateAccountAndLadderCash = async (req, res) => {
  const userId = convertToUnits(req.params.id);
  const tradingMode = req.current_trading_mode;
  const requestedCashAllocation = convertToCurrency(
    req.body.lad_cash_allocated
  );
  const accountDetails = await dd_user_account_details.findOne({
    where: { account_user_id: userId, account_trading_mode: tradingMode },
    raw: true,
  });

  if (
    convertToCurrency(accountDetails.account_unallocated_cash) >=
    requestedCashAllocation
  ) {
    console.log("inside");
    //update in account table unallocated cash for trading and cash for new ladder
    //ex 10 lakh
    const newUnAllocatedCash =
      convertToCurrency(accountDetails.account_unallocated_cash) -
      requestedCashAllocation;
    const newAccountCashLeftForNewLadders =
      convertToCurrency(accountDetails.account_cash_for_new_ladders) -
      requestedCashAllocation;
    // const accountExtraCashLeft = convertToCurrency(accountDetails.account_extra_cash_left)
    // const newAccountExtraCashLeft = accountExtraCashLeft - extraCashLeftToBeUtilized

    //and or update  in account table add cash-needed
    const accountCashNeededForInactiveLadder = convertToCurrency(
      accountDetails.account_cash_needed_for_inactive_ladders
    );
    const newAccountCashNeededForInactiveLadder =
      accountCashNeededForInactiveLadder + requestedCashAllocation;
    const accountCashLeftInLadder = convertToCurrency(
      accountDetails.account_cash_left_in_ladders
    );
    const newAccountCashLeftInLadder =
      accountCashLeftInLadder + requestedCashAllocation;

    const isUpdated = await dd_user_account_details.update(
      {
        account_cash_left_in_ladders: newAccountCashLeftInLadder,
        account_unallocated_cash: newUnAllocatedCash,
        account_cash_needed_for_inactive_ladders:
          newAccountCashNeededForInactiveLadder,
        account_cash_for_new_ladders: newAccountCashLeftForNewLadders,
      },
      {
        where: {
          account_user_id: userId,
          account_trading_mode: tradingMode,
        },
      }
    );

    console.log("isUpdated", isUpdated);
  } else {
    //update in account table unallocated cash for trading and cash for new ladder pluse ladder extra cash
    //ex 10 lakh 5k
    const extraCashLeftToBeUtilized =
      requestedCashAllocation -
      convertToCurrency(accountDetails.account_unallocated_cash);
    const cashUtilizedFromUnallocatedCash =
      requestedCashAllocation - extraCashLeftToBeUtilized;
    const newAccountCashLeftForNewLadders =
      convertToCurrency(accountDetails.account_cash_for_new_ladders) -
      requestedCashAllocation;
    const accountExtraCashLeft = convertToCurrency(
      accountDetails.account_extra_cash_left
    );
    const newAccountExtraCashLeft =
      accountExtraCashLeft - extraCashLeftToBeUtilized;

    //and or update  in account table add cash-needed
    const accountCashNeededForInactiveLadder = convertToCurrency(
      accountDetails.account_cash_needed_for_inactive_ladders
    );
    const newAccountCashNeededForInactiveLadder =
      accountCashNeededForInactiveLadder + requestedCashAllocation;
    const accountCashLeftInLadder = convertToCurrency(
      accountDetails.account_cash_left_in_ladders
    );
    const newAccountCashLeftInLadder =
      accountCashLeftInLadder + cashUtilizedFromUnallocatedCash;

    await dd_user_account_details.update(
      {
        account_extra_cash_left: newAccountExtraCashLeft,
        account_cash_left_in_ladders: newAccountCashLeftInLadder,
        account_unallocated_cash: 0,
        account_cash_needed_for_inactive_ladders:
          newAccountCashNeededForInactiveLadder,
        account_cash_for_new_ladders: newAccountCashLeftForNewLadders,
      },
      {
        where: {
          account_user_id: userId,
          account_trading_mode: tradingMode,
        },
      }
    );
  }
  await successResponse(res, 201, "Ladder created successfully");
};
const fetchAllActiveSimulationTickers = async (req, res) => {
  try {
    const tradingMode = req.current_trading_mode;
    let userId = convertToUnits(req.params.id);

    const activeSimulationTickers = await dd_ladders_implementation.findAll({
      attributes: [
        [
          Sequelize.fn("DISTINCT", Sequelize.col("lad_ticker_id")),
          "lad_ticker_id",
        ],
        "lad_ticker",
      ],
      where: {
        lad_user_id: userId,
        lad_status: "ACTIVE",
        lad_deleted: 0,
        lad_trading_mode: tradingMode,
      },
      raw: true,
    });

    return successResponse(
      res,
      200,
      "Active ladders retrieved successfully.",
      activeSimulationTickers
    );
  } catch (error) {
    console.log("error-", error);
    return errorResponse(res, 500, error.message); // Added error message for clarity
  }
};

module.exports = {
  getLadderdefinition,
  saveLadderDefinition,
  validateCash,
  fetchLadderCreationTickers,
  implementTheLadder,
  getImplementedLadders,
  updateLadder,
  updateLadderImplementationStatus,
  softDeleteLadderApi,
  handleLadderStartStopStatus,
  updateAccountAndLadderCash,
  fetchAllActiveSimulationTickers,
  updateLadderImplementationAllLadderStatus,
  checkSellOrderForLadder,
};
