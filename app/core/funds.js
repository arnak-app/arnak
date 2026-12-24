/* Arnak · funds to compare the investment book with, by country. Only a list: the prices are the owner's own Prices tab, one column with the fund's symbol.
   The same two indexes everywhere, world shares and large US companies, in a share class sold there. Not a recommendation. The owner's own list: ARNAK_ME.compareFunds.
   dividends: 'reinvested' = inside the price; 'paid' = paid out, so the price alone shows too little (docs/book.md says how to add them).
   google: what Google Finance calls it. SXR8 is asked as AMS:CSPX, the same share class in Amsterdam in euros: Google has no history for Frankfurt's funds.
   Checked on 24 December 2026 against justETF, iShares and Vanguard. A symbol can be another fund on another exchange: check it before use. */
(function (root) {
  'use strict';
  const fund = (symbol, name, currency, google, dividends = 'reinvested') => ({ symbol, name, currency, dividends, google });
  const FUNDS = [fund('VT', 'Vanguard Total World Stock ETF', 'USD', 'NYSEARCA:VT', 'paid'), fund('VTI', 'Vanguard Total Stock Market ETF', 'USD', 'NYSEARCA:VTI', 'paid'), fund('VWRP', 'Vanguard FTSE All-World UCITS ETF (Acc)', 'GBP', 'LON:VWRP'), fund('CSP1', 'iShares Core S&P 500 UCITS ETF (Acc)', 'GBP', 'LON:CSP1'),
    fund('VWCE', 'Vanguard FTSE All-World UCITS ETF (Acc)', 'EUR', 'AMS:VWCE'), fund('SXR8', 'iShares Core S&P 500 UCITS ETF (Acc)', 'EUR', 'AMS:CSPX'), fund('VWRA', 'Vanguard FTSE All-World UCITS ETF (Acc)', 'USD', 'LON:VWRA'), fund('CSPX', 'iShares Core S&P 500 UCITS ETF (Acc)', 'USD', 'LON:CSPX')];
  const PLACES = { US: ['VT', 'VTI'], GB: ['VWRP', 'CSP1'], IL: ['VWRA', 'CSPX'] }, EURO = ['VWCE', 'SXR8'];
  /* the same share class on an exchange Google has a history for, in the same currency (all three are IE00B5BMR087). The prices paid are still held against it */
  const SAME = { 'SXR8|EUR': 'AMS:CSPX', 'CSSPX|EUR': 'AMS:CSPX' };
  /* own: symbols of the list above, or whole funds { symbol, name, currency, dividends }. What is missing in one is said, never filled in */
  function forOwner(country, currency, own) {
    const by = (s) => FUNDS.find((f) => f.symbol === s);
    if (Array.isArray(own)) return own.map((f) => (typeof f === 'string' ? by(f.toUpperCase()) || { symbol: f.toUpperCase(), name: f, currency: '', dividends: '' } : { name: f.symbol, currency: '', dividends: '', ...f, symbol: String(f.symbol || '').toUpperCase() })).filter((f) => f.symbol);
    return (PLACES[country] || (currency === 'EUR' ? EURO : PLACES.IL)).map(by);
  }
  const API = { FUNDS, SAME, forOwner };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ArnakFunds = API;
})(typeof window !== 'undefined' ? window : globalThis);
