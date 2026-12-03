module.exports = {
  up: async (db) => {
    await db.query(`ALTER TABLE merchant_details
      ADD COLUMN payin_gateway_account_id BIGINT NULL AFTER payin_enabled,
      ADD INDEX idx_merchant_details_payin_gateway (payin_gateway_account_id),
      ADD CONSTRAINT fk_merchant_details_payin_gateway
        FOREIGN KEY (payin_gateway_account_id)
        REFERENCES payment_gateway_accounts(id)
        ON DELETE SET NULL`);
  }
};
