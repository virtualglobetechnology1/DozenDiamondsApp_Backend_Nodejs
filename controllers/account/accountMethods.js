const { where } = require("sequelize");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_trades } = require("../../models/trade/tradeModels");
const { dd_selected_stocks } = require("../../util/associations");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const { dd_kosh_broker_transactions } = require("../../models/transactions/koshBrokerTransactionsModel");

const calculateTotalCashForActiveLadders = async (userId) => {
  const request_time = moment().format("HH:mm:ss");
  try {
    let result = await dd_ladders_implementation.findAll({
      attributes: [
        [
          Sequelize.literal(
            'SUM(CASE WHEN lad_status = "ACTIVE" AND lad_deleted = false THEN lad_cash_needed ELSE 0 END)'
          ),
          "sumOfCashNeeded",
        ],
        [
          Sequelize.literal(
            'SUM(CASE WHEN lad_status = "ACTIVE" AND lad_deleted = false THEN lad_max_purchase_cash_gain ELSE 0 END)'
          ),
          "sumOfCashNeededInitalActiveLadders",
        ],
      ],
      where: {
        account_user_id: userId,
      },
      raw: true,
    });
    console.log("result-->", result);

    let totalCashNeeded = 0;

    if (
      result[0].sumOfCashNeeded == null &&
      result[0].sumOfCashNeededInitalActiveLadders == null
    ) {
      return res.status(200).send({
        message: "Success",
        status: true,
        data: {
          total_cash: getUserTotalAmount.account_cash_left,
          total_cash_needed_for_active_ladders:
            parseFloat(totalCashNeeded).toFixed(2),
          total_available_cash_for_new_ladder: (
            parseFloat(getUserTotalAmount.account_cash_left) -
            parseFloat(totalCashNeeded)
          ).toFixed(2),
          total_cash_deposite: getUserTotalAmount.account_cash_deposit,
        },
      });
    }
    if (parseInt(result[0].sumOfCashNeeded) != 0) {
      totalCashNeeded = result[0].sumOfCashNeeded;
    }
    if (parseInt(result[0].sumOfCashNeededInitalActiveLadders) != 0) {
      totalCashNeeded = result[0].sumOfCashNeededInitalActiveLadders;
    }
    return res.status(200).send({
      message: "Success",
      status: true,
      data: {
        total_account_cash_left: getUserTotalAmount.account_cash_left,
        total_account_cash_deposit: getUserTotalAmount.account_cash_deposit,
      },
    });
  } catch (error) {
    console.log(error);
    return res.status(500).send({
      status: false,
      message: "Internal Server Error",
      error: {
        code: "SERVER_ERROR",
        description: "An unexpected error occurred on the server.",
        suggestion:
          "Please try again later or contact support if the issue persists.",
      },
      err: error.message,
    });
  }
};

const calculateCashNeeded = async (
  noOfStepsBelow,
  defBuySellQty,
  AvgPurchasePrice
) => {
  try {
    return noOfStepsBelow * defBuySellQty * AvgPurchasePrice;
  } catch (error) {
    return { status: false, error: error };
  }
};
const calculateAvgPurchasePrice = async (ladLastStepSize) => {
  try {
    return ladLastStepSize / 2;
  } catch (error) {
    return { status: false, error: error };
  }
};
const updateCountFieldsInAccountTbl = async (
  userId,
  tradingMode,
  transaction
) => {
  try {
    // Find account details with transaction
    const accountDetails = await dd_user_account_details.findOne({
      where: {
        account_user_id: userId,
        account_trading_mode: tradingMode,
        isAccountDetailsDeleted: false,
      },
      raw: true,
      transaction, // Pass transaction here
    });

    // Count inactive ladders with transaction
    const inActiveLaddersCount = await dd_ladders_implementation.count({
      where: {
        lad_user_id: userId,
        lad_trading_mode: tradingMode,
        lad_deleted: 0,
        lad_status: "INACTIVE",
      },
      transaction, // Pass transaction here
    });

    // Count active ladders with transaction
    const activeLaddersCount = await dd_ladders_implementation.count({
      where: {
        lad_user_id: userId,
        lad_trading_mode: tradingMode,
        lad_deleted: 0,
        lad_status: "ACTIVE",
      },
      transaction, // Pass transaction here
    });

    // Count unsettled trades with transaction
    const unsettledTradeCount = await dd_trades.count({
      where: {
        trade_user_id: userId,
        trade_trading_mode: tradingMode,
        trade_status: "OPEN",
      },
      transaction, // Pass transaction here
    });

    // Count selected tickers with transaction
    const selectedTickerCount = await dd_selected_stocks.count({
      where: {
        ss_reg_id: userId,
        ss_removed: 0,
      },
      transaction, // Pass transaction here
    });

    // Update account details with transaction
    const isAccountCountUpdated = await dd_user_account_details.update(
      {
        account_inactive_ladders_count: inActiveLaddersCount,
        account_active_ladders_count: activeLaddersCount,
        account_selected_tickers_count: selectedTickerCount,
        account_unsettled_trades_count: unsettledTradeCount,
      },
      {
        where: {
          account_user_id: userId,
          account_trading_mode: tradingMode,
          isAccountDetailsDeleted: false,
        },
        transaction, // Pass transaction here
      }
    );

    console.log(
      inActiveLaddersCount,
      activeLaddersCount,
      selectedTickerCount,
      unsettledTradeCount
    );
    console.log(isAccountCountUpdated);
    console.log("Counts Updated Successfully");

    return { status: true }; // Return success status
  } catch (error) {
    throw error; // Return error status
  }
};

const createTransaction = async (userId, transactionType, amount) => {
  const transactionObj = {
    reg_id: userId,
    amount: amount,
    transaction_type: transactionType
  }

  await dd_kosh_broker_transactions.create(transactionObj);
}
module.exports = {
  calculateTotalCashForActiveLadders,
  updateCountFieldsInAccountTbl,
  calculateCashNeeded,
  calculateAvgPurchasePrice,
  createTransaction
};
