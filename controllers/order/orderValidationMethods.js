const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { dd_trades } = require("../../models/trade/tradeModels");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const { errorResponse, InternalServerError, BadRequestError } = require("../errorhandler/responseHandler");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion");

const handleLimitOrdersValidations = async (
  orderId,
  userId,
  limitOrderBuyPrice,
  limitOrderBuyQty,
  limitOrderSellPrice,
  limitOrderSellQty,
  res
) => {
  try {
    console.log(
      "here is the handleLimitOrdersValidations",
      orderId,
      userId,
      limitOrderBuyPrice,
      limitOrderBuyQty,
      limitOrderSellPrice,
      limitOrderSellQty
    );
    let limitOrderObject = { ableToCreateBuy: false, ableToCreateSell: false };
    const orderDetails = await dd_orders.findByPk(orderId, { raw: true });
    const accountDetails = await dd_user_account_details.findOne({
      attributes: ["account_cash_left"],
      where: { account_user_id: userId, isAccountDetailsDeleted: false, account_trading_mode: orderDetails.order_trading_mode },
      raw: true,
    });

    // Fetch ladder details based on the ladder ID from the order
    const ladderDetails = await dd_ladders_implementation.findByPk(
      orderDetails.order_ladder_id,
      {
        attributes: ["lad_current_quantity", "lad_recent_trade_id"],
        raw: true,
      }
    );
    //for buy limit buy trade check validation is account cash left available
    if (
      convertToCurrency(accountDetails.account_cash_left) >=
      convertToCurrency(
        convertToCurrency(limitOrderBuyPrice) * convertToUnits(limitOrderBuyQty)
      )
    ) {
      limitOrderObject.ableToCreateBuy = true;
    } else {
      throw new BadRequestError(
        "Insuffient account cash left to create new buy limit order."
      )
    }
    let tradesToSettle = []; // To store tradeId and qty for settlement
    // Check if the ladder has enough quantity for the sell order
    if (ladderDetails.lad_current_quantity >= limitOrderSellQty) {
      // Initialize variables for trade settlement
      let remainingQtyToSettle = limitOrderSellQty; //15,5

      // Start with the most recent trade (lad_recent_trade_id)
      let currentTradeId = ladderDetails.lad_recent_trade_id; //2,1

      while (remainingQtyToSettle > 0 && currentTradeId) {
        // Fetch trade details
        const tradeDetails = await dd_trades.findByPk(currentTradeId, {
          raw: true,
          order: [["createdAt", "DESC"]],
        });

        // Check if the current trade can settle the remaining quantity
        let availableQtyInTrade = tradeDetails.trade_unsettled_trade_units; //10,10

        if (availableQtyInTrade > 0) {
          // Calculate how much of the remainingQtyToSettle can be settled with this trade
          let qtyToSettle = Math.min(availableQtyInTrade, remainingQtyToSettle); //10,5

          // Add this trade to the list of trades to settle
          tradesToSettle.push({
            tradeId: currentTradeId,
            qtySettled: qtyToSettle,
          });

          // Update remaining quantity to settle
          remainingQtyToSettle -= qtyToSettle; //5
        }

        // Move to the previous trade (if any) to continue settling
        currentTradeId = tradeDetails.trade_previous_trade_id;
      }

      // If all quantity is settled, mark sell as valid
      if (remainingQtyToSettle === 0) {
        limitOrderObject.ableToCreateSell = true;

        // // Insert records into dd_orders_trade to mark settlements
        // for (let settlement of tradesToSettle) {
        //     await dd_orders_trade.create({
        //         order_id: orderId,
        //         trade_id: settlement.tradeId,
        //         settled_qty: settlement.qtySettled
        //     });
        // }
      }
    } else {
      throw new BadRequestError("Not have enough units to create new sell order")
      // return errorResponse(
      //   res,
      //   new BadRequestError(
      //     "Not have enough units to create new sell order",
      //     400,
      //     ""
      //   ),
      //   req.url,
      // );
    }

    console.log("tradesToSettle", tradesToSettle);

    // Return the result of validation (you can expand this as needed)
    return {
      limitOrderObject: limitOrderObject,
      tradesToSettle: tradesToSettle,
    };
  } catch (error) {
    console.log("inside handleLimitOrdersValidations", error);
    throw error
    // return errorResponse(
    //   res,
    //   new InternalServerError(
    //     error.message,
    //     500,
    //     "An unexpected error occurred while creating/updating position."
    //   ),
    //   req.url
    // );
  }
};

module.exports = { handleLimitOrdersValidations };
