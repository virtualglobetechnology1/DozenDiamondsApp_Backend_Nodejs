'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('watchlist_previous_close', {
      id: {
        type: Sequelize.BIGINT.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      ticker_id: {
        type: Sequelize.STRING,
        allowNull: false,
        comment: 'Unique ticker identifier',
      },
      security_code: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Security code associated with the ticker',
      },
      previous_close: {
        type: Sequelize.DECIMAL(15, 2),
        allowNull: true,
        comment: 'Previous close price',
      },
      timezone: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: 'UTC',
        comment: 'Timezone of the data, defaults to UTC',
      },
      created_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('watchlist_previous_close');
  },
};
