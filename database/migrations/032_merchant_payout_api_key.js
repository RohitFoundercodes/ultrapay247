module.exports = {
  up: async (db) => {
    await db.query(`ALTER TABLE merchant_details
      ADD COLUMN payout_api_key_hash CHAR(64) NULL,
      ADD COLUMN payout_api_key_last4 CHAR(4) NULL`);
  }
};
