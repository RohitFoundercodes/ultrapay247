module.exports = {
  up: async (db) => {
    await db.query(`CREATE TABLE merchant_gateway_assignments (
      merchant_id BIGINT NOT NULL,
      merchant_code VARCHAR(40) NOT NULL,
      direction VARCHAR(10) NOT NULL,
      gateway_account_id BIGINT NOT NULL,
      position INT NOT NULL,
      assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (merchant_id, direction, gateway_account_id),
      UNIQUE KEY uq_merchant_gateway_assignment_position
        (merchant_id, direction, position),
      INDEX idx_merchant_gateway_assignment_lookup
        (merchant_code, direction, position),
      CONSTRAINT fk_merchant_gateway_assignment_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE,
      CONSTRAINT fk_merchant_gateway_assignment_gateway
        FOREIGN KEY (gateway_account_id) REFERENCES payment_gateway_accounts(id)
        ON DELETE CASCADE
    )`);
    await db.query(`INSERT INTO merchant_gateway_assignments (
      merchant_id, merchant_code, direction, gateway_account_id, position
    )
    SELECT merchant_id, merchant_code, 'payin', payin_gateway_account_id, 0
    FROM merchant_details
    WHERE payin_gateway_account_id IS NOT NULL`);
    await db.query(`INSERT INTO merchant_gateway_assignments (
      merchant_id, merchant_code, direction, gateway_account_id, position
    )
    SELECT merchant_id, merchant_code, 'payout', payout_gateway_account_id, 0
    FROM merchant_details
    WHERE payout_gateway_account_id IS NOT NULL`);
    await db.query(`CREATE TABLE merchant_gateway_routing_state (
      merchant_id BIGINT NOT NULL,
      direction VARCHAR(10) NOT NULL,
      last_gateway_account_id BIGINT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (merchant_id, direction),
      CONSTRAINT fk_merchant_gateway_routing_state_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
    )`);
  }
};
