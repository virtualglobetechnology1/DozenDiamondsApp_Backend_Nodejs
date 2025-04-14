'use strict';


/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    //  Add altering commands here.
    await queryInterface.addColumn('dd_ladders_implementation', 'lad_initial_order_executed_time', {
      type: Sequelize.DATE,
      defaultValue: null,
      allowNull: true
    })

    //  Example:
    //  await queryInterface.createTable('users', { id: Sequelize.INTEGER });

  },

  async down(queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     *
     * Example:
     * await queryInterface.dropTable('users');
     */
  }
};
