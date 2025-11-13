'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // 1️⃣ Change ticker_exchange to VARCHAR(50) if it's TEXT
    await queryInterface.changeColumn('dd_new_ticker_list', 'ticker_exchange', {
      type: Sequelize.STRING(50),
      allowNull: false,
    });

    // 2️⃣ Add new columns
    await queryInterface.addColumn('dd_new_ticker_list', 'ticker_last_seen', {
      type: Sequelize.DATE,
      allowNull: false,
      after: 'ticker_isubgroup_name',
    });

    await queryInterface.addColumn('dd_new_ticker_list', 'ticker_status_changed_at', {
      type: Sequelize.DATE,
      allowNull: true,
      before: 'createdAt',
    });

    // 3️⃣ Add composite index safely
    await queryInterface.addIndex('dd_new_ticker_list', [
      { attribute: 'ticker_exchange' },
      'ticker_last_seen',
    ], {
      name: 'idx_ticker_exchange_lastseen',
    });
  },

  async down(queryInterface, Sequelize) {
    // 1️⃣ Remove the index
    await queryInterface.removeIndex('dd_new_ticker_list', 'idx_ticker_exchange_lastseen');

    // 2️⃣ Remove added columns
    await queryInterface.removeColumn('dd_new_ticker_list', 'ticker_last_seen');
    await queryInterface.removeColumn('dd_new_ticker_list', 'ticker_status_changed_at');

    // 3️⃣ (Optional) Revert ticker_exchange to TEXT if it was originally TEXT
    await queryInterface.changeColumn('dd_new_ticker_list', 'ticker_exchange', {
      type: Sequelize.TEXT,
      allowNull: false,
    });
  },
};
