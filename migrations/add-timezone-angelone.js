'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('angel_one_raw_trade_book', 'timezone', {
      type: Sequelize.STRING(50),
      allowNull: true, // or false if you want to enforce
      defaultValue: null, // optional
      comment: 'Timezone of the trade',
    });

    // Example for a second column
    // await queryInterface.addColumn('angel_one_raw_trade_book', 'exchange', {
    //   type: Sequelize.STRING(50),
    //   allowNull: true,
    //   defaultValue: null,
    //   comment: 'Exchange where trade happened',
    // });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('angel_one_raw_trade_book', 'timezone');

    // Example for second column rollback
    // await queryInterface.removeColumn('angel_one_raw_trade_book', 'exchange');
  },
};
