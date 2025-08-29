"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    // ✅ Add new enum value
    await queryInterface.sequelize.query(`
      ALTER TABLE dd_orders 
      MODIFY COLUMN order_status ENUM(
        'OPEN',
        'CLOSED',
        'CANCELED',
        'CANCELLED_BY_BROKER',
        'REJECTED_BY_BROKER',
        'CANCELLED_BY_SUBSCRIPTION',
        'CANCELLED_BY_LADDER'
      ) NOT NULL;
    `);
  },

  async down(queryInterface, Sequelize) {
    // 🔙 Rollback (remove CANCELLED_BY_LADDER)
    await queryInterface.sequelize.query(`
      ALTER TABLE dd_orders 
      MODIFY COLUMN order_status ENUM(
        'OPEN',
        'CLOSED',
        'CANCELED',
        'CANCELLED_BY_BROKER',
        'REJECTED_BY_BROKER',
        'CANCELLED_BY_SUBSCRIPTION'
      ) NOT NULL;
    `);
  },
};
