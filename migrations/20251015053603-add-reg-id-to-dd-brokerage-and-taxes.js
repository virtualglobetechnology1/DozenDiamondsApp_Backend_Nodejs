'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('dd_brokerage_and_taxes', 'reg_id', {
      type: Sequelize.INTEGER,
      allowNull: false,
      references: {
        model: 'dd_registrations',
        key: 'reg_id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('dd_brokerage_and_taxes', 'reg_id');
  },
};
