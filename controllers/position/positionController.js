const { dd_positions } = require("../../models/position/positionModels");
const {
  successResponse,
  errorResponse,
} = require("../errorhandler/responseHandler");
const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const { getCurrentPrice } = require("../reuse/reusableMethods");
const { Op } = require("sequelize");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const { dd_trades } = require("../../models/trade/tradeModels");
const { dd_selected_stocks } = require("../../util/associations");
const { simulatedBroker } = require("../broker/simulatedBrokerMethods");
const {
  getUnrealizedProfitRequiredParameterList,
} = require("../trade/tradeMethods");

const { getPositionValueRequiredParameterList } = require("./positionMethods");
const fetchAllOpenPositions = async (req, res) => {
  try {
    const userId = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;

    const positionDetails = await dd_positions.findAll({
      where: {
        postn_user_id: userId,
        postn_position_status: "OPEN",
        postn_trading_mode: tradingMode,
      },
      raw: true,
    });

    for (let position of positionDetails) {
      //find current price and store in order object
      const orderList = await dd_orders.findAll({
        where: {
          order_user_id: userId,
          order_status: "OPEN",
          order_trading_mode: tradingMode,
          order_position_id: position.postn_id,
        },
        raw: true,
      });
      let isNoFollowUp = true;
      for (let order of orderList) {
        if (order.order_follow_up == "Buy&Sell") {
          isNoFollowUp = false;
        } else if (order.order_ladder_id) {
          isNoFollowUp = false;
        }
      }
      if (isNoFollowUp) {
        position.order_follow_up = "NO_FOLLOW_UP";
      } else {
        position.order_follow_up = "Buy&Sell";
      }
      position.current_price = await getCurrentPrice(
        position.postn_ticker_id,
        userId,
        tradingMode
      );
    }

    return successResponse(res, 200, "Success", positionDetails);
  } catch (error) {
    console.log(error);
    return errorResponse(res, 500);
  }
};

const closePosition = async (req, res) => {
  const isSellOrderExecuted = false;
  try {
    const userId = convertToUnits(req.params.id);
    const { postnId, productType, limitPrice } = req.body;
    let dataForAccountCalculation = {};
    let tickerName = null;
    let tickerId = null;
    // access order using positionId && close all the order based of postnId
    // const orders = await dd_orders.findAll({ where: { order_position_id: postnId }, raw: true })

    // Access laders using postn_Id of unsold stocks
    const laders = await dd_ladders_implementation.findAll({
      where: {
        lad_position_id: postnId,
        lad_deleted: 0,
        lad_current_quantity: { [Op.gt]: 0 },
      },
      order: [["createdAt", "ASC"]],
      raw: true,
    });

    // calculate total unsold stocks
    let ladderInfoAccordingToExchange = {};
    let openPrice = null;
    let exchanges = [];
    let stockName = null;
    let ladDefaultBuySellQuantity = null;

    const getMarketOrSimulatedPrice = async (trading_mode) => {
      const currentPrice = await dd_selected_stocks.findOne({
        where: {
          ss_reg_id: userId,
          ss_ticker_id: tickerId,
        },
        raw: true,
      });

      // console.log("currentPrice................", currentPrice);

      return trading_mode == "SIMULATION"
        ? currentPrice.ss_simulated_price
        : currentPrice.ss_ltp_provided_by_broker;
    };

    let simulatedOrMarketPrice = null;

    if (laders) {
      tickerName = laders[0].lad_ticker;
      tickerId = laders[0].lad_ticker_id;
      simulatedOrMarketPrice = getMarketOrSimulatedPrice(
        laders[0].lad_trading_mode
      );
      openPrice = productType === "LIMIT" ? limitPrice : simulatedOrMarketPrice;
      ladDefaultBuySellQuantity = laders[0].lad_default_buy_sell_quantity;

      // maintaing total-unsold stock price according to exchange
      laders.map((lader) => {
        if (ladderInfoAccordingToExchange[lader.lad_exchange]) {
          ladderInfoAccordingToExchange[lader.lad_exchange].unsoldStockPrice +=
            lader.lad_current_quantity;
        } else {
          exchanges = [...exchanges, lader.lad_exchange];
          ladderInfoAccordingToExchange[lader.lad_exchange] = {
            unsoldStockPrice: lader.lad_current_quantity,
          };
        }
      });
    }

    const createOrderForUnsoldStocks = async (
      exchange,
      unexecutedUnits = null
    ) => {
      // create order to sell unsold stocks in the ladder
      const units = unexecutedUnits
        ? unexecutedUnits
        : ladderInfoAccordingToExchange[exchange].unsoldStockPrice;
      const orderData = {
        order_type: "SELL",
        order_status: "OPEN",
        order_user_id: userId,
        order_position_id: postnId,
        order_automated: true,
        order_open_price: openPrice,
        order_trading_mode: laders[0].lad_trading_mode,
        order_units: -units,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: exchange,
        order_ticker_id: tickerId,
        order_stock_name: tickerName,
        order_follow_up: "NO_FOLLOW_UP",
      };

      // Closed all the order
      const orderClosed = await dd_orders.update(
        { order_status: "CLOSED" },
        {
          where: {
            order_position_id: postnId,
          },
        }
      );

      // Create sell order
      const createdOrder = await dd_orders.create(orderData);
      // console.log("error was not above");

      if (createdOrder) {
        const orderData = {
          units: createdOrder.order_units,
          price: createdOrder.order_open_price,
          productType: productType,
          orderType: createdOrder.order_type,
          tickerId: createdOrder.order_ticker_id,
          userId: createdOrder.order_user_id,
        };

        // execute sell order
        const { executedUnits, executedPrice, orderType, status } =
          await simulatedBroker(orderData);

        // if price != simulated price then just create sell order & return response
        if (executedUnits == 0) {
          return successResponse(
            res,
            200,
            "Success",
            "Sell order successfully created"
          );
        }

        if (dataForAccountCalculation.stockSellingPrice) {
          dataForAccountCalculation.stockSellingPrice +=
            dataForAccountCalculation.stockSellingPrice;
        } else {
          dataForAccountCalculation.stockSellingPrice = executedPrice;
        }

        if (dataForAccountCalculation.executedUnits) {
          dataForAccountCalculation.executedUnits +=
            dataForAccountCalculation.executedUnits;
        } else {
          dataForAccountCalculation.executedUnits = executedUnits;
        }

        // dataForAccountCalculation.stockSellingPrice +=
        //   dataForAccountCalculation?.stockSellingPrice
        //     ? dataForAccountCalculation.stockSellingPrice
        //     : executedPrice;

        // dataForAccountCalculation.executedUnits +=
        //   dataForAccountCalculation?.executedUnits
        //     ? dataForAccountCalculation.executedUnits
        //     : executedUnits;

        // executedUnits < -units
        if (executedUnits < -units) {
          unexecutedUnits = units - executedUnits;
          await createOrderForUnsoldStocks(exchange, unexecutedUnits);
        } // executedUnits == units
        else if (executedUnits == -units) {
          isExecuted = true;
        }
      }
    };

    let isExecuted = false;
    await Promise.all(
      exchanges.map(async (exchange) => {
        await createOrderForUnsoldStocks(exchange);
      })
    );
    if (isExecuted) {
      // Access buying price of stock from trades on the basis of position
      const trades = await dd_trades.findAll({
        where: { trade_position_id: postnId },
        order: [["createdAt", "ASC"]],
        raw: true,
      });

      const buyingPrice = trades.reduce((total, trade) => {
        return total + convertToCurrency(trade.trade_execution_price);
      }, 0);

      //closed All the orders by position id
      const orderClosed = await dd_orders.update(
        { order_status: "CLOSED" },
        {
          where: {
            order_position_id: postnId,
          },
        }
      );

      if (orderClosed) {
        // Access account by userId
        const accountDetails = await dd_user_account_details.findOne({
          attributes: { exclude: ["createdAt", "updatedAt"] },
          where: { account_user_id: userId },
          raw: true,
        });
        if (accountDetails) {
          accountDetails.position_value_required_parameters =
            await getPositionValueRequiredParameterList(userId);
          accountDetails.unrealized_profit_required_parameters =
            await getUnrealizedProfitRequiredParameterList(userId);

          const totalStockHold =
            accountDetails.position_value_required_parameters.reduce(
              (total, postn) => {
                return total + convertToCurrency(postn.postn_total_quantity);
              },
              0
            );

          const { executedUnits, stockSellingPrice } =
            dataForAccountCalculation;

          // console.log("stockSellingPrice---", stockSellingPrice);

          // // Calculation for Account
          const currStockHold = stockSellingPrice + totalStockHold;
          const postnValue = stockSellingPrice * currStockHold; // update it to account

          accountDetails.position_value_required_parameters.map(
            (position_value) => {
              if (position_value.postn_id == postnId) {
                position_value.postn_total_quantity = postnValue;
              }
            }
          );

          const cashGain = -(stockSellingPrice * executedUnits);
          const unsoldStocksCashGain =
            Number(accountDetails.account_unsold_stocks_cash_gain) *
            cashGain *
            1; // update it to account => account_unsold_stocks_cash_gain
          const avgPrice = stockSellingPrice / 2;
          const stockToBeBought = stockSellingPrice * ladDefaultBuySellQuantity;
          const cashNeeded = avgPrice * stockToBeBought;
          const cashLeft = Number(accountDetails.account_cash_left) + cashGain;
          const extraCash = cashLeft - cashNeeded;
          const unallocatedCash = cashNeeded + cashGain; // update it to account => account_unallocated_cash
          const NAV = cashNeeded + postnValue + extraCash + unallocatedCash; // update it to account
          const cashForNewLadder =
            Number(accountDetails.account_cash_for_new_ladders) +
            unallocatedCash; // update it to account => account_cash_for_new_ladders
          const fundsInPlay = cashForNewLadder; // update it to account => account_funds_in_play
          const realizedProfit =
            -executedUnits * (stockSellingPrice - buyingPrice); // update it to account => account_realized_profit

          // Closed ( settled ) the trades on the basis of position
          const tradeClosed = await dd_trades.update(
            { trade_status: "SETTELED" },
            {
              where: {
                trade_position_id: postnId,
              },
            }
          );

          // Closed the ladder on the basis of position
          await dd_ladders_implementation.update(
            { lad_status: "INACTIVE", lad_deleted: 1 },
            {
              where: { lad_position_id: postnId },
            }
          );

          const updatedAcc = await dd_user_account_details.update(
            {
              account_unsold_stocks_cash_gain: unsoldStocksCashGain,
              account_unallocated_cash: unallocatedCash,
              account_cash_for_new_ladders: cashForNewLadder,
              account_funds_in_play: fundsInPlay,
              account_realized_profit: realizedProfit,
              position_value_required_parameters:
                accountDetails.position_value_required_parameters,
            },
            { where: { account_user_id: userId }, raw: true }
          );

          // console.log(updatedAcc);

          // close position
          await dd_positions.update(
            { postn_position_status: "CLOSED" },
            { where: { postn_id: postnId } }
          );
          return successResponse(
            res,
            200,
            "Success",
            "Position successfully closed"
          );
        }
      }
    }
  } catch (error) {
    console.log(error);
    return errorResponse(res, 500);
  }
};

const checkSellOrderForPositionReachedToSimulatedPrice = async (
  orderList,
  userId,
  res
) => {
  // access all the sell order created during close position
  const orders = await dd_orders.findAll({
    where: {
      order_status: "OPEN",
      order_user_id: userId,
      order_ladder_id: { [Op.eq]: null },
    },
    raw: true,
  });

  let isSellOrderExecuted = false;

  for (let order of orders) {
    // execute condition if sell order is of closed postion

    // console.log("order-----", order);
    try {
      if (order.order_follow_up == "NO_FOLLOW_UP") {
        const { order_position_id: postnId, order_open_price: limitPrice } =
          order;
        const productType = "LIMIT";

        // console.log("In --- NO_FOLLOW_U---------------P");

        let dataForAccountCalculation = {};
        let tickerName = null;
        let tickerId = null;
        // access order using positionId && close all the order based of postnId
        // const orders = await dd_orders.findAll({ where: { order_position_id: postnId }, raw: true })

        // Access laders using postn_Id of unsold stocks
        const laders = await dd_ladders_implementation.findAll({
          where: {
            lad_position_id: postnId,
            lad_deleted: 0,
            lad_current_quantity: { [Op.gt]: 0 },
          },
          order: [["createdAt", "ASC"]],
          raw: true,
        });

        // calculate total unsold stocks
        let ladderInfoAccordingToExchange = {};
        let openPrice = null;
        let exchanges = [];
        let stockName = null;
        let ladDefaultBuySellQuantity = null;

        const getMarketOrSimulatedPrice = async (trading_mode) => {
          const currentPrice = await dd_selected_stocks.findOne({
            where: {
              ss_reg_id: userId,
              ss_ticker_id: tickerId,
            },
            raw: true,
          });

          return trading_mode == "SIMULATION"
            ? currentPrice.ss_simulated_price
            : currentPrice.ss_ltp_provided_by_broker;
        };

        let simulatedOrMarketPrice = null;

        if (laders) {
          tickerName = laders[0].lad_ticker;
          tickerId = laders[0].lad_ticker_id;
          simulatedOrMarketPrice = await getMarketOrSimulatedPrice(
            laders[0].lad_trading_mode
          );
          openPrice =
            productType === "LIMIT" ? limitPrice : simulatedOrMarketPrice;
          ladDefaultBuySellQuantity = laders[0].lad_default_buy_sell_quantity;

          // maintaing total-unsold stock price according to exchange
          laders.map((lader) => {
            if (ladderInfoAccordingToExchange[lader.lad_exchange]) {
              ladderInfoAccordingToExchange[
                lader.lad_exchange
              ].unsoldStockPrice += lader.lad_current_quantity;
            } else {
              exchanges = [...exchanges, lader.lad_exchange];
              ladderInfoAccordingToExchange[lader.lad_exchange] = {
                unsoldStockPrice: lader.lad_current_quantity,
              };
            }
          });
        }

        if (simulatedOrMarketPrice >= openPrice) {
          // console.log(
          //   "simulatedOrMarketPrice openPrice--------- ",
          //   simulatedOrMarketPrice,
          //   openPrice
          // );

          const createOrderForUnsoldStocks = async (
            exchange,
            unexecutedUnits = null
          ) => {
            // create order to sell unsold stocks in the ladder
            const units = unexecutedUnits
              ? unexecutedUnits
              : ladderInfoAccordingToExchange[exchange].unsoldStockPrice;
            const orderData = {
              order_type: "SELL",
              order_status: "OPEN",
              order_user_id: userId,
              order_position_id: postnId,
              order_automated: true,
              order_open_price: openPrice,
              order_trading_mode: laders[0].lad_trading_mode,
              order_units: -units,
              order_closed_units: 0,
              order_cash_gain: 0,
              order_realized_profit: 0,
              order_exchange: exchange,
              order_ticker_id: tickerId,
              order_stock_name: tickerName,
            };

            // Closed all the order
            const orderClosed = await dd_orders.update(
              { order_status: "CLOSED" },
              {
                where: {
                  order_position_id: postnId,
                },
              }
            );

            // const createdOrder = await dd_orders.create(orderData);
            const executeOrderData = {
              units: order.order_units,
              price: order.order_open_price,
              productType: productType,
              orderType: order.order_type,
              tickerId: order.order_ticker_id,
              userId: order.order_user_id,
            };

            // execute sell order
            const { executedUnits, executedPrice, orderType, status } =
              await simulatedBroker(executeOrderData);

            // console.log("executedUnits units----------", executedUnits, units);

            // if price != simulated price then just create sell order & return response
            if (executedUnits == 0) {
              return successResponse(
                res,
                200,
                "Success",
                "Sell order successfully created"
              );
            }

            if (dataForAccountCalculation.stockSellingPrice) {
              dataForAccountCalculation.stockSellingPrice +=
                dataForAccountCalculation.stockSellingPrice;
            } else {
              dataForAccountCalculation.stockSellingPrice = executedPrice;
            }

            if (dataForAccountCalculation.executedUnits) {
              dataForAccountCalculation.executedUnits +=
                dataForAccountCalculation.executedUnits;
            } else {
              dataForAccountCalculation.executedUnits = executedUnits;
            }

            // executedUnits < -units
            if (executedUnits < -units) {
              unexecutedUnits = units - executedUnits;
              await createOrderForUnsoldStocks(exchange, unexecutedUnits);
            } // executedUnits == units
            else if (executedUnits == -units) {
              isExecuted = true;
            }
          };

          let isExecuted = false;
          await Promise.all(
            exchanges.map(async (exchange) => {
              await createOrderForUnsoldStocks(exchange);
            })
          );
          if (isExecuted) {
            // Access buying price of stock from trades on the basis of position
            const trades = await dd_trades.findAll({
              where: { trade_position_id: postnId },
              order: [["createdAt", "ASC"]],
              raw: true,
            });

            const buyingPrice = trades.reduce((total, trade) => {
              return total + convertToCurrency(trade.trade_execution_price);
            }, 0);

            //closed All the orders by position id
            const orderClosed = await dd_orders.update(
              { order_status: "CLOSED" },
              {
                where: {
                  order_position_id: postnId,
                },
              }
            );

            if (orderClosed) {
              // Access account by userId
              const accountDetails = await dd_user_account_details.findOne({
                attributes: { exclude: ["createdAt", "updatedAt"] },
                where: { account_user_id: userId },
                raw: true,
              });
              if (accountDetails) {
                accountDetails.position_value_required_parameters =
                  await getPositionValueRequiredParameterList(userId);
                accountDetails.unrealized_profit_required_parameters =
                  await getUnrealizedProfitRequiredParameterList(userId);

                const totalStockHold =
                  accountDetails.position_value_required_parameters.reduce(
                    (total, postn) => {
                      return (
                        total + convertToCurrency(postn.postn_total_quantity)
                      );
                    },
                    0
                  );

                const { executedUnits, stockSellingPrice } =
                  dataForAccountCalculation;

                // // Calculation for Account
                const currStockHold = stockSellingPrice + totalStockHold;
                const postnValue = stockSellingPrice * currStockHold; // update it to account

                accountDetails.position_value_required_parameters.map(
                  (position_value) => {
                    if (position_value.postn_id == postnId) {
                      position_value.postn_total_quantity = postnValue;
                    }
                  }
                );

                const cashGain = -(stockSellingPrice * executedUnits);
                const unsoldStocksCashGain =
                  Number(accountDetails.account_unsold_stocks_cash_gain) *
                  cashGain *
                  1; // update it to account => account_unsold_stocks_cash_gain
                const avgPrice = stockSellingPrice / 2;
                const stockToBeBought =
                  stockSellingPrice * ladDefaultBuySellQuantity;
                const cashNeeded = avgPrice * stockToBeBought;
                const cashLeft =
                  Number(accountDetails.account_cash_left) + cashGain;
                const extraCash = cashLeft - cashNeeded;
                const unallocatedCash = cashNeeded + cashGain; // update it to account => account_unallocated_cash
                const NAV =
                  cashNeeded + postnValue + extraCash + unallocatedCash; // update it to account
                const cashForNewLadder =
                  Number(accountDetails.account_cash_for_new_ladders) +
                  unallocatedCash; // update it to account => account_cash_for_new_ladders
                const fundsInPlay = cashForNewLadder; // update it to account => account_funds_in_play
                const realizedProfit =
                  -executedUnits * (stockSellingPrice - buyingPrice); // update it to account => account_realized_profit

                // Closed ( settled ) the trades on the basis of position
                const tradeClosed = await dd_trades.update(
                  { trade_status: "SETTELED" },
                  {
                    where: {
                      trade_position_id: postnId,
                    },
                  }
                );

                // Closed the ladder on the basis of position
                await dd_ladders_implementation.update(
                  { lad_status: "INACTIVE", lad_deleted: 1 },
                  {
                    where: { lad_position_id: postnId },
                  }
                );

                const updatedAcc = await dd_user_account_details.update(
                  {
                    account_unsold_stocks_cash_gain: unsoldStocksCashGain,
                    account_unallocated_cash: unallocatedCash,
                    account_cash_for_new_ladders: cashForNewLadder,
                    account_funds_in_play: fundsInPlay,
                    account_realized_profit: realizedProfit,
                    position_value_required_parameters:
                      accountDetails.position_value_required_parameters,
                  },
                  { where: { account_user_id: userId }, raw: true }
                );

                console.log("updatedAcc============>", updatedAcc);

                // close position
                await dd_positions.update(
                  { postn_position_status: "CLOSED" },
                  { where: { postn_id: postnId } }
                );

                isSellOrderExecuted = true;
              }
            }
          }
        }
      } else {
        continue;
      }
    } catch (error) {
      console.log(error);
      return errorResponse(res, 500);
    }
  }

  return isSellOrderExecuted;
};

module.exports = {
  fetchAllOpenPositions,
  closePosition,
  checkSellOrderForPositionReachedToSimulatedPrice,
};
