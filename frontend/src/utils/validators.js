/**
 * Financial & Identity Input Validators for Gold FX
 */

// USDT TRC-20 Address validation (Base58, 34 characters starting with 'T')
export const isValidTRC20 = (address) => {
  if (!address || typeof address !== 'string') return false;
  const trc20Regex = /^T[1-9A-HJ-NP-za-km-z]{33}$/;
  return trc20Regex.test(address.trim());
};

// USDT BEP-20 Address validation (EVM hex, 42 characters starting with '0x')
export const isValidBEP20 = (address) => {
  if (!address || typeof address !== 'string') return false;
  return /^0x[a-fA-F0-9]{40}$/.test(address.trim());
};

// Indian Bank IFSC Code validation (4 uppercase letters, 5th digit '0', 6 alphanumeric characters)
export const isValidIFSC = (ifsc) => {
  if (!ifsc || typeof ifsc !== 'string') return false;
  const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
  return ifscRegex.test(ifsc.trim().toUpperCase());
};

// Indian 10-digit Mobile Number validation
export const isValidMobile = (phone) => {
  if (!phone || typeof phone !== 'string') return false;
  const clean = phone.replace(/[\s\-\+]/g, '');
  const tenDigit = clean.startsWith('91') && clean.length === 12 ? clean.slice(2) : clean;
  return /^[6-9]\d{9}$/.test(tenDigit);
};

// UPI ID validation (user@bank)
export const isValidUPI = (upiId) => {
  if (!upiId || typeof upiId !== 'string') return false;
  const upiRegex = /^[a-zA-Z0-9.\-_]{2,64}@[a-zA-Z]{2,64}$/;
  return upiRegex.test(upiId.trim());
};

// Email validation
export const isValidEmail = (email) => {
  if (!email || typeof email !== 'string') return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
};

// Indian PAN validation (5 uppercase letters, 4 digits, 1 uppercase letter)
export const isValidPAN = (pan) => {
  if (!pan || typeof pan !== 'string') return false;
  const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
  return panRegex.test(pan.trim().toUpperCase());
};

// 11.3 Detailed Indian Income Tax PAN structure inspector
export const analyzePAN = (pan) => {
  if (!isValidPAN(pan)) return { valid: false, entityType: 'Unknown' };
  const upper = pan.trim().toUpperCase();
  const entityChar = upper[3];
  const entityTypes = {
    P: 'Individual / Sole Proprietor',
    C: 'Corporate / Company',
    H: 'Hindu Undivided Family (HUF)',
    F: 'Partnership Firm / LLP',
    A: 'Association of Persons (AOP)',
    T: 'Trust / Society',
    B: 'Body of Individuals (BOI)',
    G: 'Government Agency',
  };
  return {
    valid: true,
    pan: upper,
    entityType: entityTypes[entityChar] || 'Individual',
    isIndividual: entityChar === 'P',
  };
};
