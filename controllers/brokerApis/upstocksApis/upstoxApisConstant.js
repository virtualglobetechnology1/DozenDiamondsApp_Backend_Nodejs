const BASE_URL = "https://api.upstox.com/v2"
const UPSTOX_REDIRECT_URL  = `${BASE_URL}/login/authorization/dialog`
const UPSTOX_LOGIN_URL = `${BASE_URL}/login/authorization/token`
const UPSTOX_FUND_AND_MARGIN_API = `${BASE_URL}/user/get-funds-and-margin`
const UPSTOX_GET_PROFILE_API = `${BASE_URL}/user/profile`
const UPSTOX_GET_HOLDING_API = `${BASE_URL}/portfolio/long-term-holdings`
const UPSTOX_GET_OPTIONS_CONTRACTS_API = `${BASE_URL}/option/contract`
const UPSTOX_CREATE_GTT_ORDER_API = `https://api.upstox.com/v3/order/gtt/place`
const UPSTOX_MODIFY_GTT_ORDER_API = 'https://api.upstox.com/v3/order/gtt/modify'
const UPSTOX_CANCEL_GTT_ORDER_API = `https://api.upstox.com/v3/order/gtt/cancel`
const UPSTOX_LIST_GTT_ORDER_API =  `https://api.upstox.com/v3/order/gtt`
const UPSTOX_MARKET_QUOTE_API = `https://api.upstox.com/v3/market-quote/ltp`
const UPSTOX_PLACE_ORDER_API = `https://api.upstox.com/v3/order/place`
const UPSTOX_MODIFY_ORDER_API = `https://api.upstox.com/v3/order/modify`
const UPSTOX_CANCEL_ORDER_API = `https://api.upstox.com/v3/order/cancel`
const UPSTOX_SINGLE_ORDER_STATUS_API = `https://api.upstox.com/v2/order/details`
const UPSTOX_ORDER_BOOK_API = `${BASE_URL}/order/retrieve-all`



module.exports = {
    UPSTOX_REDIRECT_URL,
    UPSTOX_LOGIN_URL,
    UPSTOX_FUND_AND_MARGIN_API,
    UPSTOX_GET_PROFILE_API,
    UPSTOX_GET_HOLDING_API,
    UPSTOX_GET_OPTIONS_CONTRACTS_API,
    UPSTOX_CREATE_GTT_ORDER_API,
    UPSTOX_MARKET_QUOTE_API,
    UPSTOX_MODIFY_GTT_ORDER_API,
    UPSTOX_CANCEL_GTT_ORDER_API,
    UPSTOX_LIST_GTT_ORDER_API,
    UPSTOX_PLACE_ORDER_API,
    UPSTOX_MODIFY_ORDER_API,
    UPSTOX_CANCEL_ORDER_API,
    UPSTOX_SINGLE_ORDER_STATUS_API,
    UPSTOX_ORDER_BOOK_API

}