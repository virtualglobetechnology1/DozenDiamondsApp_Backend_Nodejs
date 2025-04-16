module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn("dd_orders", "order_lad_current_quantity", {
      type: Sequelize.DECIMAL(15, 2),
      allowNull: false,
      defaultValue: 0.0,
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn(
      "dd_orders",
      "order_lad_current_quantity"
    );
  },
};
