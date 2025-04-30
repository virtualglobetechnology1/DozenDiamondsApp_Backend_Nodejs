const { connect } = require("socket.io-client");
const { dd_ladders_implementation } = require("../../models/ladder/ladderModels.js");
const { dd_orders } = require("../../models/order/orderModel.js");
const { dd_stock } = require("../../models/stock/stockModel.js");
const { dd_user_stock } = require("../../models/stock/userStocksModel.js");
const { dd_trades } = require("../../models/trade/tradeModels.js");
const { dd_registrations } = require("../../util/associations.js");
const { errorResponse } = require("../errorhandler/responseHandler.js");
const { nodemailerAttachMultipleTbls } = require("../nodemailer.js");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion.js");
const { Op } = require("sequelize");

const customCsvFunctionForBackupUsersTbl = async (finalResult, userID, csv_name, res) => {
  try {
    const userDetails = await dd_registrations.findOne({
      where: { reg_id: parseInt(userID) },
    });
    let userData = {};
    userData.email = userDetails.reg_email;
    userData.name = userDetails.reg_username;
    userData.message = `A CSV document is attached containing user ${csv_name} records.
                    Thank you for choosing our services. If you have any questions or require further assistance, please do
                    not hesitate to contact us.`;
    console.log(userData);
    const otherAttachments = [
      {
        filename: "csvLogo.png",
        path: global.__basedir + "/assets/csvLogo.png",
        cid: "csvLogo@123",
      },
    ];
    let emailSubject = `User-${csv_name.split("").join("")}-CSV`;
    let fileName = `${userDetails.reg_username}-${csv_name.split("").join("")}`;
    let selectedTemplate = "analytics";

    if (finalResult.length == 0) {
      return errorResponse(
        res,
        400,
        `No ${csv_name.toLowerCase()} data found`,
        {
          code: "NO_DATA_FOUND",
          description: `We could not find any ${csv_name.toLowerCase()} data matching your request.`,
          suggestion: "Please contact support for further assistance.",
        }
      );
    }

    nodemailerAttachMultipleTbls(
      finalResult,
      emailSubject,
      userData,
      fileName,
      selectedTemplate,
      otherAttachments
    );
  } catch (error) {
    throw error
  }
};

const getMarketPrice = async (ladder) => {
  const stockData = await dd_user_stock.findOne({
    attributes: ["us_simulated_price"],
    where: {
      user_id: ladder.lad_user_id,
      us_ticker_id: ladder.lad_ticker_id,
      isDeleteUserStock: false,
    },
    raw: true,
  });

  const ltpStockPrice = await dd_stock.findOne({
    where: {
      ticker_id: ladder.lad_ticker_id,
    },
    attributes: ["ticker_price"],
    raw: true,
  });

  let price;
  if (
    ladder.lad_trading_mode === "REALTIME-PAPER" ||
    ladder.lad_trading_mode === "REAL"
  ) {
    price = ltpStockPrice.ticker_price;
  } else if (ladder.lad_trading_mode === "SIMULATION-PAPER") {
    price = stockData.us_simulated_price;
  }
  return price;
}

const extraCashGenerator = async (lad_id) => {
  try {
    // Fetch ladders for the current user
    const ladder = await dd_ladders_implementation.findOne({
      // attributes: [
      //   "lad_last_trade_order_price",
      //   "lad_step_size",
      //   "lad_default_buy_sell_quantity",
      //   "lad_id",
      // ],
      where: { lad_id: lad_id },
      raw: true,
    });

    // Fetch orders related to the current ladder
    const orderDetails = await dd_orders.findAll({
      where: { order_status: "CLOSED", order_ladder_id: ladder.lad_id, isDeletedOrders: false },
      raw: true,
    });


    let cumulative_executed_orders = 0;
    let order_extra_cash_generated = 0;
    let cumulative_cash_gain = 0;
    let lad_current_quantity = 0;
    let lad_recent_order_id = 0;
    let lad_cash_needed = 0;
    let lad_cash_left = 0;
    let lad_last_trade_order_price = 0;



    if (orderDetails.length > 1) {
      let totalExtraCashGenerated = 0;
      let previousOrderPrice = orderDetails[0].order_open_price;
      let i = 0;
      for (const order of orderDetails) {
        lad_current_quantity += convertToUnits(order.order_closed_units);
        lad_recent_order_id = order.order_id;
        cumulative_cash_gain += Number(order.order_cash_gain);
        cumulative_executed_orders++;
        lad_last_trade_order_price = order.order_open_price;
        if (i == 0) {
          i++;
          continue;
        }

        let cashGainForCurrentOrder = Number(order.order_cash_gain);
        let cashNeededOfPreviousOrder =
          (Math.pow(Number(previousOrderPrice), 2) *
            ladder.lad_default_buy_sell_quantity) /
          Number(ladder.lad_step_size) /
          2;


        let cashNeededForCurrentOrder =
          (Math.pow(Number(order.order_open_price), 2) *
            ladder.lad_default_buy_sell_quantity) /
          Number(ladder.lad_step_size) /
          2;


        let extraCashGeneratedForCurrentOrder =
          cashNeededOfPreviousOrder -
          cashNeededForCurrentOrder +
          cashGainForCurrentOrder;

        // console.log("cashNeededOfPreviousOrder, cashNeededForCurrentOrder,cashGainForCurrentOrder", cashNeededOfPreviousOrder, cashNeededForCurrentOrder, cashGainForCurrentOrder);
        // console.log("extraCashGeneratedForCurrentOrder order.order_id", extraCashGeneratedForCurrentOrder, order.order_id);
        // console.log("____________________________________________");
        order_extra_cash_generated += (convertToCurrency(extraCashGeneratedForCurrentOrder.toFixed(2)));
        lad_cash_needed = cashNeededForCurrentOrder;
        // console.log("cashNeededForCurrentOrder", cashNeededForCurrentOrder);

        // cumulative_cash_gain += Number(order.order_cash_gain);


        await dd_orders.update(
          {
            order_extra_cash_generated: extraCashGeneratedForCurrentOrder,
            cumulative_extra_cash_generated_in_ladder: order_extra_cash_generated,
            cumulative_executed_orders: cumulative_executed_orders,
            cumulative_cash_gain: cumulative_cash_gain,
          },
          { where: { order_id: order.order_id } }
        );

        if (extraCashGeneratedForCurrentOrder < 0) {
          extraCashGeneratedForCurrentOrder = 0;
        }

        totalExtraCashGenerated += Number(
          extraCashGeneratedForCurrentOrder
        );

        previousOrderPrice = order.order_open_price;

      }

      console.log(
        `Total Extra Cash Generated for Ladder ID ${ladder.lad_id
        }: ${totalExtraCashGenerated.toFixed(2)}`
      );


      lad_cash_left = convertToCurrency(ladder.lad_cash_allocated) - convertToCurrency(lad_cash_needed);

      // console.log("totalExtraCashGenerated",totalExtraCashGenerated);
      // console.log("cumulative_cash_gain",cumulative_cash_gain);
      // console.log("cumulative_executed_orders",cumulative_executed_orders);
      // console.log("lad_current_quantity",lad_current_quantity);
      // console.log("lad_recent_order_id",lad_recent_order_id);
      // console.log("lad_cash_left",lad_cash_left);
      // console.log("lad_cash_needed",lad_cash_needed);
      // console.log("lad_last_trade_order_price",lad_last_trade_order_price);
      const [updatedRowCount] = await dd_ladders_implementation.update(
        {
          lad_extra_cash_generated: totalExtraCashGenerated.toFixed(2),
          lad_cash_gain: cumulative_cash_gain.toFixed(2),
          lad_executed_orders: cumulative_executed_orders,
          lad_current_quantity: lad_current_quantity,
          lad_recent_order_id: lad_recent_order_id,
          lad_cash_left: lad_cash_left,
          lad_cash_needed: lad_cash_needed,
          lad_last_trade_order_price: lad_last_trade_order_price
        },
        { where: { lad_id: ladder.lad_id } }
      );

      if (updatedRowCount > 0) {
        console.log(`✅ Ladder ${ladder.lad_id} updated successfully.`);
      } else {
        console.log(`⚠️ Ladder ${ladder.lad_id} update failed.`);
      }
    }

  } catch (error) {
    console.log("error", error);
  }
};


module.exports = {
  customCsvFunctionForBackupUsersTbl,
  extraCashGenerator
}