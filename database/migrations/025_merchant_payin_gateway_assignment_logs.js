module.exports = {
  up: async (db) => {
    await db.query(`CREATE TABLE merchant_payin_gateway_assignment_logs (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      merchant_id BIGINT NOT NULL,
      merchant_code VARCHAR(40) NOT NULL,
      previous_gateway_account_id BIGINT NULL,
      gateway_account_id BIGINT NULL,
      admin_id BIGINT NULL,
      assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_payin_gateway_assignment_log_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id),
      CONSTRAINT fk_payin_gateway_assignment_log_admin
        FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE SET NULL,
      INDEX idx_payin_gateway_assignment_log_merchant_time
        (merchant_id, assigned_at, id),
      INDEX idx_payin_gateway_assignment_log_admin_time
        (admin_id, assigned_at)
    )`);
  }
};
