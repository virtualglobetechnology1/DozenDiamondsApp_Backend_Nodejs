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
const updateOrderRelationParameters = async (orderId, positionId, res) => {
    try {
        console.log(orderId, positionId)
        const updateData = {};

        if (positionId !== null && positionId !== undefined) {
            updateData.order_position_id = positionId;
        }

        //find order cash gain
        // const orderDetails = await dd_orders.findOne({ where: { order_id: orderId }, raw: true })
        // const newOrderRealizeProfit = orderDetails.order_realized_profit + orderRealizedProfit
        // const newOrderExtraCashGenerated = orderDetails.order_extra_cash_generated + orderExtraCashGenerated
        //update
        const isOrderRelationParameters = await dd_orders.update(updateData, { where: { order_id: orderId } })
        console.log('isOrderRelationParameters', isOrderRelationParameters)
    } catch (error) {
        console.log("error", error)
        return errorResponse(
            res,
            new InternalServerError(
              error.message,
              500,
              "An unexpected error occurred while updating order relation parameters in Trading Mode."
            ),
            req.url
          );
    }
}


const checkOrderStatusParameter = async(orderId) =>{
    try {
        const orderDetails = await dd_orders.findOne({ where: { order_id: orderId , isDeletedOrders: false}, raw: true })
         console.log(orderDetails?.order_ladder_id,"orderDetails");
         const ladderDetailsList = await dd_ladders_implementation.findAll({
            where: {
              lad_id: orderDetails.order_ladder_id,
              isDeleteLadImp: false,
            },
            raw: true,
          });
         for (const ladder of ladderDetailsList) {
            const latestClosedOrder = await dd_orders.findOne({
              where: {
                order_ladder_id: ladder.lad_id,
                order_status: "CLOSED",
                isDeletedOrders: false,
              },
              order: [["order_id", "DESC"]],
              raw: true,
            });

            const positionDetails = await dd_positions.findOne({
                where: {
                  postn_ticker_id: ladder.lad_ticker_id,
                  postn_user_id: orderDetails.order_user_id,
                  isDeletedPosition: false,
                },
                raw: true,
              });
          
              const sumQty =
              Number(ladder.lad_current_quantity || 0) +
              Number(latestClosedOrder?.order_lad_current_quantity || 0);
            const positionQty = Number(positionDetails?.postn_total_quantity || 0);
          
            console.log("Ladder ID:", ladder.lad_id);
            console.log("sumQty", sumQty);
            console.log("positionQty", positionQty);

            if (sumQty !== positionQty) { console.warn("🚨 Quantity mismatch detected!");

                const message = ` 🔔 Quantity Mismatch Detected
                
                📌 Details: • Position ID: ${positionDetails[0]?.postn_id} • User ID: ${orderDetails.order_user_id} • Ticker ID: ${orderDetails.order_ticker_id} • Trading Mode: ${orderDetails.order_trading_mode}
                
                📊 Discrepancies: • Ladder Current Quantity: ${ladderDetails[0]?.lad_current_quantity} • Latest Order Quantity: ${latestClosedOrder?.order_lad_current_quantity} • Total (Ladder + Order): ${sumQty} • Position Quantity: ${positionQty}
                
                Please investigate this inconsistency. `;
                
                await sendEmailToContact( { message, fileName: "",}) 
              }
            }
    } catch (error) {
          throw error 
    }
}

module.exports = { updateOrderRelationParameters ,checkOrderStatusParameter}