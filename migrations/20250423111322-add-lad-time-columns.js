'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('dd_ladders_implementation', 'lad_activate_time', {
      type: Sequelize.DATE,
      allowNull: true,
      defaultValue: null,
    });

    await queryInterface.addColumn('dd_ladders_implementation', 'lad_inactivate_time', {
      type: Sequelize.DATE,
      allowNull: true,
      defaultValue: null,
    });

    await queryInterface.addColumn('dd_ladders_implementation', 'lad_delete_time', {
      type: Sequelize.DATE,
      allowNull: true,
      defaultValue: null,
    });

  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('dd_ladders_implementation', 'lad_activate_time');
    await queryInterface.removeColumn('dd_ladders_implementation', 'lad_inactivate_time');
    await queryInterface.removeColumn('dd_ladders_implementation', 'lad_delete_time');
  }
};
