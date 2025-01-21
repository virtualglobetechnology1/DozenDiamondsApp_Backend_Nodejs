const {
  dd_selected_stocks: selectedStocksModel,
} = require("../util/associations");

// Function to read multiple records from selected stocks
const fetchSelectedStocks = async (
  where = {},
  attributes = null,
  raw = false
) => {
  try {
    let result;
    if (attributes) {
      result = await selectedStocksModel.findAll({
        where: where,
        attributes: attributes,
        raw: raw,
      });
    } else {
      result = await selectedStocksModel.findAll({
        where: where,
        raw: raw,
      });
    }
    return result;
  } catch (error) {
    console.error("Error fetching selected stocks:", error);
    throw error;
  }
};

// Function to read a single record from selected stocks
const fetchSingleSelectedStock = async (
  where = {},
  attributes = null,
  raw = false
) => {
  try {
    let result;
    if (attributes) {
      result = await selectedStocksModel.findOne({
        where: where,
        attributes: attributes,
        raw: raw,
      });
    } else {
      result = await selectedStocksModel.findOne({
        where: where,
        raw: raw,
      });
    }
    return result;
  } catch (error) {
    console.error("Error fetching a single selected stock:", error);
    throw error;
  }
};

// Function to update a record in selected stocks
const updateSelectedStock = async (update = {}, where = {}, raw = false) => {
  try {
    const result = await selectedStocksModel.update({
      update,
      where: where,
      raw: raw,
    });
    return result;
  } catch (error) {
    console.error("Error updating selected stock:", error);
    throw error;
  }
};

// Function to create a new record in selected stocks
const createSelectedStock = async (create = {}) => {
  try {
    const result = await selectedStocksModel.create(create);
    return result;
  } catch (error) {
    console.error("Error creating selected stock:", error);
    throw error;
  }
};

// Function to delete a record from selected stocks
const deleteSelectedStock = async (where = {}) => {
  try {
    const result = await selectedStocksModel.update({ isDeletedSelectedStocks: true }, { where: where });
    return result;
  } catch (error) {
    console.error("Error deleting selected stock:", error);
    throw error;
  }
};

// Function to count records in selected stocks
const countSelectedStocks = async (where = {}) => {
  try {
    const result = await selectedStocksModel.count(where);
    return result;
  } catch (error) {
    console.error("Error counting selected stocks:", error);
    throw error;
  }
};

module.exports = {
  fetchSelectedStocks,
  fetchSingleSelectedStock,
  updateSelectedStock,
  createSelectedStock,
  deleteSelectedStock,
  countSelectedStocks,
};
