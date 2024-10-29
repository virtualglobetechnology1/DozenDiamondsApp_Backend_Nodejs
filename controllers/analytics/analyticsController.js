const { dd_orders } = require("../../models/order/orderModel");
const { Op } = require("sequelize");
const { convertToUnits } = require("../reuse/conversion");

const getProfitVsPriceOrders = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      return res.status(400).json({
        status: false,
        message:
          "Missing required parameters: user_id, stock_name, startDate, or endDate",
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    console.log("Parameters Received:", { user_id, stock_name, start, end });

    const previousOrders = await dd_orders.findAll({
      where: {
        order_user_id: user_id,
        order_stock_name: stock_name,
        createdAt: { [Op.lt]: start },
        order_status: "closed",
        order_closed_units: { [Op.gt]: 0 },
      },
    });

    const cumulativeCashGain = previousOrders.reduce(
      (sum, order) => sum + parseFloat(order.order_cash_gain || 0),
      0
    );
    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + parseFloat(order.order_closed_units || 0),
      0
    );

    const filteredOrders = await dd_orders.findAll({
      where: {
        order_user_id: user_id,
        order_stock_name: stock_name,
        createdAt: {
          [Op.gte]: start,
          [Op.lte]: end,
        },
        order_status: "closed",
        order_closed_units: { [Op.ne]: 0 }, // Ensure order_closed_units is not equal to 0
      },
      order: [["createdAt", "ASC"]],
    });
    console.log(filteredOrders);
    if (!filteredOrders || filteredOrders.length === 0) {
      console.log("No orders found in the specified date range.");
    }

    const responseData = filteredOrders.map((order, index) => ({
      trade_number: index + 1,
      stock_name: order.order_stock_name,
      price: order.order_execution_price,
      Units: order.order_closed_units,
      type: order.order_type,
      "cash gain": order.order_cash_gain,
    }));

    if (cumulativeCashGain > 0 || cumulativeClosedUnits > 0) {
      responseData.unshift({
        trade_number: 0,
        stock_name: stock_name,
        price: null,
        Units: cumulativeClosedUnits,
        type: "Cumulative",
        "cash gain": cumulativeCashGain,
      });
    }

    res.status(200).json({
      status: true,
      message: "Profit vs Price graph data retrieved successfully",
      success: {
        description: "Graph data fetched successfully",
        suggestion: "No further action required",
      },
      data: responseData,
    });
  } catch (error) {
    console.error("Error fetching orders:", error);
    res.status(500).json({
      status: false,
      message: "Error fetching orders",
    });
  }
};

module.exports = { getProfitVsPriceOrders };
