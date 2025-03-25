const { Op, Sequelize } = require("sequelize");
const { dd_user_activity } = require("../../models/Activity/activityModel");
const {
  dd_ladders_definition,
} = require("../../models/ladder/ladderDefinitationModel");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { dd_positions } = require("../../models/position/positionModels");
const { dd_run } = require("../../models/run/runModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_watchlist } = require("../../models/stock/watchListModel");
const { dd_trades } = require("../../models/trade/tradeModels");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const { dd_selected_stocks } = require("../../util/associations");
const moment = require('moment')


const updateAllTablesRecentRuns = async (inActiveRunId, userId,tradingMode) => {
  try {
    console.log("here are the parameters", userId);
    const activeRunIdList = await findRunIds(false, userId);
    if (activeRunIdList.length != 1) {
      console.error("here is the error in the length of the runIdList");
    }
    console.log("here is the not deleted runId", activeRunIdList);

    // all the current active
    const ladders = await dd_ladders_implementation.findAll({
      where: { lad_user_id: userId, recent_run: activeRunIdList ,lad_trading_mode:tradingMode},
    });
    if (ladders.length > 0) {
      const ladderIds = ladders.map((ladder) => ladder.lad_id);
      await dd_ladders_implementation.update(
        { isDeleteLadImp: true },
        { where: { lad_id: ladderIds } }
      );
    }

    const ladderDefinition = await dd_ladders_definition.findAll({
      where: { lad_definition_user_id: userId, recent_run: activeRunIdList },
    });
    if (ladderDefinition.length > 0) {
      const ladderDefinitionIds = ladderDefinition.map(
        (lad_definition) => lad_definition.lad_definition_id
      );
      await dd_ladders_definition.update(
        { lad_definition_deleted: true },
        { where: { lad_definition_id: ladderDefinitionIds } }
      );
    }
    const orders = await dd_orders.findAll({
      where: { order_user_id: userId, recent_run: activeRunIdList ,order_trading_mode:tradingMode},
    });
    if (orders.length > 0) {
      const orderIds = orders.map((order) => order.order_id);
      await dd_orders.update(
        { isDeletedOrders: true },
        { where: { order_id: orderIds } }
      );
    }

    const trades = await dd_trades.findAll({
      where: { trade_user_id: userId, recent_run: activeRunIdList ,trade_trading_mode:tradingMode },
    });
    if (trades.length > 0) {
      const tradeIds = trades.map((trade) => trade.trade_id);
      await dd_trades.update(
        { isDeleteTrade: true },
        { where: { trade_id: tradeIds } }
      );
    }

    const positions = await dd_positions.findAll({
      where: { postn_user_id: userId, recent_run: activeRunIdList ,postn_trading_mode:tradingMode},
    });
    if (positions.length > 0) {
      const positionIds = positions.map((position) => position.postn_id);
      await dd_positions.update(
        { isDeletedPosition: true },
        { where: { postn_id: positionIds } }
      );
    }

    const activity = await dd_user_activity.findAll({
      where: { act_user_id: userId, recent_run: activeRunIdList ,activity_trading_mode:tradingMode},
    });
    if (activity.length > 0) {
      const activityIds = activity.map((activity) => activity.act_id);
      await dd_user_activity.update(
        { isDeleteUserActivity: true },
        { where: { act_id: activityIds } }
      );
    }

    const user_stock = await dd_user_stock.findAll({
      where: { user_id: userId, recent_run: activeRunIdList  ,trading_mode:tradingMode},
    });
    if (user_stock.length > 0) {
      const userStockIds = user_stock.map((userStock) => userStock.us_id);
      await dd_user_stock.update(
        { isDeleteUserStock: true },
        { where: { us_id: userStockIds } }
      );
    }

    const watchLists = await dd_watchlist.findAll({
      where: { wl_reg_id: userId, recent_run: activeRunIdList },
    });
    if (watchLists.length > 0) {
      const watchListIds = watchLists.map((watchList) => watchList.wl_id);
      await dd_watchlist.update(
        { isDeleteWatchList: true },
        { where: { wl_id: watchListIds } }
      );
    }

    const accountDetails = await dd_user_account_details.findAll({
      where: { account_user_id: userId, recent_run: activeRunIdList },
    });
    if (accountDetails.length > 0) {
      const accountDetailsIds = accountDetails.map(
        (accountDetail) => accountDetail.account_id
      );
      await dd_user_account_details.update(
        { isAccountDetailsDeleted: true },
        { where: { account_id: accountDetailsIds } }
      );
    }

    const selectedStocks = await dd_selected_stocks.findAll({
      where: { ss_reg_id: userId, recent_run: activeRunIdList },
    });
    if (selectedStocks.length > 0) {
      const selectedStocksIds = selectedStocks.map(
        (selectStock) => selectStock.ss_id
      );
      await dd_selected_stocks.update(
        { isDeletedSelectedStocks: true },
        { where: { ss_id: selectedStocksIds } }
      );
    }

    // all the deleted values, reverting them
    const deletedLadders = await dd_ladders_implementation.findAll({
      where: { lad_user_id: userId, recent_run: inActiveRunId },
    });
    if (deletedLadders.length > 0) {
      const deletedladderIds = deletedLadders.map((ladder) => ladder.lad_id);
      await dd_ladders_implementation.update(
        { isDeleteLadImp: false },
        { where: { lad_id: deletedladderIds } }
      );
    }

    const deletedLaddersDefinition = await dd_ladders_definition.findAll({
      where: { lad_definition_user_id: userId, recent_run: inActiveRunId },
    });
    if (deletedLaddersDefinition.length > 0) {
      const deletedLaddersDefinitionIds = deletedLaddersDefinition.map(
        (ladder) => ladder.lad_definition_id
      );
      await dd_ladders_definition.update(
        { lad_definition_deleted: false },
        { where: { lad_definition_id: deletedLaddersDefinitionIds } }
      );
    }

    const deletedOrders = await dd_orders.findAll({
      where: { order_user_id: userId, recent_run: inActiveRunId },
    });
    if (deletedOrders.length > 0) {
      const orderIds = deletedOrders.map((order) => order.order_id);
      await dd_orders.update(
        { isDeletedOrders: false },
        { where: { order_id: orderIds } }
      );
    }
    console.log("here is the code at ln 181");
    const deletedTrades = await dd_trades.findAll({
      where: { trade_user_id: userId, recent_run: inActiveRunId },
    });
    if (deletedTrades.length > 0) {
      const tradeIds = deletedTrades.map((trade) => trade.trade_id);
      await dd_trades.update(
        { isDeleteTrade: false },
        { where: { trade_id: tradeIds } }
      );
    }
    console.log("here is the code at ln 192", deletedTrades);
    const deletedPosition = await dd_positions.findAll({
      where: { postn_user_id: userId, recent_run: inActiveRunId },
    });
    if (deletedPosition.length > 0) {
      const deletedPositionIds = deletedPosition.map(
        (position) => position.postn_id
      );
      await dd_positions.update(
        { isDeletedPosition: false },
        { where: { postn_id: deletedPositionIds } }
      );
    }

    const deletedActivity = await dd_user_activity.findAll({
      where: { act_user_id: userId, recent_run: inActiveRunId },
    });
    if (deletedActivity.length > 0) {
      const deletedActivityIds = deletedActivity.map(
        (activity) => activity.act_id
      );
      await dd_user_activity.update(
        { isDeleteUserActivity: false },
        { where: { act_id: deletedActivityIds } }
      );
    }

    const deletedUserStock = await dd_user_stock.findAll({
      where: { user_id: userId, recent_run: inActiveRunId },
    });
    if (deletedUserStock.length > 0) {
      const deletedUserStockIds = deletedUserStock.map(
        (userStock) => userStock.us_id
      );
      await dd_user_stock.update(
        { isDeleteUserStock: false },
        { where: { us_id: deletedUserStockIds } }
      );
    }

    const deletedWatchlist = await dd_watchlist.findAll({
      where: { wl_reg_id: userId, recent_run: inActiveRunId },
    });
    if (deletedWatchlist.length > 0) {
      const deletedWatchlistIds = deletedWatchlist.map(
        (watchList) => watchList.wl_id
      );
      await dd_watchlist.update(
        { isDeleteWatchList: false },
        { where: { wl_id: deletedWatchlistIds } }
      );
    }

    const deletedUserAccountDetails = await dd_user_account_details.findAll({
      where: { account_user_id: userId, recent_run: inActiveRunId },
    });
    if (deletedUserAccountDetails.length > 0) {
      const deletedUserAccountDetailsIds = deletedUserAccountDetails.map(
        (userAccountDetails) => userAccountDetails.account_id
      );
      await dd_user_account_details.update(
        { isDeleteWatchList: false },
        { where: { account_id: deletedUserAccountDetailsIds } }
      );
    }

    const deletedSelectedStocks = await dd_selected_stocks.findAll({
      where: { ss_reg_id: userId, recent_run: inActiveRunId },
    });
    if (deletedSelectedStocks.length > 0) {
      const deletedSelectedStocksIds = deletedSelectedStocks.map(
        (selectedStocks) => selectedStocks.ss_id
      );
      await dd_selected_stocks.update(
        { isDeletedSelectedStocks: false },
        { where: { ss_id: deletedSelectedStocksIds } }
      );
    }

    await dd_run.update(
      { Deleted: "yes" },
      { where: { run_id: activeRunIdList, userId: userId } }
    );
    await dd_run.update(
      { Deleted: "no" },
      { where: { run_id: inActiveRunId, userId: userId } }
    );
  } catch (err) {
    console.error("Error in the updateAllTablesRecentRuns", err);
  }
};

const findRunIds = async (findAllDeleted, userId) => {
  try {    
    const runIds = await dd_run.findAll({
      where: { userId: userId, Deleted: findAllDeleted ? "yes" : "no" },
      attributes: ["run_id","created_at","updated_at"],
      raw: true,
    });


    console.log("runIds", runIds);
    if (runIds.length === 0) {
      return []; 
    }
    const runIdList = runIds.map((run) => run.run_id);

    const ladderCounts = await dd_ladders_implementation.findAll({
      where: { recent_run:  { [Op.in]: runIdList } },
      attributes: ["recent_run", [Sequelize.fn("COUNT", Sequelize.col("recent_run")), "count"]],
      group: ["recent_run"],
      raw: true,
    });

    const countLookup = Object.fromEntries(ladderCounts.map(({ recent_run, count }) => [recent_run, count]));

    const formattedRunIds = runIds.map((run) => ({
      run_id: run.run_id,
      created_at: moment(run.created_at).format("YYYY-MM-DD HH:mm:ss"),
      updated_at: moment(run.updated_at).format("YYYY-MM-DD HH:mm:ss"),
      ladder_count: countLookup[run.run_id] || 0, 
    }));

    return formattedRunIds;
  } catch (err) {
    console.error("error in findRunIds: ", err);
    return null;
  }
};



module.exports = { updateAllTablesRecentRuns, findRunIds };
