const {
  create_user_activity,
} = require("../controllers/activity/activityMethods");
const {
  checkLadderLimitForUser,
  handleCancelOrderWhenActivateLadder,
  handleStartTradingMode,
} = require("../controllers/ladder/ladderMethods");
const { convertToCurrency } = require("../controllers/reuse/conversion");
const InternalServerError = require("../errors/internal-server-error");
const NotFoundError = require("../errors/not-found-error");
const { dd_ladders_implementation } = require("../models/ladder/ladderModels");
const {
  dd_user_account_details,
} = require("../models/userAcount/userAccountModel");
const { dd_registrations } = require("../util/associations");

const ensureTradingIsEnabled = async (userId) => {
  const userDetails = await dd_registrations.findByPk(userId, { raw: true });
  if (!userDetails) {
    throw new NotFoundError(
      "User not found",
      404,
      "No user found with the given ID.",
    );
  }

  if (userDetails.reg_enable_trading === 0) {
    throw new InternalServerError(
      "Trading Disabled",
      403,
      "Your trading account has been blocked by the admin.",
    );
  }
};

const activateLadderInternal = async ({
  userId,
  ladderId,
  tradingMode,
  transaction,
}) => {
  if (tradingMode === "REAL") {
    throw new Error("One-click ladder activation is not allowed in REAL mode");
  }

  const ladderDetails = await dd_ladders_implementation.findOne({
    where: {
      lad_id: ladderId,
      lad_user_id: userId,
      isDeleteLadImp: false,
      lad_deleted: 0,
    },
    transaction,
  });

  if (!ladderDetails) {
    throw new Error("Ladder implementation not found");
  }

  if (ladderDetails.lad_status === "CASH-EMPTY") {
    throw new Error("Ladder is cash empty and cannot be activated");
  }

  if (ladderDetails.lad_status === "ACTIVE") {
    return;
  }
  if (tradingMode === "REAL") {
    await checkLadderLimitForUser(tradingMode, userId);
  }

  const activateTime = new Date();

  await handleCancelOrderWhenActivateLadder(ladderDetails, "ACTIVE");

  await dd_ladders_implementation.update(
    {
      lad_status: "ACTIVE",
      lad_activate_time: activateTime,
    },
    {
      where: {
        lad_id: ladderId,
        lad_user_id: userId,
        lad_trading_mode: tradingMode,
        isDeleteLadImp: false,
        lad_deleted: 0,
      },
      transaction,
    },
  );

  const ladder = await dd_ladders_implementation.findByPk(ladderId, {
    raw: true,
    transaction,
  });

  const accountDetails = await dd_user_account_details.findOne({
    where: {
      account_user_id: userId,
      account_trading_mode: tradingMode,
      isAccountDetailsDeleted: false,
    },
    raw: true,
    transaction,
  });

  if (!accountDetails) {
    throw new Error("Account details not found");
  }

  await dd_user_account_details.update(
    {
      account_cash_needed_for_inactive_ladders:
        convertToCurrency(
          accountDetails.account_cash_needed_for_inactive_ladders,
        ) - convertToCurrency(ladder.lad_cash_needed),
    },
    {
      where: {
        account_user_id: userId,
        account_trading_mode: tradingMode,
        isAccountDetailsDeleted: false,
      },
      transaction,
    },
  );

  await create_user_activity(
    `${ladder.lad_ticker} (${ladder.lad_exchange}) ${ladder.lad_name} Activated`,
    userId,
    ladderId,
    {
      target_price: convertToCurrency(ladder.lad_target_price),
      minimum_price: convertToCurrency(ladder.lad_minimum_price),
      step_size: convertToCurrency(ladder.lad_step_size),
    },
    "Ladder Activation",
    1,
  );

  const activeLadders = await dd_ladders_implementation.findAll({
    attributes: ["lad_id"],
    where: {
      lad_user_id: userId,
      lad_status: "ACTIVE",
      lad_deleted: false,
      isDeleteLadImp: false,
      lad_trading_mode: tradingMode,
    },
    raw: true,
    transaction,
  });

  const userDetails = await dd_registrations.findOne({
    attributes: ["reg_trading_status"],
    where: { reg_id: userId },
    raw: true,
    transaction,
  });

  if (activeLadders.length > 1 && userDetails?.reg_trading_status) {
    await handleStartTradingMode(
      true,
      userId,
      tradingMode,
      null,
      null,
      userDetails.reg_trading_status,
    );
  }
};

module.exports = { activateLadderInternal, ensureTradingIsEnabled };
