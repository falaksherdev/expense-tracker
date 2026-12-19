// One CSV cell. Values that start with = + - @ can run as formulas when the
// file is opened in Excel, so they get a leading quote.
const csvCell = (value) => {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
};

const csvRow = (cells) => cells.map(csvCell).join(",");

module.exports = { csvCell, csvRow };
