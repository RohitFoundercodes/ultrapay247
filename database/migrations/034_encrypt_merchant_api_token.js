module.exports = {
  up: async (db) => {
    await db.query(`ALTER TABLE merchant_details
      ADD COLUMN merchant_token_encrypted TEXT NULL`);
  }
};
