'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('angel_one_raw_orderbook', 'timezone', {
      type: Sequelize.STRING(50),
      allowNull: false,
      defaultValue: 'UTC',
      comment: 'Timezone of the trade',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('angel_one_raw_orderbook', 'timezone');
  }
};
