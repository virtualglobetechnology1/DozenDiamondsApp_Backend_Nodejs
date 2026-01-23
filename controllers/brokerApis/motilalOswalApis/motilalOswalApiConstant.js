const BASE_URL = "https://openapi.motilaloswal.com";

const MO_LOGIN_API = `${BASE_URL}/rest/login/v3/authdirectapi`;
const MO_GENERATE_ACCESS_TOKEN = `${BASE_URL}/rest/login/v1/getaccesstoken`
const MO_RESEND_OTP_API = `${BASE_URL}/rest/login/v3/resendotp`;
const MO_VERIFY_OTP_API = `${BASE_URL}/rest/login/v3/verifyotp`;
const MO_GET_PROFILE_API = `${BASE_URL}/rest/login/v1/getprofile`;

const MO_PLACE_ORDER_API = `${BASE_URL}/rest/trans/v1/placeorder`;
const MO_MODIFY_ORDER_API = `${BASE_URL}/rest/trans/v2/modifyorder`;
const MO_CANCEL_ORDER_API = `${BASE_URL}/rest/trans/v1/cancelorder`;
const MO_ORDER_BOOK_API = `${BASE_URL}/rest/book/v2/getorderbook`;
const MO_TRADE_BOOK_API = `${BASE_URL}/rest/book/v1/gettradebook`;
const MO_ORDER_DETAIL_API = `${BASE_URL}/rest/book/v2/getorderdetailbyuniqueorderid`;
const MO_TRADE_DETAIL_API = `${BASE_URL}/rest/book/v1/gettradedetailbyuniqueorderid`;

const MO_MARGIN_DETAIL_API = `${BASE_URL}/rest/report/v1/getreportmargindetail`

const MO_HOLDING_API = `${BASE_URL}/rest/report/v1/getdpholding`;

const MO_LTP_API = `${BASE_URL}/rest/report/v1/getltpdata`;



module.exports = {

    MO_LOGIN_API,
    MO_RESEND_OTP_API,
    MO_VERIFY_OTP_API,
    MO_GET_PROFILE_API,

    MO_PLACE_ORDER_API,
    MO_MODIFY_ORDER_API,
    MO_CANCEL_ORDER_API,
    MO_ORDER_BOOK_API,
    MO_TRADE_BOOK_API,
    MO_ORDER_DETAIL_API,
    MO_TRADE_DETAIL_API,
    MO_MARGIN_DETAIL_API,
    MO_HOLDING_API,
    MO_LTP_API
};
