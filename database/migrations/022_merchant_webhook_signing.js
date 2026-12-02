module.exports = {
  up: async (db) => {
    await db.query(`ALTER TABLE merchant_details
      ADD COLUMN webhook_enabled TINYINT(1) NOT NULL DEFAULT 0,
      ADD COLUMN webhook_signing_secret_encrypted TEXT NULL`);
  }
};
