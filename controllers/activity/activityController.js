const { dd_user_activity } = require("../../models/Activity/activityModel")
const { errorResponse, successResponse } = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../../controllers/reuse/conversion");

const { dd_registrations } = require("../../util/associations.js");
const { emailService } = require("../../helpers/emailHelper");
const { currentTime } = require("../../helpers/moment");
const { compareSync } = require("bcrypt");
const { error } = require("winston");
const { Op } = require("sequelize");


const downloadActivityCsv= async (req, res) => {
    // let data= req.params
    try {
      //find all activity of user
      const userID = parseInt(req.params.id);
      const result = await dd_user_activity.findAll({
        where: {
          [Op.and]: [
            { user_id: userID },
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
            price: parseInt(parseData.trade_execution_price).toFixed(2),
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
      // console.log(fileName ,selectedTemplate)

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
        message: "The activity CSV file has been generated and sent to your email.",
        success: {
          suggestion: "",
          description: ""
        }
      });
    } catch (err) {
      res
        .status(500)
        .send({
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
        let userID = convertToUnits(req.params.id);
        let allUserActivity = await dd_user_activity.findAll({ where: { act_user_id: userID } })

        let result = allUserActivity.map((ele, index) => {
            //console.log(ele.dataValues)
            //manupilacting utc time as per indian region
            ele.dataValues.act_message_subtitle = JSON.parse(
                ele.dataValues.act_message_subtitle
            );
            if (ele.dataValues.act_message_subtitle.step_size) {
                ele.dataValues.act_message_subtitle.step_size = parseFloat(
                    ele.dataValues.act_message_subtitle.step_size
                ).toFixed(2);
            }
            // ele.dataValues.createdAt= addTimeInUtc(ele.dataValues.createdAt)
            // ele.dataValues.updatedAt= addTimeInUtc(ele.dataValues.updatedAt)
            return ele.dataValues;
        });

        return successResponse(res, 200, "Success", allUserActivity)
    } catch (error) {

        return errorResponse(res, 500, error)
    }
}

module.exports = { fetchAllActivityList,downloadActivityCsv }