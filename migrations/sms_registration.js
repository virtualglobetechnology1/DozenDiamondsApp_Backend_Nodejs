"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn("dd_registrations", "reg_sms_otp", {
      type: Sequelize.TEXT,
      allowNull: true,
    });

    await queryInterface.addColumn("dd_registrations", "reg_sms_otp_exp", {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal("'0000-00-00 00:00:00'"),
    });

    await queryInterface.addColumn("dd_registrations", "reg_sms_verify", {
      type: Sequelize.TINYINT,
      allowNull: false,
      defaultValue: 0,
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn("dd_registrations", "reg_sms_otp");
    await queryInterface.removeColumn("dd_registrations", "reg_sms_otp_exp");
    await queryInterface.removeColumn("dd_registrations", "reg_sms_verify");
  },
};
