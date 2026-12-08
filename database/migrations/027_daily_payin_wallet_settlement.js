module.exports = {
  up: async (db) => {
    await db.query(`ALTER TABLE merchant_settlements
      ADD COLUMN transaction_date DATE NULL AFTER settlement_date,
      ADD COLUMN settlement_type ENUM('manual', 'daily_payin') NOT NULL DEFAULT 'manual'
        AFTER transaction_date,
      ADD COLUMN batch_reference VARCHAR(100) NULL AFTER settlement_type,
      ADD COLUMN wallet_ledger_id BIGINT NULL AFTER batch_reference,
      ADD UNIQUE INDEX uq_settlement_batch_reference (batch_reference),
      ADD UNIQUE INDEX uq_settlement_wallet_ledger (wallet_ledger_id),
      ADD INDEX idx_settlement_transaction_date
        (transaction_date, settlement_type, merchant_id),
      ADD CONSTRAINT fk_settlement_wallet_ledger
        FOREIGN KEY (wallet_ledger_id) REFERENCES merchant_wallet_ledger(id)`);
    await db.query(`ALTER TABLE payments
      ADD COLUMN daily_settlement_id BIGINT NULL AFTER settlement_status,
      ADD INDEX idx_payments_daily_settlement_id (daily_settlement_id),
      ADD CONSTRAINT fk_payments_daily_settlement
        FOREIGN KEY (daily_settlement_id) REFERENCES merchant_settlements(id)`);
    await db.query(`ALTER TABLE payments
      ADD INDEX idx_payments_daily_settlement_scan
        (status, settlement_status, daily_settlement_id, created_at, merchant_id)`);
    await db.query(`ALTER TABLE payments
      ADD INDEX idx_payments_daily_settlement_merchant
        (merchant_id, status, settlement_status, daily_settlement_id, created_at)`);
    await db.query(`CREATE TABLE daily_payin_settlement_settings (
      id TINYINT UNSIGNED PRIMARY KEY,
      active_from DATE NOT NULL
    )`);
    await db.query(`INSERT INTO daily_payin_settlement_settings (id, active_from)
      VALUES (1, CURRENT_DATE())`);
  }
};
