/**
 * USDT Currency & International Number Formatter
 * Formats numbers into standard USDT currency: 1,250.00 USDT
 */
export const formatUSDT = (value, showDecimals = true) => {
  if (value === null || value === undefined || isNaN(value)) {
    return showDecimals ? '0.00 USDT' : '0 USDT';
  }

  const num = Number(value);
  const isNegative = num < 0;
  const absNum = Math.abs(num);

  const parts = absNum.toFixed(showDecimals ? 2 : 0).split('.');
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const decimalPart = parts[1];

  const result = integerPart + (showDecimals && decimalPart !== undefined ? '.' + decimalPart : '') + ' USDT';
  return isNegative ? '-' + result : result;
};

export const formatNumber = (value) => {
  if (value === null || value === undefined || isNaN(value)) return '0';
  const num = Math.round(Number(value));
  return num.toLocaleString('en-US');
};

/** Returns true for absolute/http(s)/protocol-relative URLs so links can use a real anchor tag. */
export const isExternalUrl = (url) => /^(https?:)?\/\//i.test(String(url || ''));

/**
 * 5.2 UTF-8 BOM CSV Export Formatter
 * Prepends \uFEFF Byte Order Mark so Microsoft Excel (Windows & Mac) and LibreOffice
 * properly parse UTF-8 characters, currency symbols, and multi-line strings.
 */
export const exportToCSVWithBOM = (filename, csvContent) => {
  const bom = '\uFEFF';
  const blob = new Blob([bom + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
