'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('dd_orders', 'estimated_total_tax_cost', {
      type: Sequelize.DECIMAL,
      allowNull: true,
      defaultValue: 0.0,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('dd_orders', 'estimated_total_tax_cost');
  }
};
