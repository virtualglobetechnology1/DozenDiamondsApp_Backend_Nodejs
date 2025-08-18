// util/date.js --------------------------------------------------------------
 const formatDate = date =>
  date instanceof Date ? date.toISOString().slice(0, 10) : date; // 'YYYY-MM-DD'

module.exports = {formatDate}