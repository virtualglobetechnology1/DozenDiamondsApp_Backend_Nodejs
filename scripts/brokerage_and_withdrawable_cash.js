// 2. get all the brokerage of all the executed orders.
// 3. sum of all the brokerage to the account brokerage and tax.
// 4. subract and add to the withdrawable cash.

const { Sequelize, Op } = require("sequelize");
const { dd_orders } = require("../models/order/orderModel");
const { dd_registrations } = require("../util/associations");
const {
  dd_user_account_details,
} = require("../models/userAcount/userAccountModel");
const { convertToCurrency } = require("../controllers/reuse/conversion");

const getAllBrokerageOfAUser = async () => {
  try {
  } catch (err) {}
};

const updateAccountWithdrawableCash = async (cashDetails, userId) => {
  try {
    const tradingMode = cashDetails.order_trading_mode;
    const totalExtraCash = cashDetails.total_extra_cash;
    const totalBrokerageCost = cashDetails.total_brokerage_cost;
    const totalOtherCharges = cashDetails.total_other_charges;
    const accountDetails = await dd_user_account_details.findOne({
      attributes: [
        "account_extra_cash_generated",
        "account_user_id",
        "account_id",
      ],
      where: {
        account_trading_mode: tradingMode,
        account_user_id: userId,
        isAccountDetailsDeleted: false,
      },
      raw: true,
    });
    if (accountDetails.account_extra_cash_generated != totalExtraCash) {
      console.error(
        "Extra Cash is different-------------------------------------------------------------------"
      );
      return;
    }
    const withdrawableCash =
      convertToCurrency(totalExtraCash) -
      (convertToCurrency(totalBrokerageCost) +
        convertToCurrency(totalOtherCharges));
    console.log(
      "Here is the withdraw cash",
      totalExtraCash,
      withdrawableCash,
      totalBrokerageCost,
      totalOtherCharges
    );
    const update = await dd_user_account_details.update(
      {
        withdrawable_cash: withdrawableCash ?? 0,
        account_brokerage: totalBrokerageCost ?? 0,
        account_other_charges: totalOtherCharges ?? 0,
      },
      {
        where: {
          account_id: accountDetails.account_id,
        },
      }
    );
    console.log("here is the update: ", update);
  } catch (err) {
    throw err;
  }
};
const getExtraCash = async (userId) => {
  try {
    const allTradingModesData = await dd_orders.findAll({
      attributes: [
        "order_trading_mode",
        [
          Sequelize.fn("SUM", Sequelize.col("order_extra_cash_generated")),
          "total_extra_cash",
        ],
        [
          Sequelize.fn("SUM", Sequelize.col("actual_brokerage_cost")),
          "total_brokerage_cost",
        ],
        [
          Sequelize.fn("SUM", Sequelize.col("total_tax_cost")),
          "total_other_charges",
        ],
      ],
      where: {
        order_user_id: userId,
        isDeletedOrders: 0,
        [Op.or]: [[{ order_status: { [Op.in]: ["CLOSED"] } }]],
      },
      raw: true,
      group: ["order_trading_mode"],
    });

    // fill in 0s for missing trading modes

    // console.log(data);

    // let cummulativeExtraCash;
    for (let tradingMode of allTradingModesData) {
      console.log("in the loop of ", tradingMode);
      updateAccountWithdrawableCash(tradingMode, userId);
      console.log("Added withdraw cash amount");
    }
    // await dd_;
  } catch (err) {
    throw err;
  }
};

const getAllUserFromDB = async () => {
  try {
    const allUserIds = await dd_registrations.findAll({
      attributes: ["reg_id"],
      raw: true,
    });
    // getExtraCash(8260);
    for (let userId of allUserIds) {
      getExtraCash(userId.reg_id);
    }
  } catch (err) {
    console.error("Here is the error in the getAllUserFromDB: ", err);
  }
};
(() => {
  getAllUserFromDB();
})();
module.exports = { getAllBrokerageOfAUser };
