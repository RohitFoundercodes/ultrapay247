module.exports = {
  up: async (db) => {
    await db.query(`ALTER TABLE merchant_details
      ADD COLUMN payout_webhook_url VARCHAR(2048) NULL,
      ADD COLUMN payout_webhook_enabled TINYINT(1) NOT NULL DEFAULT 0,
      ADD COLUMN payout_webhook_signing_secret_encrypted TEXT NULL`);
  }
};
