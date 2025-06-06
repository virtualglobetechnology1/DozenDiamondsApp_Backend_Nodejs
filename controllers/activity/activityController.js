const { dd_user_activity } = require("../../models/Activity/activityModel");
const {
  errorResponse,
  successResponse,
  InternalServerError,
  BadRequestError,
} = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../../controllers/reuse/conversion");
const nodemailer = require("../nodemailer.js");
const { dd_registrations } = require("../../util/associations.js");
const { emailService } = require("../../helpers/emailHelper");
const { currentTime } = require("../../helpers/moment");
const { compareSync } = require("bcrypt");
const { error } = require("winston");
const { Op } = require("sequelize");
const { dd_orders } = require("../../models/order/orderModel.js");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels.js");

const downloadActivityCsv = async (req, res) => {
  try {
    const userID = parseInt(req.userId);
    const tradingMode = req.current_trading_mode;
    const result = await dd_user_activity.findAll({
      where: {
        [Op.and]: [
          { act_user_id: userID },
          { activity_trading_mode: tradingMode },
          { isDeleteUserActivity: false },
          {
            [Op.or]: [
              { act_type: "Execute" },
              { act_type: "SELL Trade Execute" },
              { act_type: "BUY Trade Execute" },
            ],
          },
        ],
      },

      raw: true,
    });
    const finalResult = [];
    console.log(result);
    let i = 0;
    while (i < result.length) {
      const parseData = JSON.parse(result[i].act_message_subtitle);
      console.log("parseData", parseData);
      const stockName = await dd_orders.findOne({
        where: {
          order_id: parseData.ticketNumber,
        },
        raw: true,
        attributes: ["order_stock_name", "order_ladder_id"],
      });

      const ladderCurrQty = await dd_ladders_implementation.findOne({
        where: {
          lad_id: stockName?.order_ladder_id,
        },
        raw: true,
        attributes: ["lad_current_quantity", "lad_cash_left"],
      });

      if (result[i].act_type == "Execute") {
        let tempObj = {
          trade_number: i + 1,
          ticket_number: parseData.ticketNumber,
          stock_name: stockName?.order_stock_name,
          type: "BUY",
          quantity: parseData.buyQuantity,
          price: convertToUnits(parseData.trade_exe_price).toFixed(2),
          account_value: parseFloat(
            parseInt(
              parseFloat(parseData.trade_exe_price) *
                parseInt(parseData.buyQuantity)
            ) + parseInt(ladderCurrQty.lad_cash_left)
          ).toFixed(2),
          remaining_cash: parseInt(ladderCurrQty.lad_cash_left).toFixed(2),
          total_stock_quantity: parseData.buyQuantity,
          created_at: result[i].createdAt,
        };
        finalResult.push(tempObj);
      }

      if (result[i].act_type == "BUY Trade Execute") {
        let tempObj = {
          trade_number: i + 1,
          ticket_number: parseData.ticketNumber,
          stock_name: stockName?.order_stock_name,
          type: "BUY",
          quantity: parseData.buyQuantity,
          price: parseInt(parseData.trade_exe_price).toFixed(2),
          account_value: parseFloat(
            parseInt(
              parseFloat(parseData.trade_exe_price) *
                parseInt(ladderCurrQty?.lad_current_quantity)
            ) + parseInt(ladderCurrQty?.lad_cash_left)
          ).toFixed(2),
          remaining_cash: parseInt(ladderCurrQty?.lad_cash_left).toFixed(2),
          total_stock_quantity: parseInt(ladderCurrQty?.lad_current_quantity),
          created_at: result[i].createdAt,
        };
        finalResult.push(tempObj);
      }
      console.log("finalResult", finalResult);

      if (result[i].act_type == "SELL Trade Execute") {
        let tempObj = {
          trade_number: i + 1,
          ticket_number: parseData.ticketNumber,
          stock_name: stockName?.order_stock_name,
          type: "SELL",
          quantity: "-" + parseData.sellQuantity,
          price: parseInt(parseData.trade_exe_price).toFixed(2),
          account_value: parseFloat(
            parseInt(
              parseFloat(parseData.trade_exe_price) *
                parseInt(ladderCurrQty?.lad_current_quantity)
            ) + parseInt(ladderCurrQty?.lad_cash_left)
          ).toFixed(2),
          remaining_cash: parseInt(ladderCurrQty?.lad_cash_left).toFixed(2),
          total_stock_quantity: parseInt(ladderCurrQty?.lad_current_quantity),
          created_at: result[i].createdAt,
        };

        finalResult.push(tempObj);
      }
      i++;
    }

    const userDetails = await dd_registrations.findOne({
      where: { reg_id: parseInt(req.params.id) },
      raw: true,
    });
    let userData = {};
    userData.email = userDetails.reg_email;
    userData.name = userDetails.reg_username;
    userData.message = `A CSV document is attached containing user Activity records.
                Thank you for choosing our services. If you have any questions or require further assistance, please do
                not hesitate to contact us.`;
    // console.log(userEmail)
    console.log(userData);
    const otherAttachments = [
      {
        filename: "csvLogo.png",
        path: global.__basedir + "/assets/csvLogo.png",
        cid: "csvLogo@123",
      },
    ];
    let emailSubject = "User-Activity-CSV";
    let fileName = `${userDetails.reg_username}-Activity`;
    let selectedTemplate = "analytics";

    console.log("finalResult", finalResult);

    if (finalResult.length == 0) {
      return errorResponse(
        res,
        new BadRequestError(
          "No activity data found",
          400,
          "We could not find any activity data matching your request."
        ),
        req.url
      );
    }
    nodemailer.nodemailer(
      finalResult,
      emailSubject,
      userData,
      fileName,
      selectedTemplate,
      otherAttachments
    );
    return successResponse(
      res,
      200,
      "The activity CSV file has been generated and sent to your email.",
      {
        suggestion: "",
        description: "",
      }
    );
  } catch (err) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Download Activity CSV"
      ),
      req.url
    );
  }
};

const fetchAllActivityList = async (req, res) => {
  try {
    const userID = parseInt(req.userId, 10);
    const tradingMode = req.current_trading_mode;
    const sortType = req.query.sortType || "Date";
    const sortAs = req.query.sortAs?.toUpperCase() || "ASC";
    const levelType = req.query.levelType?.toUpperCase() || "LEVEL1";
    let whereClause = {
      act_user_id: userID,
      isDeleteUserActivity: false,
      activity_trading_mode: tradingMode,
    };

    switch (levelType) {
      case "LEVEL1":
        whereClause.act_level = 1;
        break;
      case "LEVEL2":
        whereClause.act_level = { [Op.in]: [1, 2] };
        break;
      case "LEVEL3":
        whereClause.act_level = { [Op.in]: [1, 2, 3] };
        break;
      case "LEVEL4":
        whereClause.act_level = { [Op.in]: [1, 2, 3, 4] };
        break;
      default:
        break;
    }

    const allUserActivity = await dd_user_activity.findAll({
      where: whereClause,
      raw: true,
    });

    const result = allUserActivity.map((ele) => {
      try {
        return {
          ...ele,
          act_message_subtitle: JSON.parse(ele.act_message_subtitle),
        };
      } catch (error) {
        console.error("Error parsing subtitle:", error);
        return {
          ...ele,
          act_message_subtitle: {},
        };
      }
    });

    const sortMapping = {
      Date: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
      Stocks: (a, b) => a.act_message_title.localeCompare(b.act_message_title),
      Activity: (a, b) => a.act_type.localeCompare(b.act_type),
      Unit: (a, b) => {
        const subA = a.act_message_subtitle;
        const subB = b.act_message_subtitle;
        const totalA = Math.abs(
          (subA.buyQuantity || 0) - (subA.sellQuantity || 0)
        );
        const totalB = Math.abs(
          (subB.buyQuantity || 0) - (subB.sellQuantity || 0)
        );
        return totalA - totalB;
      },
      Price: (a, b) => {
        const priceA =
          Number(a.act_message_subtitle.initial_purchase_price) || 0;
        const priceB =
          Number(b.act_message_subtitle.initial_purchase_price) || 0;
        return priceA - priceB;
      },
      "NAT P/L": (a, b) => {
        const profitA = Number(a.act_message_subtitle.lad_amount) || 0;
        const profitB = Number(b.act_message_subtitle.lad_amount) || 0;
        return profitA - profitB;
      },
    };

    const sorter = sortMapping[sortType] || sortMapping.Date;
    result.sort(sorter);

    if (sortAs === "DESC") {
      result.reverse();
    }

    return successResponse(res, 200, "Success", result);
  } catch (error) {
    console.error("Error in fetchAllActivityList:", error);
    if (!res.headersSent) {
      return errorResponse(
        res,
        new InternalServerError(
          error.message,
          500,
          "An unexpected error occurred while fetching All Activity List."
        ),
        req.url
      );
    }
  }
};

const getActivityByDate = async (req, res) => {
  try {
    const userId = req.userId;
    const startDate = req.body?.startDate;
    const endDate = req.body?.endDate;
    const act_lad_id = req.body?.act_lad_id;

    if (!startDate || !endDate || !userId) {
      throw new BadRequestError("missing userId, startDate or endDate.");
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const userActivity = await dd_user_activity.findAll({
      attributes: ["act_message_title", "act_message_subtitle", "createdAt"],
      where: {
        act_user_id: userId,
        // act_lad_id: act_lad_id
        createdAt: {
          [Op.gte]: start,
          [Op.lte]: end,
        },
      },
      raw: true,
    });

    return successResponse(res, 200, "Success", userActivity);
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching All Activity List."
      ),
      req.url
    );
  }
};
module.exports = {
  fetchAllActivityList,
  downloadActivityCsv,
  getActivityByDate,
};
