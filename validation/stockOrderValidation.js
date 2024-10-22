

function isvalidRequestBody(requestBody) {
    return Object.keys(requestBody).length > 0;
}


function isNegativeInt(num) {
    return num <= 0
}

function isValidTitle(title) {
    return ["SELL", "BUY"].indexOf(title) !== -1;
}

const { user_activity } = require("../models/Activity/activityModel")
const { user_ladder } = require("../models/ladder/laddermodel")
const { user_stock_order } = require("../models/order/stockOrderModel")

module.exports = {
    create_stock_order: async (req, res, next) => {


        try {
            let data = req.body
            let userID = parseInt(req.params.id)

            if (!req.params.id) {
                return res
                    .status(400)
                    .send({ status: false, msg: " user id is requied in params" });
            }
            if (!isvalidRequestBody(req.body)) {
                return res
                    .status(400)
                    .send({ status: false, msg: " cant accept empty Request" });
            }

            if (!data.order_stock_qty) {
                return res.status(400).send({ staus: false, msg: "order_stock_qty is required" });
            }

            if (!data.order_buy_price) {
                return res.status(400).send({ staus: false, msg: "order_buy_price is required" });
            }
            if (!data.order_sell_price) {
                return res.status(400).send({ staus: false, msg: "order_sell_price is required" });
            }


            if (!data.order_type) {
                return res.status(400).send({ staus: false, msg: "order_type is required" });
            }

            if (!isValidTitle(data.order_type)) {
                return res
                    .status(400)
                    .send({ status: false, msg: " order_type is required and should be BUY/SELL" });
            }

            if (!data.order_total_cost) {
                return res.status(400).send({ staus: false, msg: "order_total_cost is required" });
            }
            if (!data.order_remaning_cash) {
                return res.status(400).send({ staus: false, msg: "order_total_cost is required" });
            }

            //new validation
            const userLadderDetails = await user_ladder.findOne({ where: { lad_ticker: data.order_stock_name, lad_ladder_name: data.order_ladder_name, user_id: userID } })

            if (!userLadderDetails) {
                return res.status(400).send({ msg: `${data.order_stock_name} of ${data.order_ladder_name} not found`, status: false })
            }

            if (userLadderDetails.lad_status == "INACTIVE" || userLadderDetails.lad_status == "") {

                return res.status(400).send({ msg: ` ${data.order_stock_name} of ${data.order_ladder_name} status is INACTIVE . To create an order Activate ${data.order_stock_name} of ${data.order_ladder_name}`, status: false })

            }

            //
            // const userActivity = await user_activity.findOne({ where: { user_id: userID} })

            // if (userActivity.act_trading_status == false) {

            //     return res.status(400).send({msg:`To create an order start trading button must be enable` , status:false})
            // }

            next();
        }

        catch (err) {
            return res.status(500).send({ msg: "Server Error!!!", err: err, err1: err.message, status: false })
        }

    },


    deleteOpenOrder: async (req, res, next) => {
        try {
            let userID = req.params.id

            if (!req.params.id) {

                return res.status(400).send({ msg: "User Id is required in request params" })
            }
            next()
        }
        catch (err) {
            return res.status(500).send({ msg: "Server Error!!!", err: err, err1: err.message, status: false })
        }
    }
}