module.exports = {
  up: async (db) => {
    await db.query(`ALTER TABLE merchant_details
      ADD COLUMN payout_api_key_encrypted TEXT NULL`);
  }
};
