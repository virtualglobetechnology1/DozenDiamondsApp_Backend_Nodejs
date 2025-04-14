import { dd_recent_run } from "../../models/recentRun/recentRunModel";
import { dd_selected_stocks } from "../../util/associations";
import { createOrder } from "./orderMethods";

const createAndExecuteOrderForAddOrWithdrawCash = async (
  ladderId,
  userId,
  stock_to_be_bought,
  price,
  isForAddCash
) => {
  try {
    // fetch ladder details
    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: ladderId,
        lad_user_id: userId,
      },
    });

    // create order
    const recentRun = await dd_recent_run.findOne({where:{user_id:userId , trading_mode:ladderDetails.lad_trading_mode}})
    // isForAddCash == true => create buy order
    if (isForAddCash) {
      // create buy order
      const buyOrderObject = {
        order_type: "BUY",
        order_status: "OPEN",
        order_user_id: userId,
        order_position_id: ladderDetails.lad_position_id,
        order_automated: true,
        order_open_price: price,
        order_trading_mode: ladderDetails.lad_trading_mode,
        order_units: stock_to_be_bought,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: ladderDetails.lad_exchange,
        order_ticker_id: ladderDetails.lad_ticker_id,
        order_stock_name: ladderDetails.lad_ticker,
        order_ladder_id: ladderDetails.lad_id
      };
      console.log("order placing ", buyOrderObject);
      //create order
      const buyOrderDetails = await createOrder(
        buyOrderObject,
        ladderDetails.lad_trading_mode,
        res
      );

      // execute buy order
      const brokerOrderDetails = await simulatedBroker(buyOrderObject);

      console.log("Buy order executed successfully..");

      // if (
      //   brokerOrderDetails.status == "Executed" &&
      //   brokerOrderDetails.orderType == "BUY"
      // ) {

      // }
    }
    // create sell order
    else {
      // execute buy order
      // create buy order
      const sellOrderObject = {
        order_type: "SELL",
        order_status: "OPEN",
        order_user_id: userId,
        order_position_id: ladderDetails.lad_position_id,
        order_automated: true,
        order_open_price: price,
        order_trading_mode: ladderDetails.lad_trading_mode,
        order_units: -stock_to_be_bought,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: ladderDetails.lad_exchange,
        order_ticker_id: ladderDetails.lad_ticker_id,
        order_stock_name: ladderDetails.lad_ticker,
        order_ladder_id: ladderDetails.lad_id,
      };

      //create order
      const sellOrderDetails = await createOrder(
        sellOrderObject,
        ladderDetails.lad_trading_mode,
        res
      );

      // execute sell order
      const brokerOrderDetails = await simulatedBroker(sellOrderObject);
      console.log("Sell order executed successfully..");
    }
  } catch (error) {
    res.status(400).send({
      error: `Error: ${error.message}`,
    });
  }
};

const addOrWithdrawCash = async (
  ladderId,
  userId,
  orderPrice,
  stockToBeBought,
  isForAddCash
) => {
  try {
    // fetch ladder details
    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: ladderId,
        lad_user_id: userId,
      },
    });

    if (ladderDetails) {
      const tagetPrice = ladderDetails.lad_target_price;
      const cashAllocated = ladderDetails.lad_cash_allocated;
      const tickerId = ladderDetails.lad_ticker_id;
      let stock_to_be_bought = stockToBeBought;

      const currentPrice = await dd_selected_stocks.findOne({
        where: {
          ss_reg_id: userId,
          ss_ticker_id: tickerId,
        },
        raw: true,
      });

      // if orderPrice is not equal to currentPrice
      // then again calculate stock to be bought and then create and execute order => currentPrice
      if (orderPrice != currentPrice) {
        stock_to_be_bought = examplefunction(
          tagetPrice,
          cashAllocated,
          currentPrice
        );
        createAndExecuteOrderForAddOrWithdrawCash(
          ladderId,
          userId,
          stock_to_be_bought,
          currentPrice,
          isForAddCash
        );
      }
      // if orderPrice is equal to currentPrice then create and execute order => orderPrice
      else {
        createAndExecuteOrderForAddOrWithdrawCash(
          ladderId,
          userId,
          stock_to_be_bought,
          orderPrice,
          isForAddCash
        );
      }
    } else {
      throw new Error("Ladder not found");
    }
  } catch (error) {
    return res.status(400).send({
      message: {
        error: error.message,
      },
    });
  }
};
// const result = await checkWithPrice(
//   convertToCurrency(tickerActualPrice[0].ss_simulated_price),
//   ladderQuantity,
//   ladderOpenOrderDetails.sellPrice,
//   ladderOpenOrderDetails.buyPrice,
//   Math.abs(ladderOpenOrderDetails.sellQty),
//   ladderOpenOrderDetails.buyQty,
//   ladderStepSize,
//   ladderDefaultBuySellQty
// );

// if (result[4] == true) {
//   const limitOrderBuyPrice = result[2];
//   let limitOrderBuyQty = result[3];
//   const limitOrderSellPrice = result[0];
//   let limitOrderSellQty = result[1];

//   if (
//     ladderQuantity <= ladderDefaultBuySellQty &&
//     ladderQuantity != 0
//   ) {
//     limitOrderSellQty = ladderQuantity;
//     limitOrderBuyQty = ladderDefaultBuySellQty;
//   }

//   const orderValidationDetails = await handleLimitOrdersValidations(
//     orderObject.order_id,
//     orderObject.order_user_id,
//     limitOrderBuyPrice,
//     limitOrderBuyQty,
//     limitOrderSellPrice,
//     limitOrderSellQty,
//     res
//   );

//   const orderListCreated = await handleLimitOrders(
//     orderObject.order_id,
//     orderObject.order_user_id,
//     previousTradeId,
//     limitOrderBuyPrice,
//     limitOrderBuyQty,
//     limitOrderSellPrice,
//     limitOrderSellQty,
//     orderValidationDetails.tradesToSettle,
//     res
//   );
// }

const updateAllLadInitialOrderExecutedTime = async () => {
  try {
    const ladderList = await dd_ladders_implementation.findAll({ raw: true });
    let cnt = 0;
    for (const ladderDetails of ladderList) {
      cnt++;
      console.log(cnt);
      try {
        const nextExecutedOrderOfInitialOrder = await dd_orders.findOne({
          attributes: ["createdAt"],
          where: { order_ladder_id: ladderDetails.lad_id, [Op.or]: [{ order_status: "CLOSED" }, { order_status: "OPEN" }, { order_status: "CANCELED" }] },
          raw: true,
          order: [["createdAt", "ASC"]],
          offset: 1
        });

        if (nextExecutedOrderOfInitialOrder) {
          await dd_ladders_implementation.update({ lad_initial_order_executed_time: nextExecutedOrderOfInitialOrder.createdAt }, { where: { lad_id: ladderDetails.lad_id } })
        }

      } catch (error) {
        console.log("Ladder Id ", ladderDetails.lad_id, " error.message", error.message);
      }
    }
    // console.log("lad_initial_order_executed_time updated");

  } catch (error) {
    console.log(error.message);
  }
};
