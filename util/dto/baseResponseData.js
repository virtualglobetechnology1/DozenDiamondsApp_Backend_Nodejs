const { messaging } = require("firebase-admin");
const { error } = require("winston");

const genericPlaceOrderDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) => {
    return { status, message, errorcode, data };
}

const genericModifyOrderDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) => {
    return { status , message , errorcode , data};
}

const genericCancelOrderDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) =>{
    return { status , message , errorcode ,data};
}

// const genericOrderBookDTO = ({
//     status = false,
//     message = "",
//     errorcode = "",
//     data = []
// }) => {
//     return {status , message , errorcode , data}
// }

const genericOrderStatus = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) =>{
    return {status,message , errorcode , data}
}

const genericGTTPlaceOrderDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) => {
    return { status , message ,errorcode ,data}
}

const genericGTTModifyOrderDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) => {
    return { status , message , errorcode , data}
}

const genericGTTCancelOrderDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) =>{
    return { status , message , errorcode , data}
}

const genericGTTGetOrderDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) => {
    return { status , message , errorcode , data}
}

const genericFundAndMarginDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) => {
    return { status , message , errorcode , data}
}

const genericOrderStatusDTO = ({
    status = false,
    message = "",
    errorcode = "",
    data = {}
}) => {
    return { status , message , errorcode , data}
}


const genericOrderBookDTO = ({
    data = []
}) => {
    return data
}
module.exports = { genericGTTGetOrderDTO ,genericOrderBookDTO ,genericPlaceOrderDTO ,genericModifyOrderDTO ,genericCancelOrderDTO ,genericOrderBookDTO ,genericOrderStatus ,genericGTTPlaceOrderDTO ,genericGTTModifyOrderDTO , genericGTTCancelOrderDTO , genericFundAndMarginDTO , genericOrderStatusDTO}



