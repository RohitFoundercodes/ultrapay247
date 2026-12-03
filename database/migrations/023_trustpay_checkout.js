module.exports = {
  up: async (db) => {
    await db.query(`ALTER TABLE payments
      ADD COLUMN checkout_data JSON NULL AFTER description`);
  }
};
