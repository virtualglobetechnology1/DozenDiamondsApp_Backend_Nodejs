const BASE_URL = "https://api.sharekhan.com/skapi";

const SHAREKHAN_LOGIN_PAGE_URL = `${BASE_URL}/auth/login.html`;
const SHAREKHAN_ACCESS_TOKEN_URL = `${BASE_URL}/services/access/token`;

const SHAREKHAN_PLACE_ORDER_API = `${BASE_URL}/services/orders`;
const SHAREKHAN_MODIFY_ORDER_API = `${BASE_URL}/services/orders`;
const SHAREKHAN_CANCEL_ORDER_API = `${BASE_URL}/services/orders`;
const SHAREKHAN_CANCEL_ORDER_BY_ID_API = `${BASE_URL}/services/cancelOrder`;

const SHAREKHAN_ORDER_BOOK_API = `${BASE_URL}/services/reports`;
const SHAREKHAN_TRADE_BOOK_API = `${BASE_URL}/services/trades`;

const SHAREKHAN_ORDER_HISTORY_API = `${BASE_URL}/services/reports/exchange`;
const SHAREKHAN_ORDER_TRADE_HISTORY_API = `${BASE_URL}/services/reports`;
const SHAREKHAN_WEBSOCKET_ORDER_STATUS_URL = `wss://stream.sharekhan.com/skstream/api/stream`;

const SHAREKHAN_HOLDINGS_API = `${BASE_URL}/services/holdings`;
const SHAREKHAN_FUNDS_API = `${BASE_URL}/services/limitstmt`;
//add mygtD = GTT  order  ,cancel gtd order , get  gttd order ...
//gte price 
module.exports = {
    SHAREKHAN_LOGIN_PAGE_URL,
    SHAREKHAN_ACCESS_TOKEN_URL,
    SHAREKHAN_ORDER_BOOK_API,
    SHAREKHAN_PLACE_ORDER_API,
    SHAREKHAN_MODIFY_ORDER_API,
    SHAREKHAN_CANCEL_ORDER_API,
    SHAREKHAN_CANCEL_ORDER_BY_ID_API,
    SHAREKHAN_TRADE_BOOK_API,
    SHAREKHAN_ORDER_HISTORY_API,
    SHAREKHAN_ORDER_TRADE_HISTORY_API,
    SHAREKHAN_HOLDINGS_API,
    SHAREKHAN_FUNDS_API,
    SHAREKHAN_WEBSOCKET_ORDER_STATUS_URL
};