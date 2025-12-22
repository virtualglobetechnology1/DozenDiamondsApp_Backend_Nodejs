const sharekhanModifyOrder = async (modifyOrderObject, orderObject) => {
    try {
        console.log(
            "\n========== SHAREKHAN MODIFY ORDER METHOD CALLED ==========\n"
        );
        console.log(
            "📥 Modify Payload Received:",
            modifyOrderObject,
            "\n📦 Existing DB Order:",
            orderObject
        );

        /* -------------------- VALIDATION -------------------- */
        const requiredFields = [
            "orderId",
            "customerId",
            "scripCode",
            "tradingSymbol",
            "exchange",
            "transactionType",
            "quantity",
            "userID",
        ];

        const inputFields = Object.keys(modifyOrderObject);
        const isValidated = requiredFields.every(field =>
            inputFields.includes(field)
        );

        if (!isValidated) {
            throw new BadRequestError(
                `Missing required parameters. Required: ${requiredFields.join(", ")}`
            );
        }

        /* -------------------- DESTRUCTURE INPUT -------------------- */
        const {
            orderId,
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty,
            executedQty,
            price,
            triggerPrice,
            rmsCode,
            afterHour,
            orderType,
            channelUser,
            validity,
            requestType,
            productType,
            userID,
        } = modifyOrderObject;

        /* -------------------- FETCH BROKER -------------------- */
        console.log("[STEP] Fetching Sharekhan Broker Details...");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!broker) {
            throw new NotFoundError("Sharekhan account not found.");
        }

        const accessToken = broker?.broker_other_details?.accessToken;

        if (!accessToken) {
            throw new BadRequestError(
                "Sharekhan access token missing. Please login again."
            );
        }

        /* -------------------- BUILD PAYLOAD -------------------- */
        const remoteModifyId = crypto.randomUUID();

        const payload = {
            orderId,
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty: disclosedQty || 0,
            executedQty: executedQty || 0,
            price: price || "0",
            triggerPrice: triggerPrice || "0",
            rmsCode: rmsCode || "ANY",
            afterHour: afterHour || "N",
            orderType: orderType || "NORMAL",
            channelUser: channelUser || "API",
            validity: validity || "GFD",
            requestType: requestType || "MODIFY",
            productType: productType || "INVESTMENT",
            remarks: remoteModifyId,
        };

        console.log("📤 Sharekhan Modify Payload:", payload);

        /* -------------------- API CALL -------------------- */
        const response = await axios.post(
            SHAREKHAN_MODIFY_ORDER_API,
            payload,
            {
                headers: {
                    "Content-Type": "application/json",
                    "access-token": accessToken,
                    "api-key": apiKey,
                },
            }
        );

        console.log("📥 Sharekhan Modify Response:", response.data);

        /* -------------------- RESPONSE HANDLING -------------------- */
        if (
            response?.data?.status === 200 ||
            response?.data?.status === "success" ||
            response?.data?.message?.includes("Success")
        ) {
            return {
                success: true,
                ...response.data,
                remoteModifyId,
                remoteOrderId: orderObject?.broker_uid || null,
            };
        }

        return {
            success: false,
            ...response.data,
        };

    } catch (error) {
        console.error("\n❌ SHAREKHAN MODIFY METHOD ERROR");
        console.error("Error Message:", error.message);
        if (error.response) {
            console.error("API Error:", error.response.data);
        }
        console.error("=========================================\n");
        throw error;
    }
};


const sharekhanCancelOrder = async (orderId, userID) => {
    try {
        console.log("🟡 SHAREKHAN CANCEL ORDER CALLED", { orderId, userID });

        /* -------------------- VALIDATION -------------------- */
        if (!orderId) {
            throw new BadRequestError("Missing required parameter: orderId");
        }

        if (!userID) {
            throw new BadRequestError("Missing required parameter: userID");
        }

        /* -------------------- FETCH ORDER FROM DB -------------------- */
        const order = await dd_orders.findOne({
            where: { id: orderId, user_id: userID },
            raw: true
        });

        if (!order) {
            throw new NotFoundError("Order not found in database");
        }

        /* -------------------- FETCH BROKER -------------------- */
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true
        });

        if (!broker) {
            throw new NotFoundError("Sharekhan account not found for this user");
        }

        const accessToken = broker?.broker_other_details?.accessToken;

        if (!accessToken) {
            throw new BadRequestError(
                "Sharekhan access token missing. Please login again."
            );
        }

        /* -------------------- BUILD CANCEL PAYLOAD -------------------- */
        const payload = {
            orderId: String(order.broker_order_id),
            customerId: String(order.customer_id),
            scripCode: Number(order.scrip_code),
            tradingSymbol: order.trading_symbol,
            exchange: order.exchange,
            transactionType: order.transaction_type,
            quantity: Number(order.quantity),
            disclosedQty: Number(order.disclosed_qty || 0),
            executedQty: Number(order.executed_qty || 0),
            price: String(order.price || "0"),
            triggerPrice: String(order.trigger_price || "0"),
            rmsCode: order.rms_code,
            afterHour: order.after_hour || "N",
            orderType: order.order_type,
            channelUser: "API",
            validity: order.validity,
            requestType: "CANCEL",
            productType: order.product_type
        };

        console.log("📤 SHAREKHAN CANCEL PAYLOAD:", payload);

        /* -------------------- API CALL -------------------- */
        const response = await axios.post(
            SHAREKHAN_CANCEL_ORDER_API,
            payload,
            {
                headers: {
                    "Content-Type": "application/json",
                    "access-token": accessToken,
                    "api-key": apiKey
                }
            }
        );

        console.log("📥 SHAREKHAN CANCEL RESPONSE:", response.data);

        /* -------------------- RESPONSE HANDLING -------------------- */
        if (
            response?.data?.status === 200 ||
            response?.data?.status === "SUCCESS" ||
            response?.data?.message?.includes("Success")
        ) {
            return {
                success: true,
                message: "Order cancelled successfully ✅",
                data: response.data
            };
        }

        return {
            success: false,
            message: "Sharekhan cancel order failed ❌",
            data: response.data
        };

    } catch (error) {
        console.error(
            "❌ SHAREKHAN CANCEL ORDER ERROR:",
            error.response?.data || error.message
        );
        throw error;
    }
};


const sharekhanPlaceGTTOrder = async (placeGTTOrderObject, orderObject) => {
    try {
        console.log("\n========== SHAREKHAN PLACE GTT ORDER METHOD CALLED ==========\n");
        console.log("📥 Incoming GTT Order Object:", placeGTTOrderObject);

        // ✅ REQUIRED FIELD VALIDATION
        const requiredFields = [
            "customerId",
            "scripCode",
            "tradingSymbol",
            "exchange",
            "transactionType",
            "quantity",
            "price",
            "triggerPrice",
            "channelUser",
            "productType",
            "gtdd"
        ];

        const payloadKeys = Object.keys(placeGTTOrderObject);
        const isValidated = requiredFields.every(field => payloadKeys.includes(field));

        if (!isValidated) {
            throw new BadRequestError(`Missing required parameters: ${requiredFields.join(", ")}`);
        }

        const {
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty,
            price,
            triggerPrice,
            rmsCode,
            afterHour,
            orderType,
            channelUser,
            gtdd,
            productType,
            userID
        } = placeGTTOrderObject;

        // ✅ Fetch broker details
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true
        });
        if (!broker) throw new NotFoundError("Sharekhan account not found.");

        const accessToken = broker?.broker_other_details?.accessToken;
        if (!accessToken) throw new BadRequestError("Sharekhan access token missing. Please login again.");

        const remoteOrderId = crypto.randomUUID();
        console.log("[STEP] Generated Remote Order ID:", remoteOrderId);

        // 🔒 Force GTT payload
        const payload = {
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty: disclosedQty || 0,
            price,
            triggerPrice,
            rmsCode: rmsCode || "ANY",
            afterHour: afterHour || "N",
            orderType: orderType || "NORMAL",
            channelUser,
            validity: "MyGTD",
            gtdd,
            requestType: "NEW",
            productType,
            remarks: remoteOrderId
        };

        console.log("📤 Sharekhan GTT Payload:", payload);

        // 🔹 Call Sharekhan API
        const response = await axios.post(
            "https://api.sharekhan.com/skapi/services/orders",
            payload,
            {
                headers: {
                    "Content-Type": "application/json",
                    "access-token": accessToken,
                    "api-key": apiKey
                }
            }
        );

        console.log("📥 Sharekhan GTT API Response:", response.data);

        // ✅ Update order DB object
        orderObject.broker_order_id = response?.data?.orderId || null;
        orderObject.broker_uid = remoteOrderId;

        const order = await dd_orders.create(orderObject);

        if (!orderObject.order_original_id) {
            await dd_orders.update(
                { order_original_id: order.order_id },
                { where: { order_id: order.order_id } }
            );
        }

        return {
            success: true,
            message: "GTT Order Placed Successfully ✅",
            remoteOrderId,
            brokerResponse: response.data
        };

    } catch (error) {
        console.error("\n❌ SHAREKHAN PLACE GTT ORDER ERROR:", error.message);
        if (error.response) console.error("API ERROR:", error.response.data);
        throw error;
    }
};


const sharekhanModifyGTTOrder = async (modifyGTTOrderObject, orderObject) => {
    try {
        console.log("\n========== SHAREKHAN MODIFY GTT ORDER METHOD CALLED ==========\n");
        console.log("📥 Incoming MODIFY GTT Order Object:", modifyGTTOrderObject);

        // ✅ REQUIRED FIELD VALIDATION
        const requiredFields = [
            "orderId",
            "customerId",
            "scripCode",
            "tradingSymbol",
            "exchange",
            "transactionType",
            "quantity",
            "price",
            "triggerPrice",
            "channelUser",
            "productType",
            "gtdd" // GTT specific
        ];

        const inputFields = Object.keys(modifyGTTOrderObject);
        const isValidated = requiredFields.every(field => inputFields.includes(field));

        if (!isValidated) {
            throw new BadRequestError(`Missing required parameters: ${requiredFields.join(", ")}`);
        }

        const {
            orderId,
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty,
            executedQty,
            price,
            triggerPrice,
            rmsCode,
            afterHour,
            orderType,
            channelUser,
            gtdd,
            productType,
            userID
        } = modifyGTTOrderObject;

        // ✅ Fetch broker details
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true
        });

        if (!broker) throw new NotFoundError("Sharekhan account not found.");

        const accessToken = broker?.broker_other_details?.accessToken;
        if (!accessToken) throw new BadRequestError("Sharekhan access token missing. Please login again.");

        const remoteModifyId = crypto.randomUUID();
        console.log("[STEP] Generated Remote Modify ID:", remoteModifyId);

        // 🔒 Force GTT MODIFY payload
        const payload = {
            orderId,
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty: disclosedQty || 0,
            executedQty: executedQty || 0,
            price,
            triggerPrice,
            rmsCode: rmsCode || "ANY",
            afterHour: afterHour || "N",
            orderType: orderType || "NORMAL",
            channelUser,
            validity: "MyGTD",
            gtdd,
            requestType: "MODIFY",
            productType,
            remarks: remoteModifyId
        };

        console.log("📤 Sharekhan MODIFY GTT Payload:", payload);

        // 🔹 Call Sharekhan API
        const response = await axios.post(
            "https://api.sharekhan.com/skapi/services/orders",
            payload,
            {
                headers: {
                    "Content-Type": "application/json",
                    "access-token": accessToken,
                    "api-key": apiKey
                }
            }
        );

        console.log("📥 Sharekhan MODIFY GTT API Response:", response.data);

        return {
            success: true,
            message: "GTT Order Modified Successfully ✅",
            remoteModifyId,
            remoteOrderId: orderObject?.broker_uid,
            brokerResponse: response.data
        };

    } catch (error) {
        console.error("\n❌ SHAREKHAN MODIFY GTT ORDER ERROR:", error.message);
        if (error.response) console.error("API ERROR:", error.response.data);
        throw error;
    }
};


const sharekhanCancelGTTOrder = async (cancelGTTOrderObject, orderObject) => {
    try {
        console.log("\n========== SHAREKHAN CANCEL GTT ORDER METHOD CALLED ==========\n");
        console.log("📥 Incoming CANCEL GTT Order Object:", cancelGTTOrderObject);

        // ✅ REQUIRED FIELD VALIDATION
        const requiredFields = [
            "orderId",
            "customerId",
            "scripCode",
            "tradingSymbol",
            "exchange",
            "transactionType",
            "channelUser",
            "productType"
        ];

        const inputFields = Object.keys(cancelGTTOrderObject);
        const isValidated = requiredFields.every(field => inputFields.includes(field));

        if (!isValidated) {
            throw new BadRequestError(`Missing required parameters: ${requiredFields.join(", ")}`);
        }

        const {
            orderId,
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty,
            executedQty,
            price,
            triggerPrice,
            rmsCode,
            afterHour,
            orderType,
            channelUser,
            productType,
            userID
        } = cancelGTTOrderObject;

        // ✅ Fetch broker details
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true
        });

        if (!broker) throw new NotFoundError("Sharekhan account not found.");

        const accessToken = broker?.broker_other_details?.accessToken;
        if (!accessToken) throw new BadRequestError("Sharekhan access token missing. Please login again.");

        const remoteCancelId = crypto.randomUUID();
        console.log("[STEP] Generated Remote Cancel ID:", remoteCancelId);

        // 🔒 Force GTT CANCEL payload
        const payload = {
            orderId,
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity: quantity || 0,
            disclosedQty: disclosedQty || 0,
            executedQty: executedQty || 0,
            price: price || 0,
            triggerPrice: triggerPrice || 0,
            rmsCode: rmsCode || "ANY",
            afterHour: afterHour || "N",
            orderType: orderType || "NORMAL",
            channelUser,
            validity: "MyGTD",
            requestType: "CANCEL",
            productType,
            remarks: remoteCancelId
        };

        console.log("📤 Sharekhan CANCEL GTT Payload:", payload);

        // 🔹 Call Sharekhan API
        const response = await axios.post(
            "https://api.sharekhan.com/skapi/services/orders",
            payload,
            {
                headers: {
                    "Content-Type": "application/json",
                    "access-token": accessToken,
                    "api-key": apiKey
                }
            }
        );

        console.log("📥 Sharekhan CANCEL GTT API Response:", response.data);

        return {
            success: true,
            message: "GTT Order Cancelled Successfully ✅",
            remoteCancelId,
            remoteOrderId: orderObject?.broker_uid,
            brokerResponse: response.data
        };

    } catch (error) {
        console.error("\n❌ SHAREKHAN CANCEL GTT ORDER ERROR:", error.message);
        if (error.response) console.error("API ERROR:", error.response.data);
        throw error;
    }
};
