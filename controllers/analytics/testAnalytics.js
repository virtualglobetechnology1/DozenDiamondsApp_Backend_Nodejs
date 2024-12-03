// const { Op } = require("sequelize");
// const { convertToUnits } = require("../reuse/conversion");
// const { dd_selected_stocks } = require("../../util/associations");
// const moment = require("moment");

const moment = require("moment");
const fs = require("fs");
const csv = require("csv-parser");
const path = require("path");

const testProfitVsPriceOrders = async (responseData) => {
  try {
    // const csvFilePath = path.join(__dirname, 'database', 'ordertable.csv');
    const csvFilePath = path.resolve(__dirname, "../../test", "trade_data.csv");

    console.log("CSV File Path:", csvFilePath);

    const csvData = [];
    await new Promise((resolve, reject) => {
      fs.createReadStream(csvFilePath)
        .pipe(csv())
        .on("data", (row) => csvData.push(row))
        .on("end", resolve)
        .on("error", reject);
    });

    // console.log("CSV Data:", csvData);

    const expectedData = csvData
      .filter(
        (order) =>
          order.order_status === "CLOSED" &&
          parseFloat(order.order_closed_units) !== 0
      )
      .map((order, index) => ({
        trade_number: index,
        stock_name: order.order_stock_name,
        price: parseFloat(order.order_execution_price),
        Units: parseFloat(order.order_closed_units),
        type: order.order_type,
        "cash gain": parseFloat(order.order_cash_gain),
      }));

    const normalizedResponseData = responseData.map((order) => ({
      trade_number: order.trade_number,
      stock_name: order.stock_name,
      price: parseFloat(order.price), // Ensure it's parsed to number
      Units: parseFloat(order.Units),
      type: order.type,
      "cash gain": parseFloat(order["cash gain"]),
    }));

    const compareOrders = (order1, order2) => {
      // Compare the properties of both orders
      return (
        order1.trade_number === order2.trade_number &&
        order1.stock_name === order2.stock_name &&
        order1.price === order2.price &&
        order1.Units === order2.Units &&
        order1.type === order2.type &&
        order1["cash gain"] === order2["cash gain"]
      );
    };

    const isMatch = expectedData.every((order, index) => {
      // Use modulo (%) to wrap around normalizedResponseData if it's shorter than expectedData
      const normalizedOrder =
        normalizedResponseData[index % normalizedResponseData.length];

      if (normalizedOrder) {
        if (!compareOrders(order, normalizedOrder)) {
          console.log(
            `Failure: Test Case failed at trade_number ${normalizedOrder.trade_number}`
          );
          return false; // Stop further checking
        }
        return true; // Continue checking
      } else {
        return false; // If there's no corresponding normalized order, return false
      }
    });

    if (isMatch) {
      console.log("Success: The data matches the expected CSV data.");
    } else {
      console.log("Failure: The data does not match the expected CSV data.");
    }
  } catch (error) {
    console.error("Error reading or processing the CSV file:", error.message);
  }
};

module.exports = { testProfitVsPriceOrders };
