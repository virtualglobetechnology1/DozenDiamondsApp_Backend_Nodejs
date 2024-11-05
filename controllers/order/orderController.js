
const { dd_orders } = require("../../models/order/orderModel")
const { errorResponse, successResponse } = require("../errorhandler/responseHandler")
const { convertToUnits } = require("../reuse/conversion")
const { getCurrentPrice } = require("../reuse/reusableMethods")

const fetchAllOpenOrder = async (req, res) => {
    try {
        const userId = convertToUnits(req.params.id)
        const tradingMode = req.current_trading_mode
        const orderList = await dd_orders.findAll({ where: { order_user_id: userId, order_status: "OPEN", order_trading_mode: tradingMode }, raw: true });
        // const orderFollowUp = await dd_orders.findAll({ where: { order_user_id: userId, order_status: "OPEN", order_trading_mode: tradingMode, order_type: "SELL", order_follow_up: "" }})

        for (let order of orderList) {
            //find current price and store in order object

            order.current_price = await getCurrentPrice(order.order_ticker_id, userId, tradingMode)
        }
        console.log()
        successResponse(res, 200, "Success", orderList)
    }
    catch (error) {
        console.log("fetchAllOrder", error)
        errorResponse(res, 500)
    }
}
const fetchAllClosedOrder = async (req, res) => {
    try {
        const userId = convertToUnits(req.params.id)
        const tradingMode = req.current_trading_mode
        const orderList = await dd_orders.findAll({ where: { order_user_id: userId, order_status: "CLOSED", order_trading_mode: tradingMode }, raw: true })

        for (let order of orderList) {
            //find current price and store in order object
            order.current_price = await getCurrentPrice(tickerId, userId, tradingMode)
        }

        successResponse(res, 200, "Success", orderList)
    }
    catch (error) {

        errorResponse(res, 500)
    }
}
const fetchAllCanceledOrder = async (req, res) => {
    try {
        const userId = convertToUnits(req.params.id)
        const tradingMode = req.current_trading_mode
        const orderList = await dd_orders.findAll({ where: { order_user_id: userId, order_status: "CANCELED", order_trading_mode: tradingMode }, raw: true })
        successResponse(res, 200, "Success", orderList)
    }
    catch (error) {

        errorResponse(res, 500)
    }
}
const downloadOrdersCsv = async (req, res) => {
    try {
        let result = [];
        let openOrderBuyList = await open_order_buy.findAll({
            where: { user_id: req.params.id, is_deleted: false },
            raw: true,
        });
        let openOrderSellList = await open_order_sell.findAll({
            where: { user_id: req.params.id, is_deleted: false },
            raw: true,
        });

        openOrderBuyList.map((ladderObject, index) => {
            ladderObject.order_type = "BUY";
            ladderObject.time =
                ladderObject.createdAt.getUTCHours() * 3600 +
                ladderObject.createdAt.getUTCMinutes() * 60 +
                ladderObject.createdAt.getUTCSeconds();
            result.push(ladderObject);
        });
        openOrderSellList.map((ladderObject, index) => {
            ladderObject.order_type = "SELL";
            ladderObject.time =
                ladderObject.createdAt.getUTCHours() * 3600 +
                ladderObject.createdAt.getUTCMinutes() * 60 +
                ladderObject.createdAt.getUTCSeconds();
            result.push(ladderObject);
        });

        function compareByTimeDesc(obj1, obj2) {
            const time1 = new Date(obj1.createdAt);
            const time2 = new Date(obj2.createdAt);
            return time2 - time1;
        }
        let temp = result.sort(compareByTimeDesc);

        console.log(temp);

        if (temp.length == 0) {
            return res.status(400).send({
                status: false,
                message: "Bad Request",
                error: {
                    description: "No open orders found.",
                    suggestion:
                        "Please ensure that you have open orders before making this request.",
                },
            });
        }
        let filterOpenOrders = [];
        for (let ladderObject of temp) {
            let tempObj = {};

            if (ladderObject.order_type == "BUY") {
                let tickerId = await dd_ticker_list.findOne({
                    where: { ticker: ladderObject.opo_buy_stock_name },
                    raw: true,
                });
                let currentPrice = await dd_selected_stocks.findOne({
                    where: {
                        ss_stocks: tickerId.ticker_id,
                        ss_reg_id: parseInt(ladderObject.user_id),
                    },
                    raw: true,
                });

                tempObj.ticket_number = ladderObject.opo_buy_ticket_num;
                tempObj.stock_name = ladderObject.opo_buy_stock_name;
                tempObj.ladder_name = ladderObject.opo_buy_ladder_name;
                tempObj.order_type = ladderObject.order_type;
                tempObj.order_Execution_price = ladderObject.opo_buy_entry;
                tempObj.current_price = currentPrice.drf_stock_current_price;
                tempObj.order_cost_return =
                    "-" + ladderObject.opo_cash_gain_after_order;
                tempObj.cash_after_order = ladderObject.opo_buy_remaining_cash;
            }
            if (ladderObject.order_type == "SELL") {
                let tickerId = await dd_ticker_list.findOne({
                    where: { ticker: ladderObject.opo_sell_stock_name },
                    raw: true,
                });
                let currentPrice = await dd_selected_stocks.findOne({
                    where: {
                        ss_stocks: tickerId.ticker_id,
                        ss_reg_id: parseInt(ladderObject.user_id),
                    },
                    raw: true,
                });

                tempObj.ticket_number = ladderObject.opo_sell_ticket_num;
                tempObj.stock_name = ladderObject.opo_sell_stock_name;
                tempObj.ladder_name = ladderObject.opo_sell_lad_name;
                tempObj.order_type = ladderObject.order_type;
                tempObj.order_Execution_price = ladderObject.opo_sell_entry;
                tempObj.current_price = currentPrice.ss_simulated_price;
                tempObj.order_cost_return = ladderObject.opo_cash_gain_after_order;
                tempObj.cash_after_order = ladderObject.opo_sell_remaining_cash;
            }

            filterOpenOrders.push(tempObj);
        }

        console.log(filterOpenOrders);

        const userDetails = await dd_registrations.findOne({
            where: { reg_id: parseInt(req.params.id) },
            raw: true,
        });
        let userData = {};
        userData.email = userDetails.reg_email;
        userData.name = userDetails.reg_username;
        userData.message = `A CSV document is attached containing user open order records.
                Thank you for choosing our services. If you have any questions or require further assistance, please do
                not hesitate to contact us.`;

        const otherAttachments = [
            {
                filename: "csvLogo.png",
                path: global.__basedir + "/assets/csvLogo.png",
                cid: "csvLogo@123",
            },
        ];
        let emailSubject = "User-Open-Order-CSV";
        let fileName = `${userDetails.reg_username}-Open-Order`;
        let sladderObjectctedTemplate = "analytics";

        nodemailer.nodemailer(
            filterOpenOrders,
            emailSubject,
            userData,
            fileName,
            sladderObjectctedTemplate,
            otherAttachments
        );
        return res.status(200).send({
            message:
                "The open-order CSV file has been generated and sent to your email.",
            success: {
                description:
                    "The CSV file containing your requested open-order data has been successfully created and emailed to you.",
                suggestion:
                    "Please check your email to download and review the CSV file. Ensure to verify the open-order data for accuracy and completeness. Use this data as needed for your analysis or records.",
            },
            status: true,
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
}
module.exports = { fetchAllClosedOrder, fetchAllOpenOrder, fetchAllCanceledOrder, downloadOrdersCsv }