module.exports = {
  up: async (db) => {
    await db.query(`ALTER TABLE merchant_details
      ADD COLUMN webhook_url VARCHAR(2048) NULL`);
  }
};
