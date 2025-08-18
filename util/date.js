// util/date.js --------------------------------------------------------------
export const formatDate = date =>
  date instanceof Date ? date.toISOString().slice(0, 10) : date; // 'YYYY-MM-DD'