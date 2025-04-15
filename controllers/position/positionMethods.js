const { dd_ladders_implementation } = require("../../models/ladder/ladderModels")
const { dd_orders } = require("../../models/order/orderModel")
const { dd_positions } = require("../../models/position/positionModels")
const { dd_trades } = require("../../models/trade/tradeModels")
const { errorResponse, InternalServerError } = require("../errorhandler/responseHandler")
const { convertToCurrency } = require("../reuse/conversion")
const { updateLadderRelationParameters } = require("../ladder/ladderUpdateMethods")
const { updateOrderRelationParameters } = require("../order/orderUpdateMethods")


const { updateOrdersTradeRelationParameters } = require("../orderTrade/orderTradeMethods")
const { dd_recent_run } = require("../../models/recentRun/recentRunModel")
const { dd_user_configurations } = require("../../util/associations")
const { create_user_activity } = require("../activity/activityMethods")
const nodemailer = require("nodemailer");
const AWS = require("aws-sdk");
// const MAX_RESPONSE_SIZE = 1000;
AWS.config.update({
    accessKeyId: "AKIA5J2VLKDRGVCIKD3V",
    secretAccessKey: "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",
    region: "ap-south-1",
});


const sendEmailToContact = async (data, emailSubject, selectedTemplate = "", attachment = []) => {
    try {
        console.log(data, "data");

        const transporter = nodemailer.createTransport({
            SES: new AWS.SES({
                apiVersion: "2010-12-01"
            })
        });

        let emailHtmlContent = "";

        // If sending a custom message (e.g. from mismatch alert per position)
        if (data.message) {
            emailHtmlContent = `
                <!DOCTYPE html>
                <html>
                <head>
                    <style>
                        p { font-size: 16px; line-height: 1.6; }
                        .alert { color: red; font-weight: bold; }
                    </style>
                </head>
                <body>
                    <h2 class="alert">🚨 Cash Gain Mismatch Alert</h2>
                    <p>${data.message.replace(/\n/g, "<br>")}</p>
                    <p>Please investigate this discrepancy.</p>
                </body>
                </html>
            `;
        }

        // If sending bulk mismatches with table
        else if (data.mismatches && Array.isArray(data.mismatches)) {
            const tableRows = data.mismatches.map((m) => `
                <tr>
                    <td>${m.user_id}</td>
                    <td>${m.username || "N/A"}</td>
                    <td>${m.postn_id}</td>
                    <td>${m.lad_ticker}</td>
                    <td>${m.lad_exchange}</td>
                    <td>${m.ladder_cash_gain}</td>
                    <td>${m.position_cash_gain}</td>
                </tr>
            `).join("");

            emailHtmlContent = `
                <!DOCTYPE html>
                <html>
                <head>
                    <style>
                        table {
                            border-collapse: collapse;
                            width: 100%;
                        }
                        th, td {
                            border: 1px solid #ddd;
                            padding: 8px;
                        }
                        th {
                            background-color: #f44336;
                            color: white;
                        }
                    </style>
                </head>
                <body>
                    <h2 style="color: red;">Cash Gain Mismatch Alert</h2>
                    <p>The following mismatches were found between <strong>position cash gains</strong> and <strong>ladder cash gains</strong>:</p>
                    <table>
                        <thead>
                            <tr>
                                <th>User ID</th>
                                <th>Username</th>
                                <th>Position ID</th>
                                <th>Ticker</th>
                                <th>Exchange</th>
                                <th>Ladder Cash Gain</th>
                                <th>Position Cash Gain</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${tableRows}
                        </tbody>
                    </table>
                    <p>Please investigate these discrepancies.</p>
                </body>
                </html>
            `;
        }

        const mailOptions = {
            from: "social.media@dozendiamonds.com",
            to: ["chaitanya.lichade@dozendiamonds.com"], // add others if needed
            subject: emailSubject,
            html: emailHtmlContent,
            attachments: attachment || []
        };

        const info = await transporter.sendMail(mailOptions);
        console.log("✅ Email sent:", info.response);
    } catch (err) {
        console.error("❌ Error sending email:", err);
    }
};


const getPositionValueRequiredParameterList = async (userId) => {

    try {
        const tradingMode = await dd_user_configurations.findOne({ attributes: ["trading_mode"], where: { reg_id: userId }, raw: true })
        const AllRequiredPositionValueParameterList = await dd_positions.findAll({ attributes: ['postn_id', "postn_total_quantity", "postn_ticker", "postn_ticker_id", "postn_user_id", "postn_cash_left"], where: { postn_user_id: userId, postn_position_status: "OPEN", isDeletedPosition: false, postn_trading_mode: tradingMode.trading_mode }, raw: true })

        return AllRequiredPositionValueParameterList
    } catch (error) {
        console.log("error", error)
        return { status: false, error: error }
    }
}

const createOrUpdatePosition = async (cashGain, orderUnits, realizedProfit, extraCashGenerated, orderDetails, unsoldStockCashGain, res) => {
    try {
        //find  closed order
        // const closedOrderDetails = await dd_orders.findOne({ where: { order_id: orderId, order_status: "CLOSED", order_trading_mode: tradingMode }, raw: true })
        //check is position exist for ticker
        const checkTickerPositionExist = await dd_positions.findOne({ where: { postn_ticker_id: orderDetails.order_ticker_id, postn_user_id: orderDetails.order_user_id, postn_trading_mode: orderDetails.order_trading_mode, postn_position_status: "OPEN", isDeletedPosition: false } })
        console.log("checkTickerPositionExist", checkTickerPositionExist);
        const ladderDetails = await dd_ladders_implementation.findByPk(orderDetails.order_ladder_id);

        if (checkTickerPositionExist == null) {
            //  sum of lad_cash_allocated 
            const totalCashAllocated = convertToCurrency(ladderDetails.lad_cash_allocated || 0); // Use parseFloat to handle numeric
            const totalCashNeeded = convertToCurrency(ladderDetails.lad_cash_needed || 0); // Use parseFloat to handle numeric values
            const totalExtraCashGenerated = extraCashGenerated; // Use parseFloat to handle numeric ;
            const positionAvgPurchasePrice = (cashGain / orderUnits);
            //create position in db

            const recentRun = await dd_recent_run.findOne({ where: { user_id: orderDetails.order_user_id, trading_mode: orderDetails.order_trading_mode } })

            const postionObject = {
                postn_total_quantity: orderUnits,
                postn_ticker: ladderDetails.lad_ticker,
                postn_user_id: orderDetails.order_user_id,
                postn_position_status: 'OPEN',
                postn_exchange: orderDetails.order_exchange,
                postn_trading_mode: orderDetails.order_trading_mode,
                postn_cash_allocated: totalCashAllocated,
                postn_average_purchase_price: positionAvgPurchasePrice,
                postn_automated: 1,
                postn_cash_gain: cashGain,
                postn_realized_profit: realizedProfit,
                postn_ticker_id: orderDetails.order_ticker_id,
                postn_cash_left: 0,
                postn_number_of_ladders: 0,
                postn_cash_needed: totalCashNeeded,
                postn_extra_cash_generated: totalExtraCashGenerated,
                postn_unsold_stock_cash_gain: cashGain,
                recent_run: recentRun?.dataValues?.recent_run_id

            };
            const positionDetails = await dd_positions.create(postionObject)

            await create_user_activity(
                `Position created for ladder ${ladderDetails.lad_id}`,
                postionObject.postn_user_id,
                ladderDetails.lad_id,
                {},
                "Position created",
                1,
                null,
                res
            );

            console.log("positionDetails", positionDetails.dataValues)

            //update position id in realation paramerts
            await updateLadderRelationParameters(orderDetails.order_ladder_id, null, positionDetails.postn_id, res)
            await updateOrdersTradeRelationParameters(orderDetails.order_id, null, null, positionDetails.postn_id, res)
            await updateOrderRelationParameters(orderDetails.order_id, positionDetails.postn_id, res)

            return positionDetails.dataValues
            // await updateTradeRelationParmerters()
        }
        else {
            console.log("else postion")

            const positionDetails = await dd_positions.findOne({ where: { postn_user_id: orderDetails.order_user_id, postn_position_status: "OPEN", postn_ticker_id: orderDetails.order_ticker_id, postn_trading_mode: orderDetails.order_trading_mode, isDeletedPosition: false }, raw: true });
            //update the position quantity , cash-gain , realized profit , extraCashGenerated
            const newPositionQty = checkTickerPositionExist.postn_total_quantity + orderUnits
            const newCashGain = convertToCurrency(checkTickerPositionExist.postn_cash_gain) + cashGain;
            const newRealizedProfit = convertToCurrency(checkTickerPositionExist.postn_realized_profit) + realizedProfit;
            const newExtraCashGenerated = convertToCurrency(checkTickerPositionExist.postn_extra_cash_generated) + extraCashGenerated;
            const newUnsoldStocksCashGain = convertToCurrency(checkTickerPositionExist.postn_unsold_stock_cash_gain) + unsoldStockCashGain;

            await dd_positions.update({ postn_total_quantity: newPositionQty, postn_cash_gain: newCashGain, postn_realized_profit: newRealizedProfit, postn_extra_cash_generated: newExtraCashGenerated, postn_unsold_stock_cash_gain: newUnsoldStocksCashGain }, { where: { postn_user_id: orderDetails.order_user_id, postn_position_status: "OPEN", postn_ticker_id: orderDetails.order_ticker_id, postn_trading_mode: orderDetails.order_trading_mode, isDeletedPosition: false } })

            const positonFetch = await dd_positions.findOne({
                where: {
                    postn_user_id: orderDetails.order_user_id,
                    postn_ticker_id: orderDetails.order_ticker_id,
                    postn_trading_mode: orderDetails.order_trading_mode,
                    isDeletedPosition: false
                },
                raw: true
            });

            if (!positonFetch) {
                throw new Error("Position not found.");
            }

            const ladderList = await dd_ladders_implementation.findAll({
                where: {
                    lad_position_id: positonFetch.postn_id,
                    isDeleteLadImp: false
                },
                attributes: ["lad_id", "lad_user_id", "lad_cash_gain"],
                raw: true
            });

            // console.log("ladderList", ladderList)

            const totalLadderCashGain = ladderList.reduce((acc, item) => acc + parseFloat(item.lad_cash_gain || 0), 0);
            let totalOrderCashGain = 0;
            for (const ladder of ladderList) {
                const latestOrder = await dd_orders.findOne({
                    where: {
                        order_ladder_id: ladder.lad_id,
                        order_status: "CLOSED",
                        isDeletedOrders: false
                    },
                    attributes: ["order_id", "order_user_id", "cumulative_cash_gain"],
                    order: [["order_id", "DESC"]],
                    raw: true
                });

                if (latestOrder) {
                    totalOrderCashGain += parseFloat(latestOrder.cumulative_cash_gain || 0);
                }
            }
            const positionCashGain = parseFloat(positonFetch.postn_cash_gain || 0);

            const allMatch =
                totalLadderCashGain === totalOrderCashGain &&
                totalLadderCashGain === positionCashGain;
            console.log("totalLadderCashGain", totalLadderCashGain, "totalOrderCashGain", totalOrderCashGain, "positionCashGain", positionCashGain, "allMatch", allMatch)
            if (!allMatch) {
                console.warn("🚨 Cash gain mismatch detected!");

                // Construct mismatch message
                const message = `
    🔔 *Cash Gain Mismatch Detected for a User!*

    *Position ID:* ${positonFetch.postn_id}
    *User ID:* ${orderDetails.order_user_id}
    *Ticker ID:* ${orderDetails.order_ticker_id}
    *Trading Mode:* ${orderDetails.order_trading_mode}

    - 🧮 *Ladder Cash Gain:* ${totalLadderCashGain}
    - 💵 *Order Cumulative Cash Gain (latest):* ${totalOrderCashGain}
    - 📊 *Position Cash Gain:* ${positionCashGain}

    Please investigate this inconsistency.
  `;

                await sendEmailToContact({
                    message: message,
                    fileName: "",         // Optional, can attach CSV or log file if needed
                    filePath: ""          // Optional
                }, "🚨 Cash Gain Mismatch Alert - User Position");
            }


            await create_user_activity(
                `Position updated for ladder ${ladderDetails.lad_id}`,
                orderDetails.order_user_id,
                ladderDetails.lad_id,
                {},
                "Update Position",
                1,
                null,
                res
            );
            return positionDetails
        }
    } catch (error) {
        console.log("error", error)
        return errorResponse(
            res,
            new InternalServerError(
                error.message,
                500,
                "An unexpected error occurred while creating/updating position."
            ),
            req.url
        );
    }
}


module.exports = { createOrUpdatePosition, getPositionValueRequiredParameterList }