'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Remove the updatedAt column
    await queryInterface.removeColumn('dd_brokerage_and_taxes', 'updatedAt');
  },

  async down(queryInterface, Sequelize) {
    // Add it back if needed
    await queryInterface.addColumn('dd_brokerage_and_taxes', 'updatedAt', {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
    });
  },
};
