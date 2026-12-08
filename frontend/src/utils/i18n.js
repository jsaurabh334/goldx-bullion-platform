/**
 * 6.5 Multi-Language String Localization Framework
 * Provides financial term mapping for English & Hindi regional vocabulary.
 */
export const DICTIONARY = {
  en: {
    deposit: 'Deposit',
    withdraw: 'Withdraw',
    bullion: 'Forex USDT Liquidity',
    earnings: 'Earnings Wallet',
    capital: 'Active Capital',
    dailyRoi: 'Daily Return',
    passbook: 'Passbook Statement',
    referral: 'MLM Referral Bonus',
    kycVerified: 'KYC Verified',
    kycPending: 'KYC Pending Review',
    statusActive: 'Active',
    maintenanceTitle: 'Scheduled System Maintenance',
    maintenanceDesc: 'Gold FX Institutional Forex USDT servers are undergoing scheduled security upgrades. Normal operations resume shortly.',
  },
  hi: {
    deposit: 'जमा (Deposit)',
    withdraw: 'निकासी (Withdraw)',
    bullion: 'फॉरेक्स यूएसडीटी (Forex USDT)',
    earnings: 'कमाई वॉलेट (Earnings Wallet)',
    capital: 'सक्रिय निवेश पूंजी (Active Capital)',
    dailyRoi: 'दैनिक रिटर्न (Daily Return)',
    passbook: 'खाता पासबुक (Passbook Statement)',
    referral: 'रेफरल कमीशन (Referral Bonus)',
    kycVerified: 'केवाईसी सत्यापित (KYC Verified)',
    kycPending: 'केवाईसी समीक्षाधीन (KYC Pending)',
    statusActive: 'सक्रिय (Active)',
    maintenanceTitle: 'नियोजित सिस्टम रखरखाव',
    maintenanceDesc: 'गोल्ड एफएक्स फॉरेक्स यूएसडीटी सर्वर सुरक्षा अपग्रेड के तहत हैं। सेवाएं जल्द ही फिर से शुरू होंगी।',
  },
};

export const getLocalizedTerm = (key, lang = 'en') => {
  const selectedLang = DICTIONARY[lang] || DICTIONARY.en;
  return selectedLang[key] || DICTIONARY.en[key] || key;
};
