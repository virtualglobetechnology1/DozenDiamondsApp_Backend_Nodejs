const { dd_ladders_implementation } = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { dd_positions } = require("../../models/position/positionModels");
const { InternalServerError } = require("../errorhandler/responseHandler");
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
// const updateOrderRelationParameters = async (orderId, positionId, res) => {
//     try {
//         console.log(orderId, positionId)
//         const updateData = {};

//         if (positionId !== null && positionId !== undefined) {
//             updateData.order_position_id = positionId;
//         }

//         //find order cash gain
//         // const orderDetails = await dd_orders.findOne({ where: { order_id: orderId }, raw: true })
//         // const newOrderRealizeProfit = orderDetails.order_realized_profit + orderRealizedProfit
//         // const newOrderExtraCashGenerated = orderDetails.order_extra_cash_generated + orderExtraCashGenerated
//         //update

//         const isOrderRelationParameters = await dd_orders.update(updateData, { where: { order_id: orderId } })
//         console.log('isOrderRelationParameters', isOrderRelationParameters)
//     } catch (error) {
//         console.log("error", error)
//         return errorResponse(
//             res,
//             new InternalServerError(
//                 error.message,
//                 500,
//                 "An unexpected error occurred while updating order relation parameters in Trading Mode."
//             ),
//             req.url
//         );
//     }
// }


// const checkOrderStatusParameter = async (orderId) => {
//     try {
//         const orderDetails = await dd_orders.findOne({ attributes: ["order_ladder_id", "order_user_id", "order_ticker_id", "order_trading_mode"], where: { where: { order_id: orderId, isDeletedOrders: false }, raw: true } });
//         const ladderDetailsList = await dd_ladders_implementation.findAll({
//             attributes: ["lad_id", "lad_ticker_id", "lad_current_quantity"],
//             where: {
//                 lad_id: orderDetails.order_ladder_id,
//                 isDeleteLadImp: false,
//             },
//             raw: true,
//         });
//         for (const ladder of ladderDetailsList) {
//             const latestClosedOrder = await dd_orders.findOne({
//                 attributes: ["order_lad_current_quantity"],
//                 where: {
//                     order_ladder_id: ladder.lad_id,
//                     order_status: "CLOSED",
//                     isDeletedOrders: false,
//                 },
//                 order: [["order_id", "DESC"]],
//                 raw: true,
//             });

//             const positionDetails = await dd_positions.findOne({
//                 where: {
//                     postn_ticker_id: ladder.lad_ticker_id,
//                     postn_user_id: orderDetails.order_user_id,
//                     isDeletedPosition: false,
//                 },
//                 raw: true,
//             });

//             const sumQty =
//                 Number(ladder.lad_current_quantity || 0) +
//                 Number(latestClosedOrder?.order_lad_current_quantity || 0);
//             const positionQty = Number(positionDetails?.postn_total_quantity || 0);

//             console.log("Ladder ID:", ladder.lad_id);
//             console.log("sumQty", sumQty);
//             console.log("positionQty", positionQty);

//             if (sumQty !== positionQty) {
//                 console.warn("🚨 Quantity mismatch detected!");

//                 const message = ` 🔔 Quantity Mismatch Detected

//                 📌 Details: • Position ID: ${positionDetails[0]?.postn_id} • User ID: ${orderDetails.order_user_id} • Ticker ID: ${orderDetails.order_ticker_id} • Trading Mode: ${orderDetails.order_trading_mode}

//                 📊 Discrepancies: • Ladder Current Quantity: ${ladder?.lad_current_quantity} • Latest Order Quantity: ${latestClosedOrder?.order_lad_current_quantity} • Total (Ladder + Order): ${sumQty} • Position Quantity: ${positionQty}

//                 Please investigate this inconsistency. `;

//                 await sendEmailToContact({ message, fileName: "", })
//             }
//         }
//     } catch (error) {
//         throw error
//     }
// }

const checkOrderRealizedProfit = async (orderId) => {
    try {
        const orderDetails = await dd_orders.findOne({
            attributes: ["order_ladder_id", "order_user_id", "order_ticker_id", "order_trading_mode", "order_position_id"],
            where: { order_id: orderId, isDeletedOrders: false },
            raw: true,
        });

        if (!orderDetails) return;

        const laddersList = await dd_ladders_implementation.findAll({
            attributes: ["lad_id", "lad_realized_profit", "lad_position_id"],
            where: {
                lad_position_id: orderDetails.order_position_id,
                isDeleteLadImp: false,
            },
            raw: true,
        });

        if (!laddersList.length) return;

        const totalLadderRealizedProfit = laddersList.reduce((sum, lad) => {
            return sum + parseFloat(lad.lad_realized_profit || 0.0);
        }, 0);

        const positionId = laddersList[0].lad_position_id;

        const positionDetails = await dd_positions.findOne({
            attributes: ["postn_id", "postn_realized_profit"],
            where: {
                postn_id: positionId,
                isDeletedPosition: false,
            },
            raw: true,
        });

        console.log("positionDetails", positionDetails);


        const ladderIds = laddersList.map(lad => lad.lad_id);

        const orderRealizedProfitList = await dd_orders.findAll({
            attributes: ["order_realized_profit"],
            where: {
                order_ladder_id: ladderIds,
                order_status: "CLOSED",
                isDeletedOrders: false,
            },
            raw: true,
        });

        const totalOrderRealizedProfit = orderRealizedProfitList.reduce((sum, order) => {
            return sum + parseFloat(order.order_realized_profit || 0.0);
        }, 0);
        const areEqual = (a, b) => Math.abs(a - b) < 0.0001;
        if (
            !areEqual(totalLadderRealizedProfit, totalOrderRealizedProfit) ||
            !areEqual(totalLadderRealizedProfit, Number(positionDetails?.postn_realized_profit)) ||
            !areEqual(totalOrderRealizedProfit, Number(positionDetails?.postn_realized_profit))
        ) {
            const message = `🔔 Realized Profit Mismatch Detected

📌 Details:
• Position ID: ${positionDetails?.postn_id}
• User ID: ${orderDetails.order_user_id}
• Ticker ID: ${orderDetails.order_ticker_id}
• Trading Mode: ${orderDetails.order_trading_mode}

📊 Discrepancies:
• Ladder Realized Profit (Sum): ${totalLadderRealizedProfit}
• Total Order Realized Profit (Sum): ${totalOrderRealizedProfit}
• Position Realized Profit: ${positionDetails?.postn_realized_profit}

Please investigate this inconsistency.`;

            await sendEmailToContact({ message, fileName: "" });
        }

    } catch (error) {
        console.error("Error in checkOrderRealizedProfit:", error);
        throw error;
    }
};


const checkOrderStatusCashLeft = async (orderId) => {
    try {
        const orderDetails = await dd_orders.findOne({
            attributes: ["order_ladder_id", "order_user_id", "order_ticker_id", "order_trading_mode", "order_position_id"],
            where: { order_id: orderId, isDeletedOrders: false },
            raw: true,
        });

        if (!orderDetails) return;

        const laddersList = await dd_ladders_implementation.findAll({
            attributes: ["lad_id", "lad_cash_left", "lad_position_id"],
            where: {
                lad_position_id: orderDetails.order_position_id,
                isDeleteLadImp: false,
            },
            raw: true,
        });

        if (!laddersList.length) return;
        console.log(laddersList, "laddersList");

        const totalLadderCashLeft = laddersList.reduce((sum, lad) => {
            return sum + parseFloat(lad.lad_cash_left || 0.0);
        }, 0);

        const positionId = laddersList[0].lad_position_id;

        const positionDetails = await dd_positions.findOne({
            attributes: ["postn_id", "postn_cash_left"],
            where: {
                postn_id: positionId,
                isDeletedPosition: false,
            },
            raw: true,
        });

        console.log("positionDetails", positionDetails);


        const ladderIds = laddersList.map(lad => lad.lad_id);

        const orderCashLeftList = await dd_orders.findAll({
            attributes: ["order_lad_cash_left"],
            where: {
                order_ladder_id: ladderIds,
                order_status: "CLOSED",
                isDeletedOrders: false,
            },
            raw: true,
        });

        console.log("orderCashLeftList", orderCashLeftList);


        const totalOrderCashLeft = orderCashLeftList.reduce((sum, order) => {
            return sum + parseFloat(order.order_lad_cash_left || 0.0);
        }, 0);

        console.log("totalLadderCashLeft", totalLadderCashLeft, totalOrderCashLeft, positionDetails?.postn_cash_left, typeof totalLadderCashLeft, typeof totalOrderCashLeft, typeof positionDetails?.postn_cash_left)
        const areEqual = (a, b) => Math.abs(a - b) < 0.0001;
        if (
            !areEqual(totalLadderCashLeft, totalOrderCashLeft) ||
            !areEqual(totalLadderCashLeft, Number(positionDetails?.postn_cash_left)) ||
            !areEqual(totalOrderCashLeft, Number(positionDetails?.postn_cash_left))
        ) {
            const message = `🔔 Cash Left Mismatch Detected

            📌 Details:
            • Position ID: ${positionDetails?.postn_id}
            • User ID: ${orderDetails.order_user_id}
            • Ticker ID: ${orderDetails.order_ticker_id}
            • Trading Mode: ${orderDetails.order_trading_mode}
            
            📊 Discrepancies:
            • Ladder Cash Left (Sum): ${totalLadderCashLeft}
            • Total Order Cash Left (Sum): ${totalOrderCashLeft}
            • Position Cash Left: ${positionDetails?.postn_cash_left}
            
            Please investigate this inconsistency.`;


            await sendEmailToContact({ message, fileName: "" });
        }
    } catch (error) {
        console.error("Error in checkOrderCashLeft:", error);
        throw error;
    }

};

const checkOrderStatusCashNeeded = async (orderId) => {
    try {
        const orderDetails = await dd_orders.findOne({
            attributes: ["order_ladder_id", "order_user_id", "order_ticker_id", "order_trading_mode", "order_position_id"],
            where: { order_id: orderId, isDeletedOrders: false },
            raw: true,
        });

        if (!orderDetails) return;

        const laddersList = await dd_ladders_implementation.findAll({
            attributes: ["lad_id", "lad_cash_needed", "lad_position_id"],
            where: {
                lad_position_id: orderDetails.order_position_id,
                isDeleteLadImp: false,
            },
            raw: true,
        });

        if (!laddersList.length) return;

        const totalLadderCashNeeded = laddersList.reduce((sum, lad) => {
            return sum + parseFloat(lad.lad_cash_needed || 0.0);
        }, 0);

        const positionId = laddersList[0].lad_position_id;

        const positionDetails = await dd_positions.findOne({
            attributes: ["postn_id", "postn_cash_needed"],
            where: {
                postn_id: positionId,
                isDeletedPosition: false,
            },
            raw: true,
        });

        console.log("positionDetails", positionDetails);


        const ladderIds = laddersList.map(lad => lad.lad_id);

        const orderCashNeedList = await dd_orders.findAll({
            attributes: ["order_lad_cash_needed"],
            where: {
                order_ladder_id: ladderIds,
                order_status: "CLOSED",
                isDeletedOrders: false,
            },
            raw: true,
        });

        const totalOrderCashNeeded = orderCashNeedList.reduce((sum, order) => {
            return sum + parseFloat(order.order_lad_cash_needed || 0.0);
        }, 0);

        console.log("totalLadderCashLeft", totalLadderCashNeeded, totalOrderCashNeeded, positionDetails?.postn_cash_needed, typeof totalLadderCashNeeded, typeof totalOrderCashNeeded, typeof positionDetails?.postn_cash_needed)
        const areEqual = (a, b) => Math.abs(a - b) < 0.0001;

        if (
            !areEqual(totalLadderCashNeeded, totalOrderCashNeeded) ||
            !areEqual(totalLadderCashNeeded, Number(positionDetails?.postn_cash_needed)) ||
            !areEqual(totalOrderCashNeeded, Number(positionDetails?.postn_cash_needed))
        ) {
            const message = `🔔 Cash Needed Mismatch Detected

            📌 Details:
            • Position ID: ${positionDetails?.postn_id}
            • User ID: ${orderDetails.order_user_id}
            • Ticker ID: ${orderDetails.order_ticker_id}
            • Trading Mode: ${orderDetails.order_trading_mode}
            
            📊 Discrepancies:
            • Ladder Cash Needed (Sum): ${totalLadderCashNeeded}
            • Total Order Cash Needed (Sum): ${totalOrderCashNeeded}
            • Position Cash Needed: ${positionDetails?.postn_cash_needed}
            
            Please investigate this inconsistency.`;

            await sendEmailToContact({ message, fileName: "" });
        }

    } catch (error) {
        console.error("Error in checkOrderCashLeft:", error);
        throw error;
    }
}

// const checkOrderStatusUnsoldCashGain = async (orderId) => {
//     try {
//         const orderDetails = await dd_orders.findOne({
//             attributes: ["order_ladder_id", "order_user_id", "order_ticker_id", "order_trading_mode", "order_position_id"],
//             where: { order_id: orderId, isDeletedOrders: false },
//             raw: true,
//         });

//         if (!orderDetails) return;

//         const laddersList = await dd_ladders_implementation.findAll({
//             attributes: ["lad_id", "lad_unsold_stock_cash_gain", "lad_position_id"],
//             where: {
//                 lad_position_id: orderDetails.order_position_id,
//                 isDeleteLadImp: false,
//             },
//             raw: true,
//         });

//         if (!laddersList.length) return;

//         const totalLadderUnsoldCashGain = laddersList.reduce((sum, lad) => {
//             return sum + parseFloat(lad.lad_unsold_stock_cash_gain || 0.0);
//         }, 0);

//         const positionId = laddersList[0].lad_position_id;

//         const positionDetails = await dd_positions.findOne({
//             attributes: ["postn_id", "postn_unsold_stock_cash_gain"],
//             where: {
//                 postn_id: positionId,
//                 isDeletedPosition: false,
//             },
//             raw: true,
//         });

//         console.log("positionDetails", positionDetails);


//         const ladderIds = laddersList.map(lad => lad.lad_id);

//         const orderUnsoldCashGain = await dd_orders.findAll({
//             attributes: ["order_lad_unsold_stocks_cash_gain"],
//             where: {
//                 order_ladder_id: ladderIds,
//                 order_status: "CLOSED",
//                 isDeletedOrders: false,
//             },
//             raw: true,
//         });

//         const totalOrderUnsoldCashGain = orderUnsoldCashGain.reduce((sum, order) => {
//             return sum + parseFloat(order.order_lad_unsold_stocks_cash_gain || 0.0);
//         }, 0);

//         console.log("totalLadderCashLeft", totalLadderUnsoldCashGain, totalOrderUnsoldCashGain, positionDetails?.postn_unsold_stock_cash_gain, typeof totalLadderUnsoldCashGain, typeof totalOrderUnsoldCashGain, typeof positionDetails?.postn_unsold_stock_cash_gain)
//         const areEqual = (a, b) => Math.abs(a - b) < 0.0001;

//         if (
//             !areEqual(totalLadderUnsoldCashGain, totalOrderUnsoldCashGain) ||
//             !areEqual(totalLadderUnsoldCashGain, Number(positionDetails?.postn_unsold_stock_cash_gain)) ||
//             !areEqual(totalOrderUnsoldCashGain, Number(positionDetails?.postn_unsold_stock_cash_gain))
//         ) {
//             const message = `🔔 Unsold Stock Cash Gain Mismatch Detected

//             📌 Details:
//             • Position ID: ${positionDetails?.postn_id}
//             • User ID: ${orderDetails.order_user_id}
//             • Ticker ID: ${orderDetails.order_ticker_id}
//             • Trading Mode: ${orderDetails.order_trading_mode}
            
//             📊 Discrepancies:
//             • Ladder Unsold Stock Cash Gain (Sum): ${totalLadderUnsoldCashGain}
//             • Total Order Unsold Stock Cash Gain (Sum): ${totalOrderUnsoldCashGain}
//             • Position Unsold Stock Cash Gain: ${positionDetails?.postn_unsold_stock_cash_gain}
            
//             Please investigate this inconsistency.`;

//             await sendEmailToContact({ message, fileName: "" });
//         }

//     } catch (error) {
//         console.error("Error in checkOrderCashLeft:", error);
//         throw error;
//     }
// }


const checkOrderStatusExtraaCashGenerated = async(orderId) => {
    try {
        const orderDetails = await dd_orders.findOne({
            attributes: ["order_ladder_id", "order_user_id", "order_ticker_id", "order_trading_mode", "order_position_id"],
            where: { order_id: orderId, isDeletedOrders: false },
            raw: true,
        });

        if (!orderDetails) return;

        const laddersList = await dd_ladders_implementation.findAll({
            attributes: ["lad_id", "lad_extra_cash_generated", "lad_position_id"],
            where: {
                lad_position_id: orderDetails.order_position_id,
                isDeleteLadImp: false,
            },
            raw: true,
        });

        if (!laddersList.length) return;

        const totalLadderCashNeeded = laddersList.reduce((sum, lad) => {
            return sum + parseFloat(lad.lad_extra_cash_generated || 0.0);
        }, 0);

        const positionId = laddersList[0].lad_position_id;

        const positionDetails = await dd_positions.findOne({
            attributes: ["postn_id", "postn_extra_cash_generated"],
            where: {
                postn_id: positionId,
                isDeletedPosition: false,
            },
            raw: true,
        });

        console.log("positionDetails", positionDetails);


        const ladderIds = laddersList.map(lad => lad.lad_id);

        const orderCashNeedList = await dd_orders.findAll({
            attributes: ["order_extra_cash_generated"],
            where: {
                order_ladder_id: ladderIds,
                order_status: "CLOSED",
                isDeletedOrders: false,
            },
            raw: true,
        });

        const totalOrderCashNeeded = orderCashNeedList.reduce((sum, order) => {
            return sum + parseFloat(order.order_extra_cash_generated || 0.0);
        }, 0);

        console.log("totalLadderCashLeft", totalLadderCashNeeded, totalOrderCashNeeded, positionDetails?.postn_extra_cash_generated, typeof totalLadderCashNeeded, typeof totalOrderCashNeeded, typeof positionDetails?.postn_extra_cash_generated)
        const areEqual = (a, b) => Math.abs(a - b) < 0.0001;

        if (
            !areEqual(totalLadderCashNeeded, totalOrderCashNeeded) ||
            !areEqual(totalLadderCashNeeded, Number(positionDetails?.postn_extra_cash_generated)) ||
            !areEqual(totalOrderCashNeeded, Number(positionDetails?.postn_extra_cash_generated))
        ) {
            const message = `🔔 Cash Needed Mismatch Detected

            📌 Details:
            • Position ID: ${positionDetails?.postn_id}
            • User ID: ${orderDetails.order_user_id}
            • Ticker ID: ${orderDetails.order_ticker_id}
            • Trading Mode: ${orderDetails.order_trading_mode}
            
            📊 Discrepancies:
            • Ladder Cash Needed (Sum): ${totalLadderCashNeeded}
            • Total Order Cash Needed (Sum): ${totalOrderCashNeeded}
            • Position Cash Needed: ${positionDetails?.postn_cash_needed}
            
            Please investigate this inconsistency.`;

            await sendEmailToContact({ message, fileName: "" });
        }

    } catch (error) {
        console.error("Error in checkOrderCashLeft:", error);
        throw error;
    }
}

const checkOrderStatusUnsoldCashGain = async(orderId) =>{
    try {
        const orderDetails = await dd_orders.findOne({
            attributes: ["order_ladder_id", "order_user_id", "order_ticker_id", "order_trading_mode", "order_position_id"],
            where: { order_id: orderId, isDeletedOrders: false },
            raw: true,
        });
        
        if (!orderDetails) return;
        
        const laddersList = await dd_ladders_implementation.findAll({
            attributes: ["lad_id", "lad_initial_buy_quantity", "lad_position_id"],
            where: {
                lad_position_id: orderDetails.order_position_id,
                isDeleteLadImp: false,
            },
            raw: true,
        });

       const orderDetail = await dd_orders.findAll({
         attributes:["order_closed_units"],
         where:{
             order_ladder_id:laddersList[0]?.lad_id,
             isDeletedOrders: false,
         },
         raw:true
       })

        
    } catch (error) {
        console.error("Error in checkOrderStatusUnsoldCashGain:", error);
        throw error;
    }
}
// module.exports = { updateOrderRelationParameters, checkOrderStatusParameter, checkOrderRealizedProfit , checkOrderStatusCashLeft , checkOrderStatusCashNeeded ,checkOrderStatusUnsoldCashGain }

checkOrderStatusUnsoldCashGain(86611)