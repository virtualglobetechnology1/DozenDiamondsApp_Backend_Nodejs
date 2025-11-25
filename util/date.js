// util/date.js --------------------------------------------------------------
 const formatDate = date =>
  date instanceof Date ? date.toISOString().slice(0, 10) : date; // 'YYYY-MM-DD'

 function formatDateToISOString(dateString) {
  const date = new Date(dateString);

  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0'); // Months start at 0
  const yyyy = date.getFullYear();

  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');

  return `${dd}-${mm}-${yyyy} ${hh}:${min}:${ss}`;
}


module.exports = {formatDate,formatDateToISOString}