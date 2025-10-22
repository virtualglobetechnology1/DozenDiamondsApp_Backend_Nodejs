'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add the new column
    await queryInterface.addColumn('angel_one_raw_trade_book', 'reg_id', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: {
        model: 'dd_registrations', // name of the target table
        key: 'reg_id', // column in target table
      },
      onUpdate: 'CASCADE', // update behavior
      onDelete: 'SET NULL', // delete behavior
      defaultValue: null,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('angel_one_raw_trade_book', 'reg_id');
  },
};