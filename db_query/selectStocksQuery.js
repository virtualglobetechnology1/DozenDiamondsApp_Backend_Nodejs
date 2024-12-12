const { dd_selected_stocks } = require("../util/associations");

const readInSelectedStock = async (
  where = {},
  attributes = null,
  raw = false
) => {
  try {
    let result;
    if (attributes) {
      result = await dd_selected_stocks.findAll({
        where: where,
        attributes: attributes,
        raw: raw,
      });
    } else {
      result = await dd_selected_stocks.findAll({
        where: where,
        raw: raw,
      });
    }
    return result;
  } catch (error) {
    console.error("Error reading selected stock:", error);
    throw error;
  }
};

const readOneInSelectedStock = async (
  where = {},
  attributes = null,
  raw = false
) => {
  try {
    let result;
    if (attributes) {
      result = await dd_selected_stocks.findOne({
        where: where,
        attributes: attributes,
        raw: raw,
      });
    } else {
      result = await dd_selected_stocks.findOne({
        where: where,
        raw: raw,
      });
    }
    return result;
  } catch (error) {
    console.error("Error reading selected stock:", error);
    throw error;
  }
};

const updateInSelectedStock = async (update = {}, where = {}, raw = false) => {
  try {
    const result = await dd_selected_stocks.update({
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

const createInSelectedStocks = async (create = {}) => {
  try {
    const result = await dd_selected_stocks.create(create);
    return result;
  } catch (error) {
    console.error("Error updating selected stock:", error);
    throw error;
  }
};

const deleteInSelectedStock = async (where = {}) => {
  try {
    const result = await dd_selected_stocks.destroy(where);
    return result;
  } catch (error) {
    console.error("Error while destro", error);
    throw error;
  }
};

const countInSelectedStock = async (where = {}) => {
  try {
    const result = await dd_selected_stocks.count(where);
  } catch (error) {
    console.error("Error in counting the selected stock:", error);
    throw error;
  }
};
module.exports = {
  readInSelectedStock,
  readOneInSelectedStock,
  deleteInSelectedStock,
  createInSelectedStocks,
  countInSelectedStock,
  updateInSelectedStock,
};
