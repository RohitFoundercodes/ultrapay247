const { encrypt, decrypt } = require('../../src/utils/encryption');

module.exports = {
  up: async (db) => {
    const [rows] = await db.query(
      'SELECT id, gateway_code, credentials_encrypted FROM payment_gateway_accounts'
    );

    for (const row of rows) {
      const value = row.credentials_encrypted;
      const hasEncryptedFormat = typeof value === 'string' &&
        /^[a-f0-9]{24}:[a-f0-9]{32}:[a-f0-9]+$/i.test(value);
      let credentials;
      if (hasEncryptedFormat) {
        try {
          credentials = JSON.parse(decrypt(value));
        } catch (error) {
          console.error(
            `[Gateway credential migration] Account ${row.id} could not be decoded; preserving stored data. Confirm MERCHANT_DATA_KEY or reconfigure its credentials.`
          );
          continue;
        }
        if (!credentials || typeof credentials !== 'object' || Array.isArray(credentials)) {
          console.error(
            `[Gateway credential migration] Account ${row.id} contains invalid credentials; preserving stored data for admin repair.`
          );
          continue;
        }
      } else {
        try {
          credentials = JSON.parse(value);
        } catch (error) {
          if (['TRUSTPAY24', 'PAYOUTPANEL'].includes(row.gateway_code)) {
            credentials = {};
          } else {
            console.error(
              `[Gateway credential migration] Account ${row.id} has unrecoverable credentials; preserving stored data for admin repair.`
            );
            continue;
          }
        }
        if (!credentials || typeof credentials !== 'object' || Array.isArray(credentials)) {
          console.error(
            `[Gateway credential migration] Account ${row.id} contains invalid credentials; preserving stored data for admin repair.`
          );
          continue;
        }
        await db.query(
          `UPDATE payment_gateway_accounts
           SET credentials_encrypted=?, updated_at=CURRENT_TIMESTAMP
           WHERE id=?`,
          [encrypt(JSON.stringify(credentials)), row.id]
        );
      }
    }
  }
};
