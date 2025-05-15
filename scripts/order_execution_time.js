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
    const userDetails = await dd_registrations.findAll({
        attributes: ["reg_id"],
        raw: true
    });

    const userIds = userDetails.map((user) => user.reg_id);
    console.log("userIds.length", userIds.length);
    // const userIds = [3860];
    const JsonData = {}
    console.log("In addDataInExecutionTimeByOrderId");
    let userCnt = 0;
    for (const userId of userIds) {
        userCnt++;
        console.log("userCnt userId", userCnt, userId);
        const userActivity = await dd_user_activity.findAll({
            attributes: ["act_message_subtitle", "createdAt"],
            where: {
                act_user_id: userId,
                act_message_title: {
                    [Op.like]: '%Order Executed.%'
                }
            },
            raw: true
        });
        console.log("userActivity.length", userActivity.length);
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

        if (Object.keys(JsonData).length > 0) {
            await add_execution_time_in_db(JsonData, userId);
        }
        console.log("Data inserted in json");
    }
    console.log("Inserted whole ExecutionTime");

}

const add_execution_time_in_db = async (executionTimeData, userId) => {
    const ORDER_JSON = executionTimeData;
    // console.log(new Date().toISOString());

    const orderList = await dd_orders.findAll({
        attributes: ["order_id"],
        where: {
            order_status: "CLOSED",
            // isDeletedOrders: false,
            order_user_id: userId
        },
        raw: true
    });

    console.log("In add_execution_time_in_db");
    console.log("orderList.length", orderList.length);

    let cnt = 0;
    for (const order of orderList) {
        try {
            cnt++;
            console.log(cnt);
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
