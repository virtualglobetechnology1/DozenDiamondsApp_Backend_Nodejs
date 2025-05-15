const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const { sequelizeInstance } = require("../../util/database");
const {
  successResponse,
  errorResponse,
  BadRequestError,
} = require("../errorhandler/responseHandler");
const { convertToCurrency } = require("../reuse/conversion");

/*
Date: 04-05-2025
Author: Saif Rahman
*/
// withdraw avaliable cash.
const withdrawAvailableCash = async (req, res) => {
  const transaction = await sequelizeInstance.transaction();
  try {
    const userId = req.params.id;
    const tradingMode = req.body.trading_mode;
    const cashRequestedToWithdraw = convertToCurrency(
      req.body.cash_to_withdraw
    );
    const cashDetails = await dd_user_account_details.findOne({
      attributes: [
        "account_extra_cash_left",
        "account_unallocated_cash",
        "account_cash_for_new_ladders",
        "account_funds_in_play",
        "account_cash_left",
      ],
      where: {
        account_user_id: userId,
        account_trading_mode: tradingMode,
        isAccountDetailsDeleted: false,
      },
      transaction,
    });
    const accountExtraCashLeft = convertToCurrency(
      cashDetails.account_extra_cash_left
    );
    const accountUnallocatedCash = convertToCurrency(
      cashDetails.account_unallocated_cash
    );
    const totalCashUserHasRightNow =
      accountExtraCashLeft + accountUnallocatedCash;
    if (cashRequestedToWithdraw > totalCashUserHasRightNow) {
      const message = "Insufficient cash avaliable";
      const description =
        "You don't have sufficient cash to withdraw from the amount";
      throw new BadRequestError(message, 400, description);
    }
    let updated = 0;
    if (accountExtraCashLeft >= cashRequestedToWithdraw) {
      updated = await dd_user_account_details.decrement(
        { account_extra_cash_left: cashRequestedToWithdraw },
        {
          where: {
            account_user_id: userId,
            account_trading_mode: tradingMode,
          },
        },
        transaction
      );
    } else {
      const amountToBeReducedFromUnallocatedCash =
        cashRequestedToWithdraw - accountExtraCashLeft;
      if (
        cashDetails &&
        cashDetails.account_unallocated_cash >=
          amountToBeReducedFromUnallocatedCash &&
        cashDetails.account_cash_for_new_ladders >=
          amountToBeReducedFromUnallocatedCash &&
        cashDetails.account_funds_in_play >=
          amountToBeReducedFromUnallocatedCash &&
        cashDetails.account_cash_left >= amountToBeReducedFromUnallocatedCash
      ) {
        updated = await dd_user_account_details.decrement(
          {
            account_extra_cash_left: accountExtraCashLeft,
            account_unallocated_cash: amountToBeReducedFromUnallocatedCash,
            account_cash_for_new_ladders: amountToBeReducedFromUnallocatedCash,
            account_funds_in_play: amountToBeReducedFromUnallocatedCash,
            account_cash_left: amountToBeReducedFromUnallocatedCash,
          },
          {
            where: {
              account_user_id: userId,
              account_trading_mode: tradingMode,
            },
            transaction,
          }
        );
      } else {
        throw new Error(
          "Insufficient funds in one or more fields for decrement."
        );
      }
    }
    if (updated) {
      await transaction.commit();
      return successResponse(res, 200, "Extra Cash Withdrawn successfully");
    } else {
      await transaction.rollback();
      throw new Error("Unable to update the extra cash");
    }
  } catch (error) {
    await transaction.rollback();
    return errorResponse(res, error, req.url);
  }
};
const withdrawExtraCash = async (req, res) => {
  const transaction = await sequelizeInstance.transaction();
  try {
    const userId = req.params.id;
    const tradingMode = req.body.trading_mode;
    const cashRequestedToWithdraw = convertToCurrency(
      req.body.cash_to_withdraw
    );
    const cashDetails = await dd_user_account_details.findOne({
      attributes: ["account_extra_cash_left"],
      where: {
        account_user_id: userId,
        account_trading_mode: tradingMode,
        isAccountDetailsDeleted: false,
      },
      raw: true,
      transaction,
    });
    const totalCashUserHasRightNow = cashDetails.account_extra_cash_left;
    if (cashRequestedToWithdraw > totalCashUserHasRightNow) {
      const message = "Insufficient Extra cash";
      const description =
        "You don't have sufficient extra cash to withdraw from the amount";
      throw new BadRequestError(message, 400, description);
    }
    const updated = await dd_user_account_details.decrement(
      { account_extra_cash_left: cashRequestedToWithdraw },
      {
        where: {
          account_user_id: userId,
          account_trading_mode: tradingMode,
        },
      },
      transaction
    );
    if (updated) {
      await transaction.commit();
      return successResponse(res, 200, "Extra Cash Withdrawn successfully");
    } else {
      await transaction.rollback();
      throw new Error("Unable to update the cash fields");
    }
  } catch (error) {
    await transaction.rollback();
    return errorResponse(res, error, req.url);
  }
};

module.exports = {
  withdrawExtraCash,
  withdrawAvailableCash,
};
