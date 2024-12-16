const {
  dd_ladders_implementation: ladderImplementationModel,
} = require("../models/ladder/ladderModels");

// Function to read multiple records from selected stocks
const fetchLadderImplementation = async (
  where = {},
  attributes = null,
  raw = false
) => {
  try {
    let result;
    if (attributes) {
      result = await ladderImplementationModel.findAll({
        where: where,
        attributes: attributes,
        raw: raw,
      });
    } else {
      result = await ladderImplementationModel.findAll({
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
const fetchSingleLadderImplementation = async (
  where = {},
  attributes = null,
  raw = false
) => {
  try {
    let result;
    if (attributes) {
      result = await ladderImplementationModel.findOne({
        where: where,
        attributes: attributes,
        raw: raw,
      });
    } else {
      result = await ladderImplementationModel.findOne({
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
const updateLadderImplementation = async (
  update = {},
  where = {},
  raw = false
) => {
  try {
    const result = await ladderImplementationModel.update({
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
const createLadderImplementation = async (create = {}) => {
  try {
    const result = await ladderImplementationModel.create(create);
    return result;
  } catch (error) {
    console.error("Error creating selected stock:", error);
    throw error;
  }
};

// Function to delete a record from selected stocks
const deleteLadderImplementation = async (where = {}) => {
  try {
    const result = await ladderImplementationModel.destroy(where);
    return result;
  } catch (error) {
    console.error("Error deleting selected stock:", error);
    throw error;
  }
};

// Function to count records in selected stocks
const countLadderImplementations = async (where = {}) => {
  try {
    const result = await ladderImplementationModel.count(where);
    return result;
  } catch (error) {
    console.error("Error counting selected stocks:", error);
    throw error;
  }
};

module.exports = {
  fetchLadderImplementation,
  fetchSingleLadderImplementation,
  updateLadderImplementation,
  createLadderImplementation,
  deleteLadderImplementation,
  countLadderImplementations,
};
