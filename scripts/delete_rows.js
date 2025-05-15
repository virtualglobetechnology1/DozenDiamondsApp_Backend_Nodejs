const { sequelizeInstance } = require("../util/database");

const deleteRowsByPrimaryKeys = async (
  tableName,
  primaryKeyField,
  primaryKeys
) => {
  const transaction = await sequelizeInstance.transaction();

  try {
    // Get the Sequelize model dynamically
    const model = sequelizeInstance.models[tableName];
    if (!model) {
      throw new Error(`Model '${tableName}' not found.`);
    }

    if (!Array.isArray(primaryKeys) || primaryKeys.length === 0) {
      throw new Error("Primary keys array is empty or invalid.");
    }

    // Perform deletion
    const deletedCount = await model.destroy({
      where: {
        [primaryKeyField]: primaryKeys,
      },
      force: true,
      transaction,
    });

    await transaction.commit();
    console.log(`${deletedCount} row(s) deleted from '${tableName}'.`);
    return { success: true, deletedCount };
  } catch (error) {
    await transaction.rollback();
    console.error("Error deleting rows:", error.message);
    return { success: false, error: error.message };
  }
};

module.exports = { deleteRowsByPrimaryKeys };
