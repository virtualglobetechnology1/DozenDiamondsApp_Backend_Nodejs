"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn(
      "watchlist_previous_close",
       "ticker",{
        type: Sequelize.STRING,
        allowNull: false,
        comment: 'Ticker symbol',
    },
    );

    await queryInterface.addColumn(
      "watchlist_previous_close",
      "ticker_exchange", {
      type: Sequelize.STRING,
      allowNull: false,
      comment: 'Exchange where the ticker is listed',
      },
    );
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn(
      "watchlist_previous_close",
      "ticker"
    );
    await queryInterface.removeColumn(
      "watchlist_previous_close",
      "ticker_exchange"
    );
  },
};
