const { dd_ladders_implementation } = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { successResponse, errorResponse } = require("../errorhandler/responseHandler");

const getLadderConfigFromDB = async (ladderId, userId) => {
    const ladderConfig = await dd_ladders_implementation.findByPk(ladderId, { attributes: ["lad_step_size", "lad_default_buy_sell_quantity", "lad_initial_buy_quantity", "lad_current_quantity"] });
    if (!ladderConfig) {
        throw new Error('Ladder configuration not found');
    }
    return ladderConfig;
};

const restoreLadder = async (req, res) => {
    try {
        const { ladder_id } = req.body;
        const { userId } = req;
        // fetch ladder configuration from database
        if (ladder_id === undefined) {
            return errorResponse(res, 'Ladder ID is required', req.url);
        }
        const ladderConfig = await getLadderConfigFromDB(ladder_id, userId);

        // ladder configuration parameters
        const stepSize = ladderConfig.lad_step_size;
        const defaultQuantity = ladderConfig.lad_default_buy_sell_quantity;
        const initialBuyQuantity = ladderConfig.lad_initial_buy_quantity;
        const currentQuantity = ladderConfig.lad_current_quantity;

        const allOpenOrders = await dd_orders.findAll({ attributes: ["order_id"], where: { order_ladder_id: ladder_id, order_status: 'open', isDeletedOrders: 0 } });
        // delete all the orders associated with the ladder
        for (const order of allOpenOrders) {
            const cancelOrders = await dd_orders.update(
                { order_status: 'CANCELED' },
                { where: { order_id: order.order_id } }
            );


            // here cancel orders in broker as well

        }
        // create new orders based on the ladder configuration
        const lastClosedOrder = await dd_orders.findOne({
            attributes: ["order_open_price"],
            where: { order_ladder_id: ladder_id, order_status: 'CLOSED' },
            order: [['order_id', 'DESC']],
            raw: true
        });
        const buyOrders = {
            order_open_price: lastClosedOrder ? (parseFloat(lastClosedOrder.order_open_price) - stepSize) : 100.00,
            order_type: 'BUY',
            order_status: 'OPEN',
            order_user_id: userId,
            order_units: defaultQuantity
        };
        const sellOrders = {
            order_open_price: lastClosedOrder ? (parseFloat(lastClosedOrder.order_open_price) + stepSize) : 100.00,
            order_type: 'SELL',
            order_status: 'OPEN',
            order_user_id: userId,
            order_units: defaultQuantity
        };
        await dd_orders.bulkCreate([buyOrders, sellOrders]);
        await successResponse(res,200, 'Ladder restored successfully', {});
    } catch (error) {
        console.error('Error restoring ladder:', error);
        await errorResponse(res, 'Internal server error', req.url);
    }
};

const reconcileLadder = async (req, res) => {
    try {
        console.log("Reconcile Ladder Called");
        const { ladder_id } = req.body;
        const { userId } = req;

        successResponse(res, 200, 'Ladder reconciled successfully', {});
    } catch (error) {
        console.error('Error reconciling ladder:', error);
        errorResponse(res, 'Internal server error', req.url);
    }
};

const refreshLadder = async (req, res) => {
    try {
        console.log("Refresh Ladder Called");
         const { ladder_id } = req.body;
        const { userId } = req;
 
        successResponse(res, 200, 'Ladder refreshed successfully', {});
    } catch (error) {
        console.error('Error refreshing ladder:', error);
        errorResponse(res, 'Internal server error', req.url);
    }
};

module.exports = {
    restoreLadder,
    reconcileLadder,
    refreshLadder
};