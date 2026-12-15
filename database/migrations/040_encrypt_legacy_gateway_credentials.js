const { encrypt, decrypt } = require('../../src/utils/encryption');

module.exports = {
  up: async (db) => {
    const [rows] = await db.query(
      'SELECT id, credentials_encrypted FROM payment_gateway_accounts'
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
          throw new Error(
            `Gateway account ${row.id} credentials could not be decoded: ${error.message}`
          );
        }
        if (!credentials || typeof credentials !== 'object' || Array.isArray(credentials)) {
          throw new Error(
            `Gateway account ${row.id} credentials must be a key/value object`
          );
        }
      } else {
        try {
          credentials = JSON.parse(value);
        } catch (error) {
          throw new Error(
            `Gateway account ${row.id} credentials are neither encrypted nor valid JSON`
          );
        }
        if (!credentials || typeof credentials !== 'object' || Array.isArray(credentials)) {
          throw new Error(
            `Gateway account ${row.id} credentials must be a key/value object`
          );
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
