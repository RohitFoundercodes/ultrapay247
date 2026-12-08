module.exports = {
  up: async (db) => {
    await db.query(`ALTER TABLE payments
      ADD COLUMN customer_name VARCHAR(150) NULL AFTER payment_id,
      ADD COLUMN customer_phone VARCHAR(20) NULL AFTER customer_name,
      ADD COLUMN gateway_customer_name VARCHAR(150) NULL AFTER customer_email,
      ADD COLUMN gateway_customer_email VARCHAR(150) NULL AFTER gateway_customer_name,
      ADD COLUMN gateway_customer_phone VARCHAR(20) NULL AFTER gateway_customer_email`);
  }
};
