

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;




DROP TABLE IF EXISTS `__EFMigrationsHistory`;
CREATE TABLE `__EFMigrationsHistory`  (
  `MigrationId` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ProductVersion` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`MigrationId`) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `accoun_deletion_request`;
CREATE TABLE `accoun_deletion_request`  (
  `request_id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `admin_rejection_reason` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT '',
  `status` enum('pending','approved','rejected') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'pending',
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  `user_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `user_email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `user_mobile` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `user_email_verify` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `created_from` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`request_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 82 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `adsvideos`;
CREATE TABLE `adsvideos`  (
  `vidid` int NOT NULL,
  `vid_code` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `caption` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `video` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `title` varchar(405) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `vidnum` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `picnum` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`vidid`) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `angelone_ltp`;
CREATE TABLE `angelone_ltp`  (
  `ao_id` int NOT NULL AUTO_INCREMENT,
  `ao_ticker_id` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ao_ticker` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ao_ticker_security_code` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ao_ticker_exchange` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ao_ticker_ltp` decimal(10, 2) NOT NULL,
  `ao_ticker_previous_close` decimal(10, 2) NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`ao_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 127 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `contactus`;
CREATE TABLE `contactus`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(256) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `email` varchar(256) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `contactnumber` bigint NOT NULL,
  `message` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 18 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_account_deletion_requests`;
CREATE TABLE `dd_account_deletion_requests`  (
  `request_id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `admin_rejection_reason` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT '',
  `status` enum('pending','approved','rejected') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'pending',
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  `user_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `user_email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `user_mobile` varchar(15) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `user_email_verify` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `created_from` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`request_id`) USING BTREE,
  INDEX `user_id`(`user_id` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 75 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_addscope_ttasklist`;
CREATE TABLE `dd_addscope_ttasklist`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `feature` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `priority` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `microservices` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NULL DEFAULT NULL,
  `executor` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `estimate_time` int NOT NULL,
  `actual_time` int NULL DEFAULT NULL,
  `image_query` blob NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 9 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_general_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_admin`;
CREATE TABLE `dd_admin`  (
  `admin_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `admin_user_id` int NOT NULL,
  PRIMARY KEY (`admin_id`) USING BTREE,
  INDEX `fk_admin_user_id`(`admin_user_id` ASC) USING BTREE,
  CONSTRAINT `fk_admin_user_id` FOREIGN KEY (`admin_user_id`) REFERENCES `dd_registrations` (`reg_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_angel_one_daily_order_book`;
CREATE TABLE `dd_angel_one_daily_order_book`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `variety` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `ordertype` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `producttype` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `duration` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `price` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `triggerprice` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `quantity` int NULL DEFAULT NULL,
  `disclosedquantity` int NULL DEFAULT NULL,
  `squareoff` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `stoploss` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `trailingstoploss` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `tradingsymbol` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `transactiontype` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `exchange` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `symboltoken` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ordertag` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `instrumenttype` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `strikeprice` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `optiontype` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `expirydate` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `lotsize` int NULL DEFAULT NULL,
  `cancelsize` int NULL DEFAULT NULL,
  `averageprice` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `filledshares` int NULL DEFAULT NULL,
  `unfilledshares` int NULL DEFAULT NULL,
  `orderid` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `text` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `status` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `orderstatus` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `updatetime` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `exchtime` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `exchorderupdatetime` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `fillid` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `filltime` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `parentorderid` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `uniqueorderid` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `exchangeorderid` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `order_json_data` json NULL,
  `reg_id` int NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `order_creator` enum('USER','KOSH') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 10269 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_broker`;
CREATE TABLE `dd_broker`  (
  `broker_id` int NOT NULL AUTO_INCREMENT,
  `reg_id` int NOT NULL,
  `broker_name` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `broker_api_credentials` json NULL,
  `broker_other_details` json NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `auth_status` enum('authorized','not_authorized','in-process') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'not_authorized',
  PRIMARY KEY (`broker_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 22 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_broker_agents`;
CREATE TABLE `dd_broker_agents`  (
  `broker_agent_id` int NOT NULL AUTO_INCREMENT,
  `broker_agent_email_id` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `broker_user_id` int NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`broker_agent_id`) USING BTREE,
  INDEX `broker_user_id`(`broker_user_id` ASC) USING BTREE,
  CONSTRAINT `dd_broker_agents_ibfk_1` FOREIGN KEY (`broker_user_id`) REFERENCES `dd_registrations` (`reg_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE = InnoDB AUTO_INCREMENT = 2 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_broker_customer_agents`;
CREATE TABLE `dd_broker_customer_agents`  (
  `broker_customer_agent_id` int NOT NULL AUTO_INCREMENT,
  `customer_id` int NOT NULL,
  `broker_agent_id` int NOT NULL,
  `created_at` datetime NOT NULL,
  `updated_at` datetime NOT NULL,
  PRIMARY KEY (`broker_customer_agent_id`) USING BTREE,
  INDEX `customer_id`(`customer_id` ASC) USING BTREE,
  INDEX `broker_agent_id`(`broker_agent_id` ASC) USING BTREE,
  CONSTRAINT `dd_broker_customer_agents_ibfk_1` FOREIGN KEY (`customer_id`) REFERENCES `dd_registrations` (`reg_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `dd_broker_customer_agents_ibfk_2` FOREIGN KEY (`broker_agent_id`) REFERENCES `dd_registrations` (`reg_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE = InnoDB AUTO_INCREMENT = 17 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_broker_tokens`;
CREATE TABLE `dd_broker_tokens`  (
  `broker_id` int NOT NULL AUTO_INCREMENT,
  `broker_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `access_token` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `refresh_token` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `jwt_token` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `expiry_time` datetime NULL DEFAULT NULL,
  `token_type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `created_at` datetime NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`broker_id`) USING BTREE,
  INDEX `dd_broker_tokens_expiry_time`(`expiry_time` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 2 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_brokers`;
CREATE TABLE `dd_brokers`  (
  `broker_id` int NOT NULL AUTO_INCREMENT,
  `broker_assigned_user_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `broker_assigned_email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `broker_reg_id` int NOT NULL,
  `broker_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `broker_code` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `broker_client_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `broker_client_secret` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `broker_redirect_uri` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `broker_access_token` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `broker_extended_token` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `broker_assigned_user_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`broker_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 3 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_create_ladder_process`;
CREATE TABLE `dd_create_ladder_process`  (
  `clp_id` int NOT NULL AUTO_INCREMENT,
  `clp_user_id` int NOT NULL,
  `clp_ticker_id` int NOT NULL,
  `clp_target_price` decimal(14, 2) NULL DEFAULT NULL,
  `clp_minimum_price` decimal(14, 2) NOT NULL DEFAULT 0.00,
  `clp_initial_purchase_price` decimal(14, 2) NOT NULL,
  `clp_initial_buy_quantity` int NOT NULL DEFAULT 0,
  `clp_default_buy_sell_quantity` int NOT NULL DEFAULT 0,
  `clp_step_size` decimal(14, 2) NOT NULL DEFAULT 0.00,
  `clp_create_ladder_opted` tinyint(1) NOT NULL DEFAULT 1,
  `is_ladder_created` tinyint(1) NOT NULL DEFAULT 0,
  `clp_cash_allocated` decimal(14, 2) NOT NULL,
  `lad_id` int NULL DEFAULT NULL,
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  PRIMARY KEY (`clp_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 1 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_device_log`;
CREATE TABLE `dd_device_log`  (
  `device_log_id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `device_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`device_log_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 535 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_email_logs`;
CREATE TABLE `dd_email_logs`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `email_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `subject` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `action_type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `sent_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `status` enum('SUCCESS','FAILED') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `error_message` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `content` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`id`) USING BTREE,
  INDEX `user_id`(`user_id` ASC) USING BTREE,
  CONSTRAINT `fk_dd_email_logs_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE = InnoDB AUTO_INCREMENT = 1 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_historical_data`;
CREATE TABLE `dd_historical_data`  (
  `ticker_id` int NOT NULL AUTO_INCREMENT,
  `Ticker` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Date` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Time` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Open` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `High` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Low` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Close` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Volume` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `OI` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT '0',
  `t_exchange` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'NSE',
  PRIMARY KEY (`ticker_id`) USING BTREE,
  UNIQUE INDEX `ticker_id_UNIQUE`(`ticker_id` ASC) USING BTREE,
  INDEX `Ticker`(`Ticker` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 1 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_ladders_definition`;
CREATE TABLE `dd_ladders_definition`  (
  `lad_definition_id` int NOT NULL AUTO_INCREMENT,
  `lad_definition_user_id` int NOT NULL,
  `lad_definition_ticker_id` int NOT NULL,
  `lad_definition_cash_allocation` decimal(13, 2) NOT NULL,
  `lad_definition_minimum_price` decimal(13, 2) NOT NULL,
  `lad_definition_extra_cash_per_day` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `lad_definition_extra_cash_per_month` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `lad_definition_initial_buy_quantity` int NOT NULL,
  `lad_definition_default_buy_sell_quantity` int NOT NULL,
  `lad_definition_target_price` decimal(13, 2) NOT NULL,
  `lad_definition_num_of_steps_above` int NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `lad_definition_deleted` tinyint NOT NULL DEFAULT 0,
  `lad_definition_initial_buy_price` decimal(13, 2) NOT NULL,
  `recent_run` int NULL DEFAULT 0,
  `isDeleteLadDef` tinyint(1) NULL DEFAULT 0,
  PRIMARY KEY (`lad_definition_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 5053 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_ladders_definition_auxiliary`;
CREATE TABLE `dd_ladders_definition_auxiliary`  (
  `lad_definition_id` int NOT NULL AUTO_INCREMENT,
  `lad_definition_user_id` int NOT NULL,
  `lad_definition_ticker_id` int NOT NULL,
  `lad_definition_cash_allocation` decimal(13, 2) NOT NULL,
  `lad_definition_minimum_price` decimal(13, 2) NOT NULL,
  `lad_definition_extra_cash_per_day` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `lad_definition_extra_cash_per_month` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `lad_definition_initial_buy_quantity` int NOT NULL,
  `lad_definition_default_buy_sell_quantity` int NOT NULL,
  `lad_definition_target_price` decimal(13, 2) NOT NULL,
  `lad_definition_num_of_steps_above` int NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `lad_definition_deleted` tinyint NOT NULL DEFAULT 0,
  `lad_definition_initial_buy_price` decimal(13, 2) NOT NULL,
  PRIMARY KEY (`lad_definition_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 434 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_ladders_implementation`;
CREATE TABLE `dd_ladders_implementation`  (
  `lad_id` int NOT NULL AUTO_INCREMENT,
  `lad_user_id` int NOT NULL,
  `lad_position_id` int NULL DEFAULT NULL,
  `lad_ticker` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `lad_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `lad_status` enum('ACTIVE','INACTIVE','CASH-EMPTY') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'INACTIVE',
  `lad_ticker_id` int NOT NULL,
  `lad_exchange` enum('NSE','BSE') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `lad_trading_mode` enum('SIMULATION-PAPER','REALTIME-PAPER','REAL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'SIMULATION-PAPER',
  `lad_cash_allocated` decimal(13, 2) NOT NULL,
  `lad_cash_gain` decimal(13, 2) NOT NULL,
  `lad_cash_left` decimal(13, 2) NOT NULL,
  `lad_last_trade_price` decimal(13, 2) NULL DEFAULT 0.00,
  `lad_last_trade_order_price` decimal(13, 2) NULL DEFAULT 0.00,
  `lad_minimum_price` decimal(13, 2) NOT NULL,
  `lad_extra_cash_generated` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `lad_realized_profit` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `lad_initial_buy_quantity` int NOT NULL,
  `lad_default_buy_sell_quantity` int NOT NULL,
  `lad_target_price` decimal(13, 2) NOT NULL,
  `lad_num_of_steps_above` int NOT NULL,
  `lad_num_of_steps_below` int NOT NULL,
  `lad_cash_needed` decimal(13, 2) NOT NULL,
  `lad_recent_trade_id` int NULL DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `lad_deleted` tinyint NOT NULL DEFAULT 0,
  `lad_initial_buy_price` decimal(13, 2) NOT NULL,
  `lad_current_quantity` int NOT NULL,
  `lad_definition_id` int NULL DEFAULT NULL,
  `lad_initial_buy_executed` tinyint NOT NULL DEFAULT 0,
  `lad_step_size` decimal(13, 2) NOT NULL DEFAULT 1.00,
  `lad_extra_cash_left` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `lad_reinvest_extra_cash` tinyint NULL DEFAULT 0,
  `lad_unsold_stock_cash_gain` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `target_price_multiplier` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `continue_trading_after_hitting_target_price` tinyint(1) NOT NULL DEFAULT 0,
  `lad_recent_order_id` int NULL DEFAULT NULL,
  `merged_with_lad_ids` json NULL,
  `recent_run` int NULL DEFAULT 0,
  `isDeleteLadImp` tinyint(1) NULL DEFAULT 0,
  `no_of_orders` int NULL DEFAULT 0,
  `lad_cash_assigned` decimal(10, 2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (`lad_id`) USING BTREE,
  INDEX `lad_user_id`(`lad_user_id` ASC) USING BTREE,
  INDEX `lad_position_id`(`lad_position_id` ASC) USING BTREE,
  INDEX `dd_ladders_ibfk_3_idx`(`lad_ticker_id` ASC) USING BTREE,
  CONSTRAINT `dd_ladders_ibfk_1` FOREIGN KEY (`lad_user_id`) REFERENCES `dd_registrations` (`reg_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `dd_ladders_ibfk_2` FOREIGN KEY (`lad_position_id`) REFERENCES `dd_positions` (`postn_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB AUTO_INCREMENT = 4735 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_ladders_implementation_auxiliary`;
CREATE TABLE `dd_ladders_implementation_auxiliary`  (
  `lad_id` int NOT NULL AUTO_INCREMENT,
  `lad_user_id` int NOT NULL,
  `lad_position_id` int NULL DEFAULT NULL,
  `lad_ticker` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `lad_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `lad_status` enum('ACTIVE','INACTIVE') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'INACTIVE',
  `lad_ticker_id` int NOT NULL,
  `lad_exchange` enum('NSE','BSE') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `lad_trading_mode` enum('SIMULATION','PRACTICEMARKET','REALMARKET') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `lad_cash_allocated` decimal(13, 2) NOT NULL,
  `lad_cash_gain` decimal(13, 2) NOT NULL,
  `lad_cash_left` decimal(13, 2) NOT NULL,
  `lad_last_trade_price` decimal(13, 2) NULL DEFAULT 0.00,
  `lad_last_trade_order_price` decimal(13, 2) NULL DEFAULT 0.00,
  `lad_minimum_price` decimal(13, 2) NOT NULL,
  `lad_extra_cash_generated` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `lad_realized_profit` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `lad_initial_buy_quantity` int NOT NULL,
  `lad_default_buy_sell_quantity` int NOT NULL,
  `lad_target_price` decimal(13, 2) NOT NULL,
  `lad_num_of_steps_above` int NOT NULL,
  `lad_num_of_steps_below` int NOT NULL,
  `lad_cash_needed` decimal(13, 2) NOT NULL,
  `lad_recent_trade_id` int NULL DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `lad_deleted` tinyint NOT NULL DEFAULT 0,
  `lad_initial_buy_price` decimal(13, 2) NOT NULL,
  `lad_current_quantity` int NOT NULL,
  `lad_definition_id` int NULL DEFAULT NULL,
  `lad_initial_buy_executed` tinyint NOT NULL DEFAULT 0,
  `lad_step_size` decimal(13, 2) NOT NULL DEFAULT 1.00,
  `lad_extra_cash_left` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `lad_reinvest_extra_cash` tinyint NULL DEFAULT 0,
  PRIMARY KEY (`lad_id`) USING BTREE,
  INDEX `lad_user_id`(`lad_user_id` ASC) USING BTREE,
  INDEX `lad_position_id`(`lad_position_id` ASC) USING BTREE,
  INDEX `dd_ladders_ibfk_3_idx`(`lad_ticker_id` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 376 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_login_audit`;
CREATE TABLE `dd_login_audit`  (
  `login_audit_id` int NOT NULL AUTO_INCREMENT,
  `type` varchar(25) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `user_id` int NULL DEFAULT NULL,
  `timestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`login_audit_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 2612 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_market_data`;
CREATE TABLE `dd_market_data`  (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `token` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `exchange_type` tinyint NOT NULL,
  `exchange_timestamp` bigint NOT NULL,
  `last_traded_price` decimal(18, 4) NOT NULL,
  `last_traded_quantity` bigint NOT NULL,
  `avg_traded_price` decimal(18, 4) NOT NULL,
  `vol_traded` bigint NOT NULL,
  `open_price_day` decimal(18, 4) NULL DEFAULT NULL,
  `high_price_day` decimal(18, 4) NULL DEFAULT NULL,
  `low_price_day` decimal(18, 4) NULL DEFAULT NULL,
  `close_price` decimal(18, 4) NULL DEFAULT NULL,
  `upper_circuit` decimal(18, 4) NULL DEFAULT NULL,
  `lower_circuit` decimal(18, 4) NULL DEFAULT NULL,
  `fiftytwo_week_high` decimal(18, 4) NULL DEFAULT NULL,
  `fiftytwo_week_low` decimal(18, 4) NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 1 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_new_ticker_list`;
CREATE TABLE `dd_new_ticker_list`  (
  `ticker_id` int NULL DEFAULT NULL,
  `ticker` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_issuer_name` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_exchange` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_sector_name` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_country` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_security_code` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_security_name` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_status` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_group` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_face_value` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_isin_no` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_industry` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_instrument` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_industry_new_name` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_igroup_name` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_isubgroup_name` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ltp_angle_one_present` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_orders`;
CREATE TABLE `dd_orders`  (
  `order_id` int NOT NULL AUTO_INCREMENT,
  `order_type` enum('BUY','SELL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `order_status` enum('CLOSED','CANCELED','PARTIALLY_CLOSED','OPEN','CANCELLED_BY_BROKER','REJECTED_BY_BROKER') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `order_user_id` int NOT NULL,
  `order_position_id` int NULL DEFAULT NULL,
  `order_ladder_id` int NULL DEFAULT NULL,
  `order_automated` tinyint(1) NOT NULL,
  `order_open_price` decimal(13, 2) NOT NULL,
  `order_trading_mode` enum('SIMULATION-PAPER','REALTIME-PAPER','REAL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'SIMULATION-PAPER',
  `order_units` int NOT NULL,
  `order_closed_units` int NOT NULL,
  `order_cash_gain` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `order_realized_profit` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `order_exchange` enum('NSE','BSE') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `order_ticker_id` int NOT NULL,
  `order_stock_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  `order_execution_price` decimal(13, 2) NULL DEFAULT 0.00,
  `order_extra_cash_generated` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `order_ladder_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT '001',
  `order_follow_up` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'Buy & Sell',
  `previous_ladder_order_id` int NULL DEFAULT NULL,
  `next_ladder_order_id` int NULL DEFAULT NULL,
  `cumulative_extra_cash_generated_in_ladder` double NULL DEFAULT NULL,
  `manual_order_trade_id` int NULL DEFAULT NULL,
  `follow_up_price` int NULL DEFAULT NULL,
  `broker_order_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `broker_uid` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `recent_run` int NULL DEFAULT 0,
  `isDeletedOrders` tinyint(1) NULL DEFAULT 0,
  `order_original_id` int NOT NULL,
  `order_cancelled_by_broker` enum('YES','NO') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'NO',
  `broker_gtt_id` int NULL DEFAULT NULL,
  PRIMARY KEY (`order_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 85844 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_orders_auxiliary`;
CREATE TABLE `dd_orders_auxiliary`  (
  `order_id` int NOT NULL AUTO_INCREMENT,
  `order_type` enum('BUY','SELL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `order_status` enum('OPEN','CLOSED','CANCELED') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `order_user_id` int NOT NULL,
  `order_position_id` int NULL DEFAULT NULL,
  `order_ladder_id` int NOT NULL,
  `order_automated` tinyint(1) NOT NULL,
  `order_open_price` decimal(13, 2) NOT NULL,
  `order_trading_mode` enum('SIMULATION','PRACTICEMARKET','REALMARKET') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `order_units` int NOT NULL,
  `order_closed_units` int NOT NULL,
  `order_cash_gain` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `order_realized_profit` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `order_exchange` enum('NSE','BSE') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `order_ticker_id` int NOT NULL,
  `order_stock_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  `order_execution_price` decimal(13, 2) NULL DEFAULT 0.00,
  `order_extra_cash_generated` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `order_ladder_name` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT '001',
  PRIMARY KEY (`order_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 1260 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_orders_trades`;
CREATE TABLE `dd_orders_trades`  (
  `ot_id` int NOT NULL AUTO_INCREMENT,
  `ot_order_type` enum('BUY','SELL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ot_order_id` int NULL DEFAULT NULL,
  `ot_trade_id` int NULL DEFAULT NULL,
  `ot_ladder_id` int NULL DEFAULT NULL,
  `ot_position_id` int NULL DEFAULT NULL,
  `ot_user_id` int NULL DEFAULT NULL,
  `ot_order_units` int NULL DEFAULT 0,
  `ot_trading_mode` enum('SIMULATION','PRACTICEMARKET','REALMARKET') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ot_automated` tinyint(1) NULL DEFAULT NULL,
  `ot_trade_execution_price` decimal(13, 2) NULL DEFAULT 0.00,
  `ot_trade_units` int NULL DEFAULT 0,
  `ot_trade_order_units` int NULL DEFAULT 0,
  `ot_order_closed_units` int NULL DEFAULT 0,
  `ot_cash_gain` decimal(13, 2) NULL DEFAULT 0.00,
  `ot_realized_profit` decimal(13, 2) NULL DEFAULT 0.00,
  `ot_exchange` enum('BSE','NSE') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ot_order_status` enum('OPEN','CLOSED','CANCELED') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'OPEN',
  `ot_trade_buy_price` decimal(13, 2) NULL DEFAULT 0.00,
  `createdAt` date NULL DEFAULT NULL,
  `updatedAt` date NULL DEFAULT NULL,
  `isDeletedOrderTrades` tinyint(1) NULL DEFAULT 0,
  PRIMARY KEY (`ot_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 40677 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_orders_trades_auxiliary`;
CREATE TABLE `dd_orders_trades_auxiliary`  (
  `ot_id` int NOT NULL AUTO_INCREMENT,
  `ot_order_type` enum('BUY','SELL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ot_order_id` int NULL DEFAULT NULL,
  `ot_trade_id` int NULL DEFAULT NULL,
  `ot_ladder_id` int NULL DEFAULT NULL,
  `ot_position_id` int NULL DEFAULT NULL,
  `ot_user_id` int NULL DEFAULT NULL,
  `ot_order_units` int NULL DEFAULT 0,
  `ot_trading_mode` enum('SIMULATION','PRACTICEMARKET','REALMARKET') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ot_automated` tinyint(1) NULL DEFAULT NULL,
  `ot_trade_execution_price` decimal(13, 2) NULL DEFAULT NULL,
  `ot_trade_units` int NULL DEFAULT 0,
  `ot_trade_order_units` int NULL DEFAULT 0,
  `ot_order_closed_units` int NULL DEFAULT 0,
  `ot_cash_gain` decimal(13, 2) NULL DEFAULT 0.00,
  `ot_realized_profit` decimal(13, 2) NULL DEFAULT NULL,
  `ot_exchange` enum('BSE','NSE') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ot_order_status` enum('OPEN','CLOSED','CANCELED') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'OPEN',
  `ot_trade_buy_price` decimal(13, 2) NULL DEFAULT 0.00,
  `createdAt` date NULL DEFAULT NULL,
  `updatedAt` date NULL DEFAULT NULL,
  PRIMARY KEY (`ot_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 1214 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_otp_token`;
CREATE TABLE `dd_otp_token`  (
  `otp_id` int NOT NULL,
  `otp_verify_pass` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `otp_verify_pass_exp` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `otp_email` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_payments`;
CREATE TABLE `dd_payments`  (
  `dpay_id` int NOT NULL AUTO_INCREMENT,
  `dpay_user_id` int NOT NULL,
  `dpay_plan_id` int NOT NULL,
  `dpay_order_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `dpay_payment_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `dpay_amount` decimal(10, 2) NOT NULL,
  `dpay_currency` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'INR',
  `dpay_status` enum('created','successful','failed') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `dpay_payment_mode` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `dpay_payment_date` datetime NULL DEFAULT CURRENT_TIMESTAMP,
  `dpay_ip_address` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `dpay_user_agent` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `dpay_metadata` json NULL,
  PRIMARY KEY (`dpay_id`) USING BTREE,
  UNIQUE INDEX `dpay_order_id`(`dpay_order_id` ASC) USING BTREE,
  INDEX `dpay_plan_id`(`dpay_plan_id` ASC) USING BTREE,
  CONSTRAINT `dd_payments_ibfk_1` FOREIGN KEY (`dpay_plan_id`) REFERENCES `dd_subscription_plans` (`subscription_plan_id`) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE = InnoDB AUTO_INCREMENT = 1 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_platform_analytics`;
CREATE TABLE `dd_platform_analytics`  (
  `platform_analytics_id` int NOT NULL AUTO_INCREMENT,
  `active_watchlist_count` int NOT NULL,
  `created_at` datetime NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`platform_analytics_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 721 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_positions`;
CREATE TABLE `dd_positions`  (
  `postn_id` int NOT NULL AUTO_INCREMENT,
  `postn_total_quantity` int NOT NULL,
  `postn_ticker` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `postn_user_id` int NOT NULL,
  `postn_position_status` enum('OPEN','CLOSED') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `postn_exchange` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `postn_trading_mode` enum('SIMULATION-PAPER','REALTIME-PAPER','REAL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'SIMULATION-PAPER',
  `postn_cash_allocated` decimal(13, 2) NOT NULL,
  `postn_average_purchase_price` decimal(13, 2) NOT NULL,
  `postn_automated` tinyint(1) NOT NULL,
  `postn_cash_gain` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `postn_realized_profit` decimal(13, 2) NULL DEFAULT 0.00,
  `postn_ticker_id` int NOT NULL,
  `postn_cash_left` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `postn_number_of_ladders` int NOT NULL DEFAULT 0,
  `postn_cash_needed` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `postn_extra_cash_generated` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `createdAt` date NOT NULL,
  `updatedAt` date NOT NULL,
  `postn_unsold_stock_cash_gain` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `recent_run` int NULL DEFAULT 0,
  `isDeletedPosition` tinyint(1) NULL DEFAULT 0,
  PRIMARY KEY (`postn_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 2746 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_positions_auxiliary`;
CREATE TABLE `dd_positions_auxiliary`  (
  `postn_id` int NOT NULL AUTO_INCREMENT,
  `postn_total_quantity` int NOT NULL,
  `postn_ticker` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `postn_user_id` int NOT NULL,
  `postn_position_status` enum('OPEN','CLOSED') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `postn_exchange` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `postn_trading_mode` enum('SIMULATION','PRACTICEMARKET','REALMARKET') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `postn_cash_allocated` decimal(13, 2) NOT NULL,
  `postn_average_purchase_price` decimal(13, 2) NOT NULL,
  `postn_automated` tinyint(1) NOT NULL,
  `postn_cash_gain` decimal(13, 2) NOT NULL,
  `postn_realized_profit` decimal(13, 2) NULL DEFAULT 0.00,
  `postn_ticker_id` int NOT NULL,
  `postn_cash_left` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `postn_number_of_ladders` int NOT NULL DEFAULT 0,
  `postn_cash_needed` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `postn_extra_cash_generated` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `createdAt` date NOT NULL,
  `updatedAt` date NOT NULL,
  `postn_unsold_stock_cash_gain` decimal(13, 2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (`postn_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 171 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_razorpay_transactions`;
CREATE TABLE `dd_razorpay_transactions`  (
  `razorpay_transaction_id` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `plan_id` bigint UNSIGNED NOT NULL,
  `razorpay_order_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `amount` decimal(10, 2) NOT NULL,
  `currency` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'INR',
  `receipt_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `status` enum('created','paid','failed','cancelled') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'created',
  `payment_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `payment_method` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `payment_capture` tinyint(1) NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `error_code` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `error_description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `error_source` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `error_step` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `error_reason` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  PRIMARY KEY (`razorpay_transaction_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 43 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_recent_run`;
CREATE TABLE `dd_recent_run`  (
  `RecentUnique_run_id` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `trading_mode` enum('SIMULATION-PAPER','REALTIME-PAPER','REAL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `recent_run_id` bigint NOT NULL,
  PRIMARY KEY (`RecentUnique_run_id`) USING BTREE,
  UNIQUE INDEX `RecentUnique_run_id`(`RecentUnique_run_id` ASC) USING BTREE,
  UNIQUE INDEX `chk_user_trading_mode_limit`(`user_id` ASC, `trading_mode` ASC, `recent_run_id` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 549 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_registration_backups`;
CREATE TABLE `dd_registration_backups`  (
  `reg_id` int NOT NULL,
  `reg_username` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `reg_email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `reg_password` varchar(256) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `reg_mobile` varchar(15) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `reg_mpin` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `reg_status` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `reg_multiple_ladder_support` tinyint(1) NULL DEFAULT 0,
  `reg_trading_status` tinyint(1) NULL DEFAULT 0,
  `reg_datetime` timestamp NULL DEFAULT NULL,
  `reg_token` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `reg_pass_reset_token` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `reg_pass_reset_token_exp` datetime NULL DEFAULT NULL,
  `reg_otp` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `reg_email_verify` tinyint(1) NULL DEFAULT 0,
  `reg_user_city` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `created_from` enum('WEB','MOBILE') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'MOBILE',
  `web_token` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `email_verify_count` int NULL DEFAULT NULL,
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  PRIMARY KEY (`reg_id`) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_registrations`;
CREATE TABLE `dd_registrations`  (
  `reg_id` int NOT NULL AUTO_INCREMENT,
  `reg_username` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `dob` date NULL DEFAULT NULL,
  `reg_email` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT NULL,
  `webinar_email` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT NULL,
  `reg_password` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT NULL,
  `reg_mobile` varchar(15) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT NULL,
  `reg_mpin` varchar(10) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL DEFAULT '',
  `reg_status` enum('ACTIVE','INACTIVE') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT 'ACTIVE',
  `block_timestamp` timestamp NULL DEFAULT NULL,
  `reg_datetime` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `reg_multiple_ladder_support` tinyint(1) NOT NULL DEFAULT 0,
  `reg_trading_status` tinyint(1) NOT NULL DEFAULT 0,
  `reg_pass_reset_token` text CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `reg_pass_reset_token_exp` datetime NULL DEFAULT '0000-00-00 00:00:00',
  `reg_otp` text CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL,
  `reg_email_verify` tinyint NULL DEFAULT 0,
  `reg_user_city` varchar(245) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT NULL,
  `created_from` enum('WEB','MOBILE') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL DEFAULT 'MOBILE',
  `web_token` varchar(245) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `email_verify_count` int NULL DEFAULT 1,
  `reg_country` enum('INDIA','USA') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL DEFAULT 'INDIA',
  `reg_usr_ip_address` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT NULL,
  `country` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT NULL,
  `reg_create_app_account` tinyint NOT NULL,
  `reg_enable_trading` tinyint NOT NULL DEFAULT 1,
  `reg_user_role` enum('USER','ADMIN','SUPERADMIN') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL DEFAULT 'USER',
  `reg_account_status` enum('UNBLOCKED','BLOCKED') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT 'UNBLOCKED',
  `city` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT NULL,
  `region` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT NULL,
  `zip` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT NULL,
  `temporary_or_valid` enum('temporary','valid') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT 'valid',
  `broker_admin` enum('BROKER','ADMIN','') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL DEFAULT '',
  PRIMARY KEY (`reg_id`) USING BTREE,
  UNIQUE INDEX `reg_email_UNIQUE`(`reg_email` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 5595 CHARACTER SET = utf8mb3 COLLATE = utf8mb3_unicode_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_registrations_auxiliary`;
CREATE TABLE `dd_registrations_auxiliary`  (
  `reg_id` int NOT NULL AUTO_INCREMENT,
  `reg_username` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `reg_email` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT NULL,
  `reg_password` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT NULL,
  `reg_mobile` varchar(15) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT NULL,
  `reg_mpin` varchar(10) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL DEFAULT '',
  `reg_status` enum('ACTIVE','INACTIVE') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT 'ACTIVE',
  `reg_datetime` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `reg_multiple_ladder_support` tinyint(1) NOT NULL DEFAULT 0,
  `reg_trading_status` tinyint(1) NOT NULL DEFAULT 0,
  `reg_pass_reset_token` text CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `reg_pass_reset_token_exp` datetime NULL DEFAULT '0000-00-00 00:00:00',
  `reg_otp` text CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL,
  `reg_email_verify` tinyint NULL DEFAULT 0,
  `reg_user_city` varchar(245) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT NULL,
  `created_from` enum('WEB','MOBILE') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL DEFAULT 'MOBILE',
  `web_token` varchar(245) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL,
  `email_verify_count` int NULL DEFAULT 1,
  `reg_country` enum('INDIA','USA') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL DEFAULT 'INDIA',
  `reg_usr_ip_address` varchar(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NULL DEFAULT NULL,
  `reg_create_app_account` tinyint NOT NULL,
  `reg_user_role` enum('USER','ADMIN','SUPERADMIN') CHARACTER SET utf8mb3 COLLATE utf8mb3_unicode_ci NOT NULL DEFAULT 'USER',
  `reg_enable_trading` tinyint NOT NULL DEFAULT 1,
  PRIMARY KEY (`reg_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 1 CHARACTER SET = utf8mb3 COLLATE = utf8mb3_unicode_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_run`;
CREATE TABLE `dd_run`  (
  `run_id` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `userId` int NOT NULL,
  `TradingMode` enum('SIMULATION-PAPER','REALTIME-PAPER','REAL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `Deleted` varchar(3) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'no',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`run_id`) USING BTREE,
  UNIQUE INDEX `run_id`(`run_id` ASC) USING BTREE,
  CONSTRAINT `dd_run_chk_1` CHECK (`Deleted` in (_utf8mb4'yes',_utf8mb4'no'))
) ENGINE = InnoDB AUTO_INCREMENT = 1243 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_sector_list`;
CREATE TABLE `dd_sector_list`  (
  `sec_id` int NOT NULL,
  `sec_name` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_selected_stocks`;
CREATE TABLE `dd_selected_stocks`  (
  `ss_id` int NOT NULL AUTO_INCREMENT,
  `ss_reg_id` int NOT NULL,
  `ss_ticker_id` int NOT NULL,
  `ss_security_code` int NOT NULL,
  `ss_ticker` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ss_isin_no` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ss_simulated_price` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `ss_created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ss_ltp_provided_by_broker` decimal(13, 2) NULL DEFAULT NULL,
  `ss_removed` tinyint NOT NULL DEFAULT 0,
  `ss_exchange` enum('NSE','BSE','NASDAQ','NYSE') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `isDeletedSelectedStocks` tinyint(1) NULL DEFAULT 0,
  `recent_run` int NULL DEFAULT 0,
  `trading_mode` enum('SIMULATION-PAPER','REALTIME-PAPER','REAL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'SIMULATION-PAPER',
  PRIMARY KEY (`ss_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 5407 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_selected_stocks_auxiliary`;
CREATE TABLE `dd_selected_stocks_auxiliary`  (
  `ss_id` int NOT NULL AUTO_INCREMENT,
  `ss_reg_id` int NOT NULL,
  `ss_ticker_id` int NOT NULL,
  `ss_security_code` int NOT NULL,
  `ss_ticker` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ss_isin_no` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ss_simulated_price` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `ss_created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ss_ltp_provided_by_broker` decimal(13, 2) NULL DEFAULT NULL,
  `ss_removed` tinyint NOT NULL DEFAULT 0,
  `ss_exchange` enum('NSE','BSE','NASDAQ','NYSE') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`ss_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 835 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_settlements`;
CREATE TABLE `dd_settlements`  (
  `dset_id` int NOT NULL AUTO_INCREMENT,
  `dset_payment_id` int NOT NULL,
  `dset_user_id` int NOT NULL,
  `dset_plan_id` int NOT NULL,
  `dset_amount` decimal(10, 2) NOT NULL,
  `dset_status` enum('pending','completed','failed') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `dset_trans_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `dset_settlement_date` datetime NULL DEFAULT CURRENT_TIMESTAMP,
  `dset_request_data` json NULL,
  `dset_response_data` json NULL,
  PRIMARY KEY (`dset_id`) USING BTREE,
  INDEX `dset_payment_id`(`dset_payment_id` ASC) USING BTREE,
  INDEX `dset_plan_id`(`dset_plan_id` ASC) USING BTREE,
  CONSTRAINT `dd_settlements_ibfk_1` FOREIGN KEY (`dset_payment_id`) REFERENCES `dd_payments` (`dpay_id`) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT `dd_settlements_ibfk_2` FOREIGN KEY (`dset_plan_id`) REFERENCES `dd_subscription_plans` (`subscription_plan_id`) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE = InnoDB AUTO_INCREMENT = 1 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_stock`;
CREATE TABLE `dd_stock`  (
  `dd_stock_id` int NOT NULL AUTO_INCREMENT,
  `ticker_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ticker_price` decimal(10, 2) NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `number_of_ladder` int NULL DEFAULT NULL,
  `number_of_watchlist` int NULL DEFAULT NULL,
  `ticker_id` int NOT NULL,
  `ticker_exchange` enum('NSE','BSE','NASDAQ','NYSE') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `stock_security_code` int NULL DEFAULT NULL,
  `stock_isin_no` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `angelonenewclosedprice` decimal(10, 2) NULL DEFAULT NULL,
  `Timestamp` timestamp NULL DEFAULT NULL,
  `previous_close` decimal(10, 2) NULL DEFAULT NULL,
  PRIMARY KEY (`dd_stock_id`) USING BTREE,
  INDEX `ticker_security_code_idx`(`stock_security_code` ASC) USING BTREE,
  INDEX `fk_stock_isin_no`(`stock_isin_no` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 668 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_stock_price_history`;
CREATE TABLE `dd_stock_price_history`  (
  `stock_id` int NOT NULL AUTO_INCREMENT,
  `ticker_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `timestamp` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `ticker_exchange` enum('NSE','BSE','NASDAQ','NYSE') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `stock_security_code` int NULL DEFAULT NULL,
  `stock_isin_no` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  `stock_price` decimal(10, 2) NOT NULL,
  PRIMARY KEY (`stock_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 4130802 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_stock_price_insertlog`;
CREATE TABLE `dd_stock_price_insertlog`  (
  `log_id` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `inserted_record_count` int NOT NULL,
  `log_timestamp` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` datetime NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`log_id`) USING BTREE,
  UNIQUE INDEX `log_id`(`log_id` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 240 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_stock_price_range`;
CREATE TABLE `dd_stock_price_range`  (
  `dd_stock_price_range_id` int NOT NULL AUTO_INCREMENT,
  `ticker_id` int NOT NULL,
  `price` decimal(10, 2) NULL DEFAULT NULL,
  `upperCircuitPrice` decimal(10, 2) NULL DEFAULT NULL,
  `lowerCircuitPrice` decimal(10, 2) NULL DEFAULT NULL,
  `ticker_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `ticker_exchange` enum('NSE','BSE','NASDAQ','NYSE') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`dd_stock_price_range_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 53 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_stock_recommended_parameter`;
CREATE TABLE `dd_stock_recommended_parameter`  (
  `dd_srp_id` int NOT NULL AUTO_INCREMENT,
  `target_price_multipler` decimal(10, 2) NULL DEFAULT NULL,
  `steps_size` int NULL DEFAULT NULL,
  `ratio_M_avg_exc_std_norm_exc` decimal(10, 2) NULL DEFAULT NULL,
  `norm_exC` decimal(10, 2) NULL DEFAULT NULL,
  `M_avg_exc_std` decimal(10, 2) NULL DEFAULT NULL,
  `compounded_exc` decimal(10, 2) NULL DEFAULT NULL,
  `per_exc_std` decimal(10, 2) NULL DEFAULT NULL,
  `per_exc_median` decimal(10, 2) NULL DEFAULT NULL,
  `number_of_trade` int NULL DEFAULT NULL,
  `years` int NULL DEFAULT NULL,
  `target__minyear` decimal(10, 2) NULL DEFAULT NULL,
  `steps_minyear` int NULL DEFAULT NULL,
  `min_Years` int NULL DEFAULT NULL,
  `norm_exC_minyear` decimal(10, 2) NULL DEFAULT NULL,
  `number_of_trade_minyear` int NULL DEFAULT NULL,
  `initial_price` decimal(10, 2) NULL DEFAULT NULL,
  `ticker` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  PRIMARY KEY (`dd_srp_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 1703 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_subscription_plans`;
CREATE TABLE `dd_subscription_plans`  (
  `subscription_plan_id` int NOT NULL AUTO_INCREMENT,
  `subscription_plan_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `subscription_plan_amount` int NOT NULL,
  `subscription_plan_description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `createdAt` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`subscription_plan_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 7 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_symbol_list`;
CREATE TABLE `dd_symbol_list`  (
  `sym_id` int NOT NULL,
  `sym_security_code` int NOT NULL,
  `sym_exchange` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'BSE',
  `sym_issuer_name` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `sym_security_id` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `sym_security_name` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `sym_status` varchar(15) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `sym_group` varchar(5) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `sym_face_value` int NOT NULL,
  `sym_isin_no` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `sym_industry` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `sym_instrument` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `sym_sector_name` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `sym_industry_new_name` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `sym_igroup_name` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `sym_isubgroup_name` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ltp_angle_one_present` tinyint NULL DEFAULT 1,
  PRIMARY KEY (`sym_id`) USING BTREE,
  INDEX `idx_sym_security_code`(`sym_security_code` ASC) USING BTREE,
  INDEX `idx_sym_security_id`(`sym_security_id` ASC) USING BTREE,
  INDEX `idx_sym_isin_no`(`sym_isin_no` ASC) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_ticker_list`;
CREATE TABLE `dd_ticker_list`  (
  `ticker_id` int NOT NULL,
  `ticker_security_code` int NOT NULL,
  `ticker_exchange` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'BSE',
  `ticker_issuer_name` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ticker` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ticker_security_name` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ticker_status` varchar(15) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ticker_group` varchar(5) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ticker_face_value` int NOT NULL,
  `ticker_isin_no` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ticker_industry` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ticker_instrument` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ticker_sector_name` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ticker_industry_new_name` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ticker_igroup_name` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ticker_isubgroup_name` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `ltp_angle_one_present` tinyint NULL DEFAULT 1,
  `country` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  PRIMARY KEY (`ticker_id`) USING BTREE,
  INDEX `idx_ticker_isin_no`(`ticker_isin_no` ASC) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_ticker_lists`;
CREATE TABLE `dd_ticker_lists`  (
  `ticker_id` int NULL DEFAULT NULL,
  `ticker` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_issuer_name` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_exchange` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_sector_name` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_country` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_security_code` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_security_name` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_status` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_group` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_face_value` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_isin_no` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_industry` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_instrument` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_industry_new_name` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_igroup_name` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ticker_isubgroup_name` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `ltp_angle_one_present` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_ticker_with_ladder`;
CREATE TABLE `dd_ticker_with_ladder`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `ladder_ticker_id` int NOT NULL,
  `ladder_ticker_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `price` decimal(13, 2) NOT NULL,
  `ladder_count` int NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `watchlist_count` int NOT NULL,
  `selected_ticker_count` int NOT NULL,
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE INDEX `ladder_ticker_name`(`ladder_ticker_name` ASC) USING BTREE,
  UNIQUE INDEX `ladder_ticker_id`(`ladder_ticker_id` ASC) USING BTREE,
  CONSTRAINT `dd_ticker_with_ladder_chk_1` CHECK (`ladder_count` >= 0)
) ENGINE = InnoDB AUTO_INCREMENT = 711 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_trades`;
CREATE TABLE `dd_trades`  (
  `trade_id` int NOT NULL AUTO_INCREMENT,
  `trade_type` enum('BUY','SELL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `trade_status` enum('SETTLED','UNSETTLED') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `trade_position_id` int NULL DEFAULT NULL,
  `trade_user_id` int NULL DEFAULT NULL,
  `trade_ladder_id` int NULL DEFAULT NULL,
  `trade_total_units` int NULL DEFAULT NULL,
  `trade_execution_price` decimal(13, 2) NULL DEFAULT NULL,
  `trade_automated` tinyint(1) NULL DEFAULT NULL,
  `trade_trading_mode` enum('SIMULATION-PAPER','REALTIME-PAPER','REAL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'SIMULATION-PAPER',
  `trade_settled_trade_units` int NULL DEFAULT NULL,
  `trade_cash_gain` decimal(13, 2) NULL DEFAULT NULL,
  `trade_realized_profit` decimal(13, 2) NULL DEFAULT NULL,
  `trade_previous_trade_id` int NULL DEFAULT NULL,
  `trade_exchange` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `trade_ticker_id` int NULL DEFAULT NULL,
  `trade_ticker` varchar(130) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `trade_unsettled_trade_units` int NULL DEFAULT NULL,
  `trade_extra_cash_generated` decimal(13, 2) NOT NULL,
  `createdAt` date NULL DEFAULT NULL,
  `updatedAt` date NULL DEFAULT NULL,
  `next_trade_id` int NULL DEFAULT NULL,
  `trade_ladder_name` varchar(245) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT '001',
  `trade_order_ticket_number` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `recent_run` int NULL DEFAULT 0,
  `isDeleteTrade` tinyint(1) NULL DEFAULT 0,
  PRIMARY KEY (`trade_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 11373 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_trades_auxiliary`;
CREATE TABLE `dd_trades_auxiliary`  (
  `trade_id` int NOT NULL AUTO_INCREMENT,
  `trade_type` enum('BUY','SELL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `trade_status` enum('SETTLED','UNSETTLED') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `trade_position_id` int NULL DEFAULT NULL,
  `trade_user_id` int NULL DEFAULT NULL,
  `trade_ladder_id` int NULL DEFAULT NULL,
  `trade_total_units` int NULL DEFAULT NULL,
  `trade_execution_price` decimal(13, 2) NULL DEFAULT NULL,
  `trade_automated` tinyint(1) NULL DEFAULT NULL,
  `trade_trading_mode` enum('SIMULATION','PRACTICEMARKET','REALMARKET') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `trade_settled_trade_units` int NULL DEFAULT NULL,
  `trade_cash_gain` decimal(13, 2) NULL DEFAULT NULL,
  `trade_realized_profit` decimal(13, 2) NULL DEFAULT NULL,
  `trade_previous_trade_id` int NULL DEFAULT NULL,
  `trade_exchange` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `trade_ticker_id` int NULL DEFAULT NULL,
  `trade_ticker` varchar(130) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `trade_unsettled_trade_units` int NULL DEFAULT NULL,
  `trade_extra_cash_generated` decimal(13, 2) NOT NULL,
  `createdAt` date NULL DEFAULT NULL,
  `updatedAt` date NULL DEFAULT NULL,
  `next_trade_id` int NULL DEFAULT NULL,
  `trade_ladder_name` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT '001',
  PRIMARY KEY (`trade_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 360 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_user_account_details`;
CREATE TABLE `dd_user_account_details`  (
  `account_id` int NOT NULL AUTO_INCREMENT,
  `account_realized_profit` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `account_user_id` int NOT NULL,
  `account_cash_left` decimal(13, 2) NOT NULL DEFAULT 1000000.00,
  `account_cash_deposit` decimal(13, 2) NOT NULL DEFAULT 1000000.00,
  `createdAt` datetime NOT NULL DEFAULT '0000-00-00 00:00:00',
  `updatedAt` datetime NOT NULL DEFAULT '0000-00-00 00:00:00',
  `account_cash_gain` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `account_funds_in_play` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `account_unallocated_cash` decimal(13, 2) NOT NULL DEFAULT 1000000.00,
  `account_cash_left_in_ladders` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `account_cash_needed_for_active_ladders` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `account_extra_cash_left` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `account_extra_cash_generated` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `account_cash_for_new_ladders` decimal(13, 2) NOT NULL DEFAULT 1000000.00,
  `account_unsold_stocks_cash_gain` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `account_selected_tickers_count` int NOT NULL DEFAULT 0,
  `account_active_ladders_count` int NULL DEFAULT 0,
  `account_inactive_ladders_count` int NULL DEFAULT 0,
  `account_unsettled_trades_count` int NULL DEFAULT 0,
  `account_open_orders_count` int NULL DEFAULT 0,
  `account_trading_mode` enum('SIMULATION-PAPER','REALTIME-PAPER','REAL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `account_cash_needed_for_inactive_ladders` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `isAccountDetailsDeleted` tinyint(1) NOT NULL DEFAULT 0,
  `recent_run` int NULL DEFAULT 0,
  PRIMARY KEY (`account_id`) USING BTREE,
  INDEX `fk_account_user_id`(`account_user_id` ASC) USING BTREE,
  CONSTRAINT `fk_account_user_id` FOREIGN KEY (`account_user_id`) REFERENCES `dd_registrations` (`reg_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_user_account_details_user_id` FOREIGN KEY (`account_user_id`) REFERENCES `dd_registrations` (`reg_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB AUTO_INCREMENT = 1964 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_user_account_details_auxiliary`;
CREATE TABLE `dd_user_account_details_auxiliary`  (
  `account_id` int NOT NULL AUTO_INCREMENT,
  `account_realized_profit` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `account_user_id` int NOT NULL,
  `account_cash_left` decimal(13, 2) NOT NULL DEFAULT 1000000.00,
  `account_cash_deposit` decimal(13, 2) NOT NULL DEFAULT 1000000.00,
  `createdAt` datetime NOT NULL DEFAULT '0000-00-00 00:00:00',
  `updatedAt` datetime NOT NULL DEFAULT '0000-00-00 00:00:00',
  `account_cash_gain` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `account_funds_in_play` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `account_unallocated_cash` decimal(13, 2) NOT NULL DEFAULT 1000000.00,
  `account_cash_left_in_ladders` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `account_cash_needed_for_active_ladders` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `account_extra_cash_left` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `account_extra_cash_generated` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `account_cash_for_new_ladders` decimal(13, 2) NOT NULL DEFAULT 1000000.00,
  `account_unsold_stocks_cash_gain` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `account_selected_tickers_count` int NOT NULL DEFAULT 0,
  `account_active_ladders_count` int NULL DEFAULT 0,
  `account_inactive_ladders_count` int NULL DEFAULT 0,
  `account_unsettled_trades_count` int NULL DEFAULT 0,
  `account_open_orders_count` int NULL DEFAULT 0,
  `account_trading_mode` enum('SIMULATION','PRACTICEMARKET','REALMARKET') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'SIMULATION',
  `account_unsold_stock_cash_gain` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `account_cash_needed_for_inactive_ladders` decimal(13, 2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (`account_id`) USING BTREE,
  INDEX `fk_account_user_id`(`account_user_id` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 1 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_user_activity`;
CREATE TABLE `dd_user_activity`  (
  `act_id` int NOT NULL AUTO_INCREMENT,
  `act_message_title` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `act_user_id` int NOT NULL,
  `act_message_subtitle` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `act_timestamp` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `act_type` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `act_lad_id` int NULL DEFAULT NULL,
  `recent_run` int NULL DEFAULT 0,
  `isDeleteUserActivity` tinyint(1) NULL DEFAULT 0,
  `activity_trading_mode` enum('SIMULATION-PAPER','REALTIME-PAPER','REAL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'SIMULATION-PAPER',
  `act_title_color` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `act_level` int NULL DEFAULT NULL,
  PRIMARY KEY (`act_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 2822471 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_user_activity_auxiliary`;
CREATE TABLE `dd_user_activity_auxiliary`  (
  `act_id` int NOT NULL AUTO_INCREMENT,
  `act_message_title` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `act_user_id` int NOT NULL,
  `act_message_subtitle` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `act_timestamp` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `act_type` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `act_lad_id` int NULL DEFAULT NULL,
  PRIMARY KEY (`act_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 26452 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_user_add_data_webScope`;
CREATE TABLE `dd_user_add_data_webScope`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `task` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `created_at` datetime NULL DEFAULT CURRENT_TIMESTAMP,
  `is_done` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 27 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_user_configurations`;
CREATE TABLE `dd_user_configurations`  (
  `user_configuration_id` int NOT NULL AUTO_INCREMENT,
  `reg_id` int NOT NULL,
  `trading_mode` enum('SIMULATION-PAPER','REALTIME-PAPER','REAL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'SIMULATION-PAPER',
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  `broker_id` int NULL DEFAULT NULL,
  PRIMARY KEY (`user_configuration_id`) USING BTREE,
  INDEX `fk_reg_id`(`reg_id` ASC) USING BTREE,
  CONSTRAINT `fk_reg_id` FOREIGN KEY (`reg_id`) REFERENCES `dd_registrations` (`reg_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB AUTO_INCREMENT = 944 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_user_stock`;
CREATE TABLE `dd_user_stock`  (
  `us_id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `us_ticker` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `us_ticker_security_code` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `us_ticker_id` int NOT NULL,
  `us_ticker_isin_no` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `us_ticker_exchange` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `us_number_of_ladder` int NULL DEFAULT 0,
  `us_number_of_watchlist` int NULL DEFAULT 0,
  `us_simulated_price` decimal(10, 2) NULL DEFAULT NULL,
  `us_simulated_number_of_ladder` int NULL DEFAULT 0,
  `us_real_time_number_of_ladder` int NULL DEFAULT 0,
  `us_real_number_of_ladder` int NULL DEFAULT 0,
  `us_created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `us_updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `recent_run` int NULL DEFAULT 0,
  `isDeleteUserStock` tinyint(1) NULL DEFAULT 0,
  `trading_mode` enum('SIMULATION-PAPER','REALTIME-PAPER','REAL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'SIMULATION-PAPER',
  PRIMARY KEY (`us_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 2983 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_user_webinar`;
CREATE TABLE `dd_user_webinar`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(256) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `phone` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `webinar` enum('YES','NO') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'NO',
  `webinar_response` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `response_date` datetime NULL DEFAULT NULL,
  `webinar_date` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `referred_by` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `email_verify` tinyint(1) NOT NULL DEFAULT 0,
  `signup_type` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at_recorded` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `verification_code` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `webotp` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `send_email` tinyint(1) NULL DEFAULT 0,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 1228 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_versions`;
CREATE TABLE `dd_versions`  (
  `version_id` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `frontend` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `backend` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `database_version` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `frontend_description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `backend_description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `database_description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  PRIMARY KEY (`version_id`) USING BTREE,
  UNIQUE INDEX `version_id`(`version_id` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 2 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_visitor_combined`;
CREATE TABLE `dd_visitor_combined`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(256) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `phone` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `webinar` enum('YES','NO') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'NO',
  `webinar_response` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `webinar_date` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `referred_by` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `email_verify` tinyint(1) NOT NULL DEFAULT 0,
  `signup_type` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 392 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_visitor_combined_backup`;
CREATE TABLE `dd_visitor_combined_backup`  (
  `id` int NOT NULL DEFAULT 0,
  `name` varchar(256) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `phone` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `webinar` enum('YES','NO') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'NO',
  `webinar_response` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `webinar_date` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `referred_by` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `email_verify` tinyint(1) NOT NULL DEFAULT 0,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_watchlist`;
CREATE TABLE `dd_watchlist`  (
  `wl_id` int NOT NULL AUTO_INCREMENT,
  `wl_reg_id` int NULL DEFAULT NULL,
  `wl_ticker_id` int NULL DEFAULT NULL,
  `wl_security_code` int NULL DEFAULT NULL,
  `wl_ticker` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `wl_isin_no` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `wl_simulated_price` decimal(10, 2) NOT NULL DEFAULT 0.00,
  `wl_created_at` datetime NULL DEFAULT CURRENT_TIMESTAMP,
  `wl_ltp_provided_by_broker` decimal(10, 2) NULL DEFAULT NULL,
  `wl_removed` tinyint NOT NULL DEFAULT 0,
  `wl_exchange` enum('NSE','BSE','NASDAQ','NYSE') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `recent_run` int NULL DEFAULT 0,
  `isDeleteWatchList` tinyint(1) NULL DEFAULT 0,
  `trading_mode` enum('SIMULATION-PAPER','REALTIME-PAPER','REAL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'SIMULATION-PAPER',
  PRIMARY KEY (`wl_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 2366 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_Personnel`;
CREATE TABLE `dd_web_Personnel`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `Name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `Role` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `Department` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `Manager` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `CompanyEmail` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `PhoneNumber` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `image` blob NULL,
  `CreatedAt` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 102 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_about_instructors`;
CREATE TABLE `dd_web_about_instructors`  (
  `about_id` int NOT NULL AUTO_INCREMENT,
  `about_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `about_designation` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `about_bio` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `about_image` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `instructor_id` int NOT NULL,
  PRIMARY KEY (`about_id`) USING BTREE,
  UNIQUE INDEX `about_id`(`about_id` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 9 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_aboutus`;
CREATE TABLE `dd_web_aboutus`  (
  `about_id` int NOT NULL AUTO_INCREMENT,
  `about_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `about_designation` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `about_bio` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `about_image` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`about_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 24 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_admin_login`;
CREATE TABLE `dd_web_admin_login`  (
  `admin_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `admin_username` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `admin_password` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `admin_role` enum('admin','superadmin') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `admin_status` enum('active','inactive') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'active',
  PRIMARY KEY (`admin_id`) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_blacklisted_token`;
CREATE TABLE `dd_web_blacklisted_token`  (
  `web_blt_id` int NOT NULL AUTO_INCREMENT,
  `web_blt` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  PRIMARY KEY (`web_blt_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 19 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_blockEmail_registrationTabel`;
CREATE TABLE `dd_web_blockEmail_registrationTabel`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `timestamp` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 499 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_blockEmailsOf_loginAudit`;
CREATE TABLE `dd_web_blockEmailsOf_loginAudit`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `timestamp` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE INDEX `email`(`email` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 74 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_candidate_resume`;
CREATE TABLE `dd_web_candidate_resume`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `job_id` int NOT NULL,
  `first_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `last_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `mobile_number` varchar(15) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `resume_url` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`) USING BTREE,
  INDEX `job_id`(`job_id` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 21 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_contact_us`;
CREATE TABLE `dd_web_contact_us`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `address` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `contact_no` varchar(15) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `comment` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 430017 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_faq`;
CREATE TABLE `dd_web_faq`  (
  `faqid` int NOT NULL AUTO_INCREMENT,
  `faq_code` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `question` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `answer` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `faq_status` int NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`faqid`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 2 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_faqs`;
CREATE TABLE `dd_web_faqs`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `question` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `answer` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 29 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_filtered_ip_address_from_table`;
CREATE TABLE `dd_web_filtered_ip_address_from_table`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `ip_address` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `created_at` datetime NOT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 6 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_home_slider`;
CREATE TABLE `dd_web_home_slider`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `ip_address` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `country` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `region` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `city` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `question` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `answer` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `user_agent` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `timestamp` datetime NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 47 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_insert_ip_address_geolocation_of_registered_users`;
CREATE TABLE `dd_web_insert_ip_address_geolocation_of_registered_users`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `ip_address` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `city` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `region` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `country` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `latitude` decimal(10, 7) NULL DEFAULT NULL,
  `longitude` decimal(10, 7) NULL DEFAULT NULL,
  `created_at` datetime NOT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 280 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_instructors_Videos`;
CREATE TABLE `dd_web_instructors_Videos`  (
  `vidid` int NOT NULL AUTO_INCREMENT,
  `vid_code` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `caption` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `video` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `title` varchar(405) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `vidnum` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `recorded_at` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `duration` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`vidid`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 159 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_internal_faq`;
CREATE TABLE `dd_web_internal_faq`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `query` text CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `answer` text CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 80 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_general_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_internal_product_faq`;
CREATE TABLE `dd_web_internal_product_faq`  (
  `sr_no` int NOT NULL AUTO_INCREMENT COMMENT 'Serial Number',
  `query` text CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL COMMENT 'FAQ Query',
  `answer` text CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL COMMENT 'FAQ Answer',
  PRIMARY KEY (`sr_no`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 65 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_general_ci COMMENT = 'Table for internal FAQs' ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_internal_strategy_faq`;
CREATE TABLE `dd_web_internal_strategy_faq`  (
  `sr-no` int NOT NULL AUTO_INCREMENT,
  `query` text CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `answer` text CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  PRIMARY KEY (`sr-no`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 34 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_general_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_investor_customer`;
CREATE TABLE `dd_web_investor_customer`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `phone` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `referred_by` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `verification_code` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `email_verify` tinyint NULL DEFAULT 0,
  `inveotp` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE INDEX `email_UNIQUE`(`email` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 1105 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_ip_address_geolocation`;
CREATE TABLE `dd_web_ip_address_geolocation`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `ip_address` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `city` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `region` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `country` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `latitude` float NULL DEFAULT NULL,
  `longitude` float NULL DEFAULT NULL,
  `video_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `email` varchar(256) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `reg_username` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `reg_email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `video_title` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 2194 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_ip_address_location`;
CREATE TABLE `dd_web_ip_address_location`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `ip_address` varchar(45) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  `city` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  `region` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  `country` varchar(100) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  `latitude` float NOT NULL,
  `longitude` float NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `video_id` varchar(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 211 CHARACTER SET = utf8mb3 COLLATE = utf8mb3_general_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_ip_geolocation_store_who_access_Ads_without_login`;
CREATE TABLE `dd_web_ip_geolocation_store_who_access_Ads_without_login`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `ip_address` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `city` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `region` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `country` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `latitude` decimal(10, 7) NULL DEFAULT NULL,
  `longitude` decimal(10, 7) NULL DEFAULT NULL,
  `created_at` datetime NOT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 41 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_ip_geolocation_store_who_access_Talk_without_login`;
CREATE TABLE `dd_web_ip_geolocation_store_who_access_Talk_without_login`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `ip_address` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `city` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `region` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `country` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `latitude` decimal(10, 7) NULL DEFAULT NULL,
  `longitude` decimal(10, 7) NULL DEFAULT NULL,
  `created_at` datetime NOT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 11 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_ip_geolocation_store_who_access_instructors_videos`;
CREATE TABLE `dd_web_ip_geolocation_store_who_access_instructors_videos`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `reg_id` int NOT NULL,
  `ip_address` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `city` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `region` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `country` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `latitude` decimal(10, 7) NULL DEFAULT NULL,
  `longitude` decimal(10, 7) NULL DEFAULT NULL,
  `created_at` datetime NOT NULL,
  PRIMARY KEY (`id`) USING BTREE,
  INDEX `fk_ins_reg_id`(`reg_id` ASC) USING BTREE,
  CONSTRAINT `fk_ins_reg_id` FOREIGN KEY (`reg_id`) REFERENCES `dd_registrations` (`reg_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB AUTO_INCREMENT = 41 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_ip_geolocation_who_access_15_min_video_without_login`;
CREATE TABLE `dd_web_ip_geolocation_who_access_15_min_video_without_login`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `ip_address` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `city` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `region` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `country` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `latitude` decimal(10, 7) NULL DEFAULT NULL,
  `longitude` decimal(10, 7) NULL DEFAULT NULL,
  `created_at` datetime NOT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 41 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_ip_geolocation_who_access_30_min_video_without_login`;
CREATE TABLE `dd_web_ip_geolocation_who_access_30_min_video_without_login`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `ip_address` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `city` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `region` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `country` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `latitude` decimal(10, 7) NULL DEFAULT NULL,
  `longitude` decimal(10, 7) NULL DEFAULT NULL,
  `created_at` datetime NOT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 18 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_jobs`;
CREATE TABLE `dd_web_jobs`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `title` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `location` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `description` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `requirements` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `responsibilities` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `salary` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `created_at` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `updated_at` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `job_type` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `openings` int NOT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 18 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_notify_about_me`;
CREATE TABLE `dd_web_notify_about_me`  (
  `web_notify_me_id` int NOT NULL AUTO_INCREMENT,
  `web_user_notify_about_list` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  PRIMARY KEY (`web_notify_me_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 5 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_remainder_email_responses`;
CREATE TABLE `dd_web_remainder_email_responses`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `response` enum('yes','no') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 28 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_schedule_meeting`;
CREATE TABLE `dd_web_schedule_meeting`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `fullName` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `fromDateTime` datetime NOT NULL,
  `toDateTime` datetime NOT NULL,
  `title` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `duration` enum('15mins','30mins','60mins') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `city` varchar(245) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'undefined',
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 223 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_scope`;
CREATE TABLE `dd_web_scope`  (
  `Feature` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Priority` int NULL DEFAULT NULL,
  `Microservice` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Status` tinyint(1) NOT NULL DEFAULT 0,
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `estimated_time` float NULL DEFAULT NULL,
  `actual_time` int NULL DEFAULT NULL,
  `executor` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `image` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `deleted` tinyint(1) NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 379 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_scope_for_user`;
CREATE TABLE `dd_web_scope_for_user`  (
  `Feature` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Priority` int NULL DEFAULT NULL,
  `Microservice` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Status` tinyint(1) NOT NULL DEFAULT 0,
  `id` int NOT NULL AUTO_INCREMENT,
  `estimated_time` float NULL DEFAULT NULL,
  `actual_time` int NULL DEFAULT NULL,
  `executor` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `image` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `Name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 385 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_selected_interested_in`;
CREATE TABLE `dd_web_selected_interested_in`  (
  `interestedin_id` int NOT NULL AUTO_INCREMENT,
  `web_user_id` int NOT NULL,
  `web_interested_in_id` int NOT NULL,
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  `is_active` tinyint(1) NULL DEFAULT 1,
  PRIMARY KEY (`interestedin_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 1851 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_selected_notify_me`;
CREATE TABLE `dd_web_selected_notify_me`  (
  `web_selected_notify_me_id` int NOT NULL AUTO_INCREMENT,
  `web_user_id` int NOT NULL,
  `web_notify_me_id` int NOT NULL,
  `createdAt` datetime NOT NULL,
  `updatedAt` datetime NOT NULL,
  `is_active` tinyint NULL DEFAULT 1,
  PRIMARY KEY (`web_selected_notify_me_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 2176 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_signup_page_visit_ip_address_geolocation`;
CREATE TABLE `dd_web_signup_page_visit_ip_address_geolocation`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `ip_address` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `city` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `region` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `country` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `latitude` decimal(10, 7) NULL DEFAULT NULL,
  `longitude` decimal(10, 7) NULL DEFAULT NULL,
  `created_at` datetime NOT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 1016 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_spreadsheet_long_video`;
CREATE TABLE `dd_web_spreadsheet_long_video`  (
  `vidid` int NOT NULL AUTO_INCREMENT,
  `caption` varchar(250) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `vidnum` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `picnum` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`vidid`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 3 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_status`;
CREATE TABLE `dd_web_status`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `department` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `update_text` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `update_date` date NOT NULL,
  `participants` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `current` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 57 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_store_login_ip`;
CREATE TABLE `dd_web_store_login_ip`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `ip_address` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `city` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `region` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `country` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `latitude` decimal(10, 7) NULL DEFAULT NULL,
  `longitude` decimal(10, 7) NULL DEFAULT NULL,
  `created_at` datetime NOT NULL,
  `is_successful` tinyint(1) NULL DEFAULT 0,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 837 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_talk_videos`;
CREATE TABLE `dd_web_talk_videos`  (
  `vidid` int NOT NULL AUTO_INCREMENT,
  `vid_code` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `caption` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `video` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `title` varchar(405) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `vidnum` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `picnum` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`vidid`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 23 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_user_details`;
CREATE TABLE `dd_web_user_details`  (
  `web_user_id` int NOT NULL AUTO_INCREMENT,
  `web_user_email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `web_user_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `web_user_city` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `web_user_phone` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `web_password` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `verified_email` tinyint(1) NOT NULL DEFAULT 0,
  `token` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`web_user_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 30 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_user_interestedin_list`;
CREATE TABLE `dd_web_user_interestedin_list`  (
  `dd_web_user_interestedin_listid` int NOT NULL,
  `interestedin_list` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`dd_web_user_interestedin_listid`) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_user_login_logs`;
CREATE TABLE `dd_web_user_login_logs`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `reg_username` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `reg_email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `user_ip` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `login_time` datetime NOT NULL,
  `city` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `region` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `zip` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `country` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `status` enum('SUCCESS','FAILED','TEMPORARY','EMAIL_NOT_VERIFIED') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 4949 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_user_notify_list`;
CREATE TABLE `dd_web_user_notify_list`  (
  `dd_web_user_notify_listid` int NOT NULL,
  `notify_list` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`dd_web_user_notify_listid`) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_user_webinar_backup`;
CREATE TABLE `dd_web_user_webinar_backup`  (
  `id` int NOT NULL DEFAULT 0,
  `name` varchar(256) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `phone` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `webinar` enum('YES','NO') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'NO',
  `webinar_response` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `webinar_date` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `webinar_timing` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `referred_by` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `email_verify` tinyint(1) NOT NULL DEFAULT 0,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_vc`;
CREATE TABLE `dd_web_vc`  (
  `vc_id` bigint NOT NULL AUTO_INCREMENT,
  `id` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `firstname` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `lastname` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `contactType` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `jobTitle` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `gender` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `description` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `birthday` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `favoriteEmail` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `emails` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `favoriteUrl` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `urls` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `favoritePhone` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `phones` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `favoriteAddress` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `addresses` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `companies` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `lastInteraction` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `nbInteractions` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `groups` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `FacebookLink` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `FoundingYear` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `FundDescription` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Fundfocus` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Fundstage` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Fundtype` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `LinkedInLink` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Location` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `NumberofExits` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `NumberofInvestments` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Portfoliocompanies` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `TwitterLink` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  PRIMARY KEY (`vc_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 2459 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_vc_email`;
CREATE TABLE `dd_web_vc_email`  (
  `vc_id` bigint NOT NULL AUTO_INCREMENT,
  `id` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `firstname` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `lastname` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `contactType` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Email` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `favoriteUrl` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `urls` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `favoritePhone` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `phones` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `favoriteAddress` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `addresses` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `companies` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `lastInteraction` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `group_name` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `nbInteractions` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `FacebookLink` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `FoundingYear` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `FundDescription` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Fundfocus` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Fundstage` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Fundtype` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `LinkedInLink` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Location` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `NumberofExits` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `NumberofInvestments` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `Portfoliocompanies` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `TwitterLink` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `gender` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `jobTitle` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  PRIMARY KEY (`vc_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 2209 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_vc_email_backup`;
CREATE TABLE `dd_web_vc_email_backup`  (
  `vc_id` bigint NOT NULL DEFAULT 0,
  `id` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `firstname` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `lastname` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `contactType` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Email` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `favoriteUrl` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `urls` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `favoritePhone` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `phones` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `favoriteAddress` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `addresses` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `companies` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `lastInteraction` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `group_name` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `nbInteractions` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `FacebookLink` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `FoundingYear` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `FundDescription` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Fundfocus` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Fundstage` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Fundtype` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `LinkedInLink` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `Location` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `NumberofExits` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `NumberofInvestments` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `Portfoliocompanies` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `TwitterLink` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `gender` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `jobTitle` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_videos_access_without_login_ip_store`;
CREATE TABLE `dd_web_videos_access_without_login_ip_store`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `ip_address` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `city` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `region` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `country` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'N/A',
  `latitude` decimal(10, 7) NULL DEFAULT NULL,
  `longitude` decimal(10, 7) NULL DEFAULT NULL,
  `created_at` datetime NOT NULL,
  `video_page` varchar(256) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 2210 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_webScope`;
CREATE TABLE `dd_web_webScope`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `task` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `created_at` datetime NULL DEFAULT CURRENT_TIMESTAMP,
  `username` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 135 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_webinar_backupp`;
CREATE TABLE `dd_web_webinar_backupp`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `all_email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `phone_number` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `created_at` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `webinar` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `webinar_date` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `referred_by` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `email_verify` tinyint(1) NULL DEFAULT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 1277 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `dd_web_webinar_updated`;
CREATE TABLE `dd_web_webinar_updated`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `phone_number` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `webinar` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `webinar_date` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `referred_by` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `email_verify` tinyint(1) NULL DEFAULT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 1277 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `development_team_updates`;
CREATE TABLE `development_team_updates`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `team` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `update` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `app_update` tinyint(1) NOT NULL DEFAULT 0,
  `web_update` tinyint(1) NOT NULL DEFAULT 0,
  `date_and_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `image` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 25 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `ladders`;
CREATE TABLE `ladders`  (
  `lad_id` bigint UNSIGNED NOT NULL AUTO_INCREMENT,
  `lad_user_id` bigint UNSIGNED NOT NULL,
  `lad_definition_id` bigint UNSIGNED NULL DEFAULT NULL,
  `lad_position_id` bigint UNSIGNED NULL DEFAULT NULL,
  `lad_ticker` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `lad_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `lad_status` enum('ACTIVE','INACTIVE','CASH-EMPTY') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'INACTIVE',
  `lad_ticker_id` bigint UNSIGNED NOT NULL,
  `lad_exchange` enum('NSE','BSE') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `lad_trading_mode` enum('SIMULATION-PAPER','REALTIME-PAPER','REAL') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `lad_cash_allocated` decimal(13, 2) NOT NULL,
  `lad_step_size` decimal(13, 2) NOT NULL DEFAULT 1.00,
  `lad_cash_gain` decimal(13, 2) NOT NULL,
  `lad_cash_left` decimal(13, 2) NOT NULL,
  `lad_last_trade_price` decimal(13, 2) NULL DEFAULT NULL,
  `lad_last_trade_order_price` decimal(13, 2) NULL DEFAULT NULL,
  `lad_minimum_price` decimal(13, 2) NOT NULL,
  `lad_extra_cash_generated` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `lad_realized_profit` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `lad_initial_buy_quantity` bigint NOT NULL,
  `lad_default_buy_sell_quantity` bigint NOT NULL,
  `lad_target_price` decimal(13, 2) NOT NULL,
  `lad_num_of_steps_above` double NOT NULL,
  `lad_num_of_steps_below` bigint NOT NULL,
  `lad_cash_needed` decimal(13, 2) NOT NULL,
  `lad_initial_buy_price` decimal(13, 2) NOT NULL,
  `target_price_multiplier` decimal(13, 2) NOT NULL,
  `lad_unsold_stock_cash_gain` decimal(13, 2) NOT NULL DEFAULT 0.00,
  `lad_current_quantity` bigint NOT NULL,
  `lad_initial_buy_executed` bigint NOT NULL DEFAULT 0,
  `lad_recent_trade_id` bigint UNSIGNED NULL DEFAULT NULL,
  `lad_reinvest_extra_cash` tinyint(1) NULL DEFAULT 0,
  `continue_trading_after_hitting_target_price` tinyint(1) NULL DEFAULT 0,
  `lad_deleted` tinyint(1) NULL DEFAULT 0,
  `lad_recent_order_id` bigint UNSIGNED NULL DEFAULT NULL,
  `merged_with_lad_ids` json NULL,
  `no_of_orders` bigint NULL DEFAULT NULL,
  `lad_cash_assigned` decimal(13, 2) NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `recent_run` bigint NULL DEFAULT 0,
  PRIMARY KEY (`lad_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 1 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `tbl_aboutus`;
CREATE TABLE `tbl_aboutus`  (
  `abt_id` int NOT NULL AUTO_INCREMENT,
  `abt_title` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `abt_desc` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `abt_image` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `abth_image` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`abt_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 2 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `tbl_blog`;
CREATE TABLE `tbl_blog`  (
  `blog_id` int NOT NULL AUTO_INCREMENT,
  `blog_name` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `blog_desc` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `blog_image` varchar(256) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `blog_date` timestamp NOT NULL,
  `blog_url` varchar(256) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`blog_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 25 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `tbl_testimonial`;
CREATE TABLE `tbl_testimonial`  (
  `tes_id` int NOT NULL AUTO_INCREMENT,
  `tes_name` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `tes_desc` varchar(1000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`tes_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 29 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `users`;
CREATE TABLE `users`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `password` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `role` enum('instructor','admin') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `name` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `age` bigint NULL DEFAULT NULL,
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE INDEX `email`(`email` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 2 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;




DROP TABLE IF EXISTS `whatsapp_grp_invitation`;
CREATE TABLE `whatsapp_grp_invitation`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 537 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

SET FOREIGN_KEY_CHECKS = 1;
