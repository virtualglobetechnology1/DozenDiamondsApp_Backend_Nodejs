const fs = require("fs");
const path = require("path");
const { dd_user_activity } = require("../../models/Activity/activityModel.js");

const addExecutionTimeByOrderId = async (data) => {
    console.log("__dirname", __dirname)
    const filePath = path.join(__dirname, "executionTimeByOrderId.js");
    console.log(filePath);
    const fileContent = `module.exports = ${JSON.stringify(data, null, 2)};`;
    fs.writeFileSync(filePath, fileContent, "utf-8");

    console.log("DONE___ inserted in json")
}

const addDataInExecutionTimeByOrderId = async () => {
    const userIds = [3860];
    const JsonData = {}
    console.log("In addDataInExecutionTimeByOrderId");

    for (const userId of userIds) {
        const userActivity = await dd_user_activity.findAll({
            attributes: ["act_message_title", "act_message_subtitle", "createdAt"],
            where: {
                act_user_id: userId,
                act_message_title: {
                    [Op.like]: '%Order Executed.%'
                }
            },
            raw: true
        });

        let cnt = 0;
        for (const activity of userActivity) {
            cnt++;
            console.log(cnt);
            const act_message_subtitle_json = JSON.parse(activity.act_message_subtitle);
            // const orderList = await dd_orders.findAll({ where: { order_status: "CLOSED", order_id: orderId, isDeletedOrders: false }, raw: true });
            if (JsonData[act_message_subtitle_json.ticketNumber]) {
                JsonData[act_message_subtitle_json.ticketNumber] = activity.createdAt;
            } else {
                JsonData[act_message_subtitle_json.ticketNumber] = activity.createdAt;
            }
        }
    }

    await addExecutionTimeByOrderId(JsonData);
    console.log("Data inserted in json");
}



const add_execution_time_in_db = async () => {
    const ORDER_JSON = require("./executionTimeByOrderId.js");
    // console.log(new Date().toISOString());

    const orderList = await dd_orders.findAll({
        attributes: ["order_id", "updatedAt"],
        where: {
            order_status: "CLOSED",
            isDeletedOrders: false,
            order_user_id: 3860
        },
        raw: true
    });


    console.log("In add_execution_time_in_db");
    let cnt = 0;

    for (const order of orderList) {
        try {
            cnt++;
            console.log(cnt);

            // console.log(order.order_id);
            // console.log(ORDER_JSON[order.order_id]);
            if (ORDER_JSON[order.order_id]) {
                await dd_orders.update(
                    { order_execution_time: ORDER_JSON[order.order_id] },
                    { where: { order_id: order.order_id } }
                );
            }
        } catch (error) {
            console.log("error")
        }
    }
    console.log("END add_execution_time_in_db");
}
