const { messaging } = require("firebase-admin");
const { error } = require("winston");

const angelOnePlaceOrderDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) => {
    return { status, message, errorcode, data };
}

const angelOneModifyOrderDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) => {
    return { status , message , errorcode , data};
}

const angelOneCancelOrderDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) =>{
    return { status , message , errorcode ,data};
}

const angelOneOrderBookDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = []
}) => {
    return {status , message , errorcode , data}
}

const angelOneOrderStatus = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) =>{
    return {status,message , errorcode , data}
}

const angelOneGTTPlaceOrderDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) => {
    return { status , message ,errorcode ,data}
}

const angelOneGTTModifyOrderDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) => {
    return { status , message , errorcode , data}
}

const angelOneGTTCancelOrderDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) =>{
    return { status , message , errorcode , data}
}

const angelOneGTTGetOrderDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) => {
    return { status , message , errorcode , data}
}

const angelOneFundAndMarginDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) => {
    return { status , message , errorcode , data}
}

const angelOneOrderStatusDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) => {
    return { status , message , errorcode , data}
}
module.exports = { angelOneGTTGetOrderDTO ,angelOnePlaceOrderDTO ,angelOneModifyOrderDTO ,angelOneCancelOrderDTO ,angelOneOrderBookDTO ,angelOneOrderStatus ,angelOneGTTPlaceOrderDTO ,angelOneGTTModifyOrderDTO , angelOneGTTCancelOrderDTO , angelOneFundAndMarginDTO , angelOneOrderStatusDTO}



