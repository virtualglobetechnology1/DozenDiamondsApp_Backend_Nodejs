const { Op } = require("sequelize");
const BrokerageCalculator = require("../../broker/brokerageCalculation");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const { sequelizeInstance } = require("../../util/database");
const {
  errorResponse,
  InternalServerError,
} = require("../errorhandler/responseHandler");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion");

const updateAccountPerformanceParameters = async (
  orderDetails,
  realizedProfit,
  extraCashGenerated
) => {
  try {
    console.log("here is the orderDetails of the ladder: ", orderDetails);
    const brokerageCalculator = new BrokerageCalculator("Angel one");
    await brokerageCalculator.loadBrokerDetails();
    const units = Math.abs(convertToUnits(orderDetails.order_units));
    const price = convertToCurrency(orderDetails.order_execution_price);

    const brokerage = brokerageCalculator.calculationBrokerage(units, price);
    const tax_details = brokerageCalculator.taxCalculation(
      units,
      price,
      brokerage,
      true
    );
    const accountDetails = await dd_user_account_details.findOne({
      where: {
        account_user_id: orderDetails.order_user_id,
        account_trading_mode: orderDetails.order_trading_mode,
        isAccountDetailsDeleted: false,
      },
      raw: true,
    });
    if (accountDetails != null) {
      const updateData = {};

      if (realizedProfit !== null && realizedProfit !== undefined) {
        updateData.account_realized_profit =
          convertToCurrency(accountDetails.account_realized_profit) +
          realizedProfit;
      }
      if (extraCashGenerated !== null && extraCashGenerated !== undefined) {
        updateData.account_extra_cash_generated =
          convertToCurrency(accountDetails.account_extra_cash_generated) +
          extraCashGenerated;

        updateData.account_extra_cash_left =
          convertToCurrency(accountDetails.account_extra_cash_left) +
          extraCashGenerated;

        updateData.account_cash_for_new_ladders =
          convertToCurrency(accountDetails.account_cash_for_new_ladders) +
          extraCashGenerated;
        // updateData.account_brokerage =
        //   convertToCurrency(accountDetails.account_cash_for_new_ladders) +
        //   brokerage;
        // updateData.account_other_charges =
        //   convertToCurrency(accountDetails.account_other_charges) +
        //   otherCharges;
        // updateData.withdrawable_cash =
        //   convertToCurrency(accountDetails.withdrawable_cash) -
        //   (brokerage + otherCharges);
      }

      const isAccountPerformanceParametersUpdated =
        await dd_user_account_details.update(updateData, {
          where: {
            account_user_id: orderDetails.order_user_id,
            account_trading_mode: orderDetails.order_trading_mode,
            isAccountDetailsDeleted: false,
          },
          raw: true,
        });
      console.log(
        "isAccountPerformanceParametersUpdated",
        isAccountPerformanceParametersUpdated,
        updateData
      );
    } else {
      // Account details not found
      console.log("Account details not found");
    }
  } catch (error) {
    console.log(error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while updating Account Performance Parameters."
      ),
      req.url
    );
  }
};

const updateAccountCalculatedValuesParameters = async (orderDetails, unsoldStockCashGain, differenceInPrevAndCurrentcashNeededOfALadder, accountUpdateObj) => {
  try {
    const accountDetails = await dd_user_account_details.findOne({ where: { account_user_id: orderDetails.order_user_id, account_trading_mode: orderDetails.order_trading_mode, isAccountDetailsDeleted: false }, raw: true });
    if (accountDetails != null) {
      const updateData = {};

      if (unsoldStockCashGain !== null && unsoldStockCashGain !== undefined) {
        updateData.account_unsold_stocks_cash_gain = convertToCurrency(accountDetails.account_unsold_stocks_cash_gain) + unsoldStockCashGain;
      }
      if (differenceInPrevAndCurrentcashNeededOfALadder !== null && differenceInPrevAndCurrentcashNeededOfALadder !== undefined) {
        updateData.account_cash_needed_for_active_ladders = convertToCurrency(accountDetails.account_cash_needed_for_active_ladders) + differenceInPrevAndCurrentcashNeededOfALadder;
      }

      if (accountUpdateObj && accountUpdateObj?.oldLadderCashLeft && accountUpdateObj?.cashGain && accountUpdateObj?.ladderAllocatedCash && accountUpdateObj?.ladderOldCashGain) {
        const ladderCumulativeCashGain = convertToCurrency(accountUpdateObj?.ladderOldCashGain || 0) + convertToCurrency(accountUpdateObj?.cashGain);
        const newLadderCashLeft = convertToCurrency(accountUpdateObj.ladderAllocatedCash) + convertToCurrency(ladderCumulativeCashGain);
        const diffBetweenNewAndOldLadderCashLeft = newLadderCashLeft - convertToCurrency(accountUpdateObj?.oldLadderCashLeft || 0);
        updateData.account_cash_left_in_ladders = convertToCurrency(accountDetails.account_cash_left_in_ladders || 0) + diffBetweenNewAndOldLadderCashLeft;
      }

      const isAccountCalculatedParametersUpdated = await dd_user_account_details.update(updateData, { where: { account_user_id: orderDetails.order_user_id, account_trading_mode: orderDetails.order_trading_mode, isAccountDetailsDeleted: false }, raw: true })
      console.log("isAccountCalculatedParametersUpdated", isAccountCalculatedParametersUpdated, updateData, convertToCurrency(accountDetails.account_unsold_stocks_cash_gain), unsoldStockCashGain, accountDetails)
    } else {
      // Account details not found
      console.log("Account details not found");
    }
  } catch (error) {
    console.log(error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while updating Account Calcuated Values Parameter."
      ),
      req.url
    );
  }
}

const updateAccountUnallocatedAndLadderCashAllocated = async (orderObject, cashGain, cashNeeded, ladder) => {
  try {
    const accountDetails = await dd_user_account_details.findOne({ where: { account_user_id: orderObject.order_user_id, account_trading_mode: orderObject.order_trading_mode, isAccountDetailsDeleted: false }, raw: true });
    let updateCashGain = cashGain;
    if (accountDetails != null) {
      const partialBuyOrder = await dd_orders.findOne({
        where: {
          previous_ladder_order_id: null,
          order_ladder_id: orderObject.order_ladder_id,
          order_id: { [Op.ne]: orderObject.order_id },
          order_type: "BUY",
          order_status: "CANCELED",
          isDeletedOrders: false,
        },
        raw: true
      });

      if (partialBuyOrder) {
        if (convertToUnits(partialBuyOrder.order_closed_units) > 0) {
          updateCashGain += convertToCurrency(partialBuyOrder.order_cash_gain);
        }
      }
      const updateData = {};
      const newLadderCashUnAllocated = convertToCurrency((convertToCurrency(ladder.lad_cash_assigned) + convertToCurrency(updateCashGain) - convertToCurrency(cashNeeded)).toFixed(4));
      const newLadderCashAllocated = convertToCurrency((convertToCurrency(ladder.lad_cash_assigned) - newLadderCashUnAllocated).toFixed(4));
      const oldLadderCashAllocated = convertToCurrency(ladder.lad_cash_allocated);
      const diffOldAndNewCashAllocated = oldLadderCashAllocated - newLadderCashAllocated;

      await dd_ladders_implementation.update({ lad_cash_allocated: newLadderCashAllocated }, { where: { lad_id: ladder.lad_id } })
      ladder.lad_cash_allocated = newLadderCashAllocated;
      updateData.account_unallocated_cash = convertToCurrency((convertToCurrency(accountDetails.account_unallocated_cash) + diffOldAndNewCashAllocated).toFixed(4));
      updateData.account_cash_for_new_ladders = convertToCurrency((convertToCurrency(accountDetails.account_cash_for_new_ladders) + diffOldAndNewCashAllocated).toFixed(4));
      await dd_user_account_details.update(updateData, { where: { account_id: accountDetails.account_id } })
    } else {
      // Account details not found
      console.log("Account details not found");
    }
  } catch (error) {
    console.log(error);
    throw error
  }
}

const updateAccountStatusParameters = async (userId, tradingMode) => {
  try {
    const accountDetails = await dd_user_account_details.findOne({
      where: {
        account_user_id: orderDetails.order_user_id,
        account_trading_mode: orderDetails.order_trading_mode,
        isAccountDetailsDeleted: false,
      },
      raw: true,
    });
    if (accountDetails != null) {
      const updateData = {};

      if (unsoldStockCashGain !== null && unsoldStockCashGain !== undefined) {
        updateData.account_unsold_stock_cash_gain =
          convertToCurrency(accountDetails.account_unsold_stock_cash_gain) +
          unsoldStockCashGain;
      }

      const isAccountStatusParametersUpdated =
        await dd_user_account_details.update(updateData, {
          where: {
            account_user_id: orderDetails.order_user_id,
            account_trading_mode: orderDetails.order_trading_mode,
            isAccountDetailsDeleted: false,
          },
          raw: true,
        });
      console.log(
        "isAccountStatusParametersUpdated",
        isAccountStatusParametersUpdated,
        updateData
      );
    } else {
      // Account details not found
      console.log("Account details not found");
    }
  } catch (error) {
    return { err: error, status: false };
  }
};

const addLadderCashNeededInAccountUnallocatedCash = async (
  ladderCashNeeded,
  userId,
  tradingMode,
  res
) => {
  try {
    console.log("ladderCashNeeded", ladderCashNeeded);
    const userAccountDetails = await dd_user_account_details.findOne({
      attributes: ["account_unallocated_cash"],
      where: {
        account_user_id: userId,
        isAccountDetailsDeleted: false,
        account_trading_mode: tradingMode,
      },
      raw: true,
    });
    const newLadderCashNeeded =
      convertToCurrency(userAccountDetails.account_unallocated_cash) +
      convertToCurrency(ladderCashNeeded);
    console.log("newLadderCashNeeded", newLadderCashNeeded);
    //update
    const isAccountUnallocatedCashUpdated =
      await dd_user_account_details.update(
        { account_unallocated_cash: newLadderCashNeeded },
        {
          where: {
            account_user_id: userId,
            isAccountDetailsDeleted: false,
            account_trading_mode: tradingMode,
          },
        }
      );
    console.log(
      "isAccountUnallocatedCashUpdated",
      isAccountUnallocatedCashUpdated
    );
  } catch (error) {
    console.log("error", error);
    // return errorResponse(res, 500, error)
    throw error;
  }
};

const accountWithDrawCashUpdate = async ({
  tradingMode,
  userId,
  extraCash,
  exeUnits,
  exePrice,
}) => {
  const t = await sequelizeInstance.transaction();
  try {
    console.log(
      "here is the data of the accountWithDraw",
      tradingMode,
      userId,
      extraCash,
      exeUnits,
      exePrice
    );
    const brokerageCalculator = new BrokerageCalculator("Angel one");
    await brokerageCalculator.loadBrokerDetails();

    const isBuy = exePrice > 0;
    const units = Math.abs(convertToUnits(exeUnits));
    const price = convertToCurrency(exePrice);

    let brokerage = brokerageCalculator.calculationBrokerage(units, price);
    brokerage = convertToCurrency(brokerage.toFixed(2));

    const tax_details = brokerageCalculator.taxCalculation(
      units,
      price,
      brokerage,
      isBuy
    );
    let otherCharges = convertToCurrency(tax_details.total.toFixed(2));

    const userDetails = await dd_user_account_details.findOne({
      attributes: [
        "account_brokerage",
        "account_other_charges",
        "withdrawable_cash",
      ],
      where: { account_user_id: userId, account_trading_mode: tradingMode },

      transaction: t,
    });

    const currentWithdrawableCash = extraCash - (brokerage + otherCharges);

    // if (
    //   userDetails.withdrawable_cash == null &&
    //   userDetails.account_brokerage == null &&
    //   userDetails.withdrawable_cash == null
    // ) {
    //   console.log("Filling Zero");
    //   await dd_user_account_details.update(
    //     {
    //       account_brokerage: userDetails.account_brokerage ?? 0,
    //       account_other_charges: userDetails.account_other_charges ?? 0,
    //       withdrawable_cash: userDetails.withdrawable_cash ?? 0,
    //     },
    //     {
    //       where: {
    //         account_user_id: userId,
    //         account_trading_mode: tradingMode,
    //       },
    //       transaction: t,
    //     }
    //   );
    // }

    console.log(
      "here is the data from the accountWithDrawUpdate: ",
      brokerage,
      otherCharges,
      currentWithdrawableCash
    );
    await dd_user_account_details.increment(
      {
        account_brokerage: brokerage,
        account_other_charges: otherCharges,
        withdrawable_cash: currentWithdrawableCash,
      },
      {
        where: {
          account_user_id: userId,
          account_trading_mode: tradingMode,
        },
        transaction: t,
      }
    );
    t.commit();
    console.log("Here is the accountAccountData");
  } catch (error) {
    t.rollback();
    console.error("Error in accountWithDrawCashUpdate:", error);
    throw error;
  }
};

// (async () => {
//   accountWithDrawCashUpdate({
//     userId: 8260,
//     tradingMode: "SIMULATION-PAPER",
//     exePrice: "3569.71",
//     extraCash: "335703.86",
//     exeUnits: "-4",
//   });
// })();
module.exports = {
  updateAccountPerformanceParameters,
  updateAccountCalculatedValuesParameters,
  updateAccountStatusParameters,
  addLadderCashNeededInAccountUnallocatedCash,
  accountWithDrawCashUpdate,
  updateAccountUnallocatedAndLadderCashAllocated
};
