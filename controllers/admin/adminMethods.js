const { dd_ladders_implementation } = require("../../models/ladder/ladderModels.js");
const { dd_orders } = require("../../models/order/orderModel.js");
const { dd_stock } = require("../../models/stock/stockModel.js");
const { dd_user_stock } = require("../../models/stock/userStocksModel.js");
const { dd_registrations } = require("../../util/associations.js");
const { errorResponse } = require("../errorhandler/responseHandler.js");
const { nodemailerAttachMultipleTbls } = require("../nodemailer.js");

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
      attributes: [
        "lad_last_trade_order_price",
        "lad_step_size",
        "lad_default_buy_sell_quantity",
        "lad_id",
      ],
      where: { lad_id: lad_id },
      raw: true,
    });

    // Fetch orders related to the current ladder
    const orderDetails = await dd_orders.findAll({
      attributes: [
        "order_open_price",
        "order_id",
        "order_user_id",
        "order_cash_gain",
      ],
      where: { order_status: "CLOSED", order_ladder_id: ladder.lad_id, isDeletedOrders: false },
      raw: true,
    });

    if (orderDetails.length > 1) {
      let totalExtraCashGenerated = 0;

      let previousOrderPrice = orderDetails[0].order_open_price;
      let i = 0;
      for (const order of orderDetails) {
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



        await dd_orders.update({ order_extra_cash_generated: extraCashGeneratedForCurrentOrder }, { where: { order_id: order.order_id } });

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

      const [updatedRowCount] = await dd_ladders_implementation.update(
        { lad_extra_cash_generated: totalExtraCashGenerated.toFixed(2) },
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