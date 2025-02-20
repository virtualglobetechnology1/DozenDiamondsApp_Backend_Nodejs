const { dd_user_activity } = require("../../models/Activity/activityModel");
const {
  errorResponse,
  successResponse,
} = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../../controllers/reuse/conversion");
const nodemailer = require("../nodemailer.js");
const { dd_registrations } = require("../../util/associations.js");
const { emailService } = require("../../helpers/emailHelper");
const { currentTime } = require("../../helpers/moment");
const { compareSync } = require("bcrypt");
const { error } = require("winston");
const { Op } = require("sequelize");

const downloadActivityCsv = async (req, res) => {
  // let data= req.params
  try {
    //find all activity of user
    const userID = parseInt(req.params.id);
    const tradingMode = req.current_trading_mode
    const result = await dd_user_activity.findAll({
      where: {
        [Op.and]: [
          { act_user_id: userID },
          { activity_trading_mode: tradingMode },
          {
            [Op.or]: [
              { act_type: "Execute" },
              { act_type: "SELL Trade Execute" },
              { act_type: "BUY Trade Execute" },
            ],
          },
        ],
      },
      // order:[["createdAt","DESC"]],
      raw: true,
    });
    const finalResult = [
      // {
      // stockValue: CurrentPrice * positionQty,
      // price: currentPrice,
      // type: "BUY/SELL",
      // createdAt:"",
      // remainingCash:
      // }
    ];
    console.log(result);
    let i = 0;
    while (i < result.length) {
      const parseData = JSON.parse(result[i].act_message_subtitle);
      if (result[i].act_type == "Execute") {
        let tempObj = {
          trade_number: i + 1,
          ticket_number: parseData.ticketNumber,
          stock_name: parseData.stock_name,
          type: "BUY",
          quantity: parseData.buyQuantity,
          price: convertToUnits(parseData.trade_execution_price).toFixed(2),
          account_value: parseFloat(
            parseInt(
              parseFloat(parseData.trade_execution_price) *
              parseInt(parseData.buyQuantity)
            ) + parseInt(parseData.lad_remaining_cash)
          ).toFixed(2),
          remaining_cash: parseInt(parseData.lad_remaining_cash).toFixed(2),
          total_stock_quantity: parseInt(parseData.buyQuantity),
          created_at: result[i].createdAt,
        };
        finalResult.push(tempObj);
      }
      if (result[i].act_type == "BUY Trade Execute") {
        let tempObj = {
          trade_number: i + 1,
          ticket_number: parseData.ticketNumber,
          stock_name: parseData.stock_name,
          type: "BUY",
          quantity: parseData.buyQuantity,
          price: parseInt(parseData.trade_execution_price).toFixed(2),
          account_value: parseFloat(
            parseInt(
              parseFloat(parseData.trade_execution_price) *
              parseInt(parseData.current_position_qty)
            ) + parseInt(parseData.lad_remaining_cash)
          ).toFixed(2),
          remaining_cash: parseInt(parseData.lad_remaining_cash).toFixed(2),
          total_stock_quantity: parseInt(parseData.current_position_qty),
          created_at: result[i].createdAt,
        };
        finalResult.push(tempObj);
      }
      if (result[i].act_type == "SELL Trade Execute") {
        let tempObj = {
          trade_number: i + 1,
          ticket_number: parseData.ticketNumber,
          stock_name: parseData.stock_name,
          type: "SELL",
          quantity: "-" + parseData.sellQuantity,
          price: parseInt(parseData.trade_execution_price).toFixed(2),
          account_value: parseFloat(
            parseInt(
              parseFloat(parseData.trade_execution_price) *
              parseInt(parseData.current_position_qty)
            ) + parseInt(parseData.lad_remaining_cash)
          ).toFixed(2),
          remaining_cash: parseInt(parseData.lad_remaining_cash).toFixed(2),
          total_stock_quantity: parseInt(parseData.current_position_qty),
          created_at: result[i].createdAt,
        };
        // console.log(tempObj ,tempObj.stockValue)
        finalResult.push(tempObj);
      }
      i++;
    }
    // console.log(finalResult)
    //  res.status(200).send({ message: "Success", status: true, data:finalResult })
    // console.log(output)
    const userDetails = await dd_registrations.findOne({
      where: { reg_id: parseInt(req.params.id) },
    });
    let userData = {};
    userData.email = userDetails.reg_email;
    userData.name = userDetails.reg_username;
    userData.message = processGrammarFixes(`A CSV document is attached containing user Activity records.
                Thank you for choosing our services. If you have any questions or require further assistance, please do
                not hesitate to contact us.`);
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
    // console.log(fileName ,selectedTemplate)
    console.log("finalResult", finalResult);

    if (finalResult.length == 0) {
      return errorResponse(res, 400, "No activity data found", {
        code: "NO_DATA_FOUND",
        description: "We could not find any activity data matching your request.",
        suggestion: "Please contact support for further assistance."
      });

    }
    nodemailer.nodemailer(
      finalResult,
      emailSubject,
      userData,
      fileName,
      selectedTemplate,
      otherAttachments
    );
    return res.status(200).send({
      status: true,
      message:
        "The activity CSV file has been generated and sent to your email.",
      success: {
        suggestion: "",
        description: "",
      },
    });
  } catch (err) {
    res.status(500).send({
      status: false,
      message: "Internal Server Error",
      error: {
        code: "SERVER_ERROR",
        description: "An unexpected error occurred on the server.",
        suggestion:
          "Please try again later or contact support if the issue persists.",
      },
      err: err.message,
    });
  }
};

const fetchAllActivityList = async (req, res) => {
  try {
    const userID = parseInt(req.params.id, 10);
    const tradingMode = req.current_trading_mode
    const sortType = req.query.sortType || "Date";
    const sortAs = req.query.sortAs || "ASC";

    // Fetch all user activities
    const allUserActivity = await dd_user_activity.findAll({
      where: { act_user_id: userID ,isDeleteUserActivity:false ,activity_trading_mode:tradingMode},
    });

    // Process results to parse subtitles and convert to plain objects
    const result = allUserActivity.map((ele) => {
      ele.dataValues.act_message_subtitle = JSON.parse(
        ele.dataValues.act_message_subtitle
      );
      return ele.dataValues;
    });

    // Sorting logic
    const sortMapping = {
      Date: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
      Stocks: (a, b) => a.act_message_title.localeCompare(b.act_message_title),
      Activity: (a, b) => a.act_type.localeCompare(b.act_type),
      Unit: (a, b) => {
        const buyQuantityA = a.act_message_subtitle.buyQuantity || 0;
        const sellQuantityA = a.act_message_subtitle.sellQuantity || 0;
        const totalQuantityA = Math.abs(buyQuantityA + -sellQuantityA);

        const buyQuantityB = b.act_message_subtitle.buyQuantity || 0;
        const sellQuantityB = b.act_message_subtitle.sellQuantity || 0;
        const totalQuantityB = Math.abs(buyQuantityB + -sellQuantityB);

        return totalQuantityA - totalQuantityB;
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

    result.sort(sortMapping[sortType] || sortMapping["Date"]);

    // Reverse the result if sortAs is DESC
    if (sortAs.toUpperCase() === "DESC") {
      result.reverse();
    }

    // Send success response
    return successResponse(res, 200, "Success", result);
  } catch (error) {
    console.error(error);
    // Ensure that response is sent only once
    if (!res.headersSent) {
      return errorResponse(res, 500, {
        message: "An unexpected error occurred.",
      });
    }
  }
};

module.exports = { fetchAllActivityList, downloadActivityCsv };


