"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addConstraint("watchlist_previous_close", {
      fields: ["ticker_id"],
      type: "unique",
      name: "unique_ticker_id_constraint", // you can name it anything
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeConstraint(
      "watchlist_previous_close",
      "unique_ticker_id_constraint"
    );
  },
};
