const db = require('../../config/db');

function decimalToCents(value) {
  const text = String(value);
  const negative = text.startsWith('-');
  const [whole, fraction = ''] = (negative ? text.slice(1) : text).split('.');
  const cents = BigInt(whole) * 100n + BigInt((fraction + '00').slice(0, 2));
  return negative ? -cents : cents;
}

function centsToDecimal(cents) {
  const whole = cents / 100n;
  const fraction = (cents % 100n).toString().padStart(2, '0');
  return `${whole}.${fraction}`;
}

exports.create = async (data) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [merchant] = await connection.query(
      'INSERT INTO merchants (name, email, password, status) VALUES (?, ?, ?, ?)',
      [data.name, data.email, data.passwordHash, data.status]
    );
    await connection.query(
      `INSERT INTO merchant_details (
        merchant_id, mobile, company_name, bank_name, ifsc,
        account_number_encrypted, aadhaar_encrypted, pan_encrypted, gstin,
        merchant_code, merchant_token_hash, merchant_token_last4,
        merchant_token_encrypted, payout_api_key_hash, payout_api_key_last4,
        payout_api_key_encrypted,
        payin_enabled, payout_enabled, payin_commission, payout_commission,
        direct_fund_commission_enabled, direct_fund_commission_percent,
        payin_daily_limit, payin_min_amount, payin_max_amount,
        payout_daily_limit, payout_min_amount, payout_max_amount
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        merchant.insertId, data.mobile, data.companyName, data.bankName, data.ifsc,
        data.accountNumberEncrypted, data.aadhaarEncrypted, data.panEncrypted,
        data.gstin, data.merchantCode, data.merchantTokenHash, data.merchantTokenLast4,
        data.merchantTokenEncrypted, data.payoutApiKeyHash, data.payoutApiKeyLast4,
        data.payoutApiKeyEncrypted,
        data.payinEnabled, data.payoutEnabled, data.payinCommission, data.payoutCommission,
        data.directFundCommissionEnabled, data.directFundCommissionPercent,
        data.payinDailyLimit, data.payinMinAmount, data.payinMaxAmount,
        data.payoutDailyLimit, data.payoutMinAmount, data.payoutMaxAmount
      ]
    );
    const [[dates]] = await connection.query(
      `SELECT m.created_at, m.updated_at, d.created_at AS details_created_at,
        d.updated_at AS details_updated_at
       FROM merchants m
       JOIN merchant_details d ON d.merchant_id=m.id
       WHERE m.id=?`,
      [merchant.insertId]
    );
    await connection.commit();
    return { id: merchant.insertId, ...dates };
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Failed to roll back merchant creation:', rollbackError.message);
    }
    throw error;
  } finally {
    connection.release();
  }
};

exports.getAll = async ({ search, status, payinEnabled, payoutEnabled, limit, offset }) => {
  const conditions = [];
  const values = [];
  if (search) {
    const escapedSearch = search.replace(/[!%_]/g, '!$&');
    conditions.push(`(
      m.name LIKE ? ESCAPE '!' OR m.email LIKE ? ESCAPE '!'
      OR d.mobile LIKE ? ESCAPE '!' OR d.company_name LIKE ? ESCAPE '!'
      OR d.merchant_code LIKE ? ESCAPE '!'
    )`);
    const searchValue = `%${escapedSearch}%`;
    values.push(searchValue, searchValue, searchValue, searchValue, searchValue);
  }
  if (status !== undefined) {
    conditions.push('m.status=?');
    values.push(status);
  }
  if (payinEnabled !== undefined) {
    conditions.push('d.payin_enabled=?');
    values.push(payinEnabled);
  }
  if (payoutEnabled !== undefined) {
    conditions.push('d.payout_enabled=?');
    values.push(payoutEnabled);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [countResult, merchantResult] = await Promise.all([
    db.query(
      `SELECT COUNT(*) AS total
       FROM merchants m
       LEFT JOIN merchant_details d ON d.merchant_id=m.id
       ${where}`,
      values
    ),
    db.query(
      `SELECT m.id, d.merchant_code,m.password, m.name, m.email, d.mobile, d.company_name,
        m.status, d.payin_enabled, d.payout_enabled, d.payin_commission,
        d.payin_gateway_account_id, d.payout_gateway_account_id,
        (SELECT GROUP_CONCAT(a.gateway_account_id ORDER BY a.position SEPARATOR ',')
         FROM merchant_gateway_assignments a
         WHERE a.merchant_id=d.merchant_id AND a.direction='payin')
          AS payin_gateway_account_ids,
        (SELECT GROUP_CONCAT(a.gateway_account_id ORDER BY a.position SEPARATOR ',')
         FROM merchant_gateway_assignments a
         WHERE a.merchant_id=d.merchant_id AND a.direction='payout')
          AS payout_gateway_account_ids,
        d.payout_commission, d.payin_daily_limit, d.payin_min_amount,
        d.payin_max_amount, d.payout_daily_limit, d.payout_min_amount,
        d.payout_max_amount, d.direct_fund_commission_enabled,
        d.direct_fund_commission_percent,
        m.created_at, m.updated_at, d.created_at AS details_created_at,
        d.updated_at AS details_updated_at, d.merchant_token_last4,
        COALESCE(w.wallet_balance, 0) AS wallet_balance,
        COALESCE(w.total_commission, 0) AS total_commission,
        COALESCE(w.total_credit, 0) AS total_credit,
        COALESCE(w.total_debit, 0) AS total_debit,
        COALESCE(w.opening_balance, 0) AS opening_balance
       FROM merchants m
       LEFT JOIN merchant_details d ON d.merchant_id=m.id
       LEFT JOIN (
         SELECT merchant_id,
           SUM(CASE WHEN entry_type='credit' THEN amount
             WHEN entry_type='debit' THEN -amount ELSE 0 END) AS wallet_balance,
           SUM(commission_amount) AS total_commission,
           SUM(CASE WHEN entry_type='credit' THEN amount ELSE 0 END) AS total_credit,
           SUM(CASE WHEN entry_type='debit' THEN amount ELSE 0 END) AS total_debit,
           (SELECT first_entry.balance_after - CASE
             WHEN first_entry.entry_type='credit' THEN first_entry.amount
             WHEN first_entry.entry_type='debit' THEN -first_entry.amount
             ELSE 0 END
            FROM merchant_wallet_ledger first_entry
            WHERE first_entry.merchant_id=ledger.merchant_id
            ORDER BY first_entry.id ASC LIMIT 1) AS opening_balance
         FROM merchant_wallet_ledger ledger
         GROUP BY ledger.merchant_id
       ) w ON w.merchant_id=m.id
       ${where}
       ORDER BY m.id DESC
       LIMIT ? OFFSET ?`,
      [...values, limit, offset]
    )
  ]);
  return { rows: merchantResult[0], total: Number(countResult[0][0].total) };
};

exports.getByCode = async (merchantCode) => {
  const [rows] = await db.query(
    `SELECT m.id, d.merchant_code,m.password, m.name, m.email, d.mobile, d.company_name,
      m.status, d.bank_name, d.ifsc, d.account_number_encrypted,
      d.aadhaar_encrypted, d.pan_encrypted, d.gstin, d.payin_enabled,
      d.payout_enabled, d.payin_gateway_account_id, d.payout_gateway_account_id,
      d.payin_commission, d.payout_commission,
      (SELECT GROUP_CONCAT(a.gateway_account_id ORDER BY a.position SEPARATOR ',')
       FROM merchant_gateway_assignments a
       WHERE a.merchant_id=d.merchant_id AND a.direction='payin')
        AS payin_gateway_account_ids,
      (SELECT GROUP_CONCAT(a.gateway_account_id ORDER BY a.position SEPARATOR ',')
       FROM merchant_gateway_assignments a
       WHERE a.merchant_id=d.merchant_id AND a.direction='payout')
        AS payout_gateway_account_ids,
      d.payin_daily_limit, d.payin_min_amount, d.payin_max_amount,
      d.payout_daily_limit, d.payout_min_amount, d.payout_max_amount,
      d.direct_fund_commission_enabled, d.direct_fund_commission_percent,
      m.created_at, m.updated_at,
      d.created_at AS details_created_at, d.updated_at AS details_updated_at,
      d.merchant_token_last4,
      (SELECT COALESCE(SUM(CASE WHEN l.entry_type='credit' THEN l.amount
        WHEN l.entry_type='debit' THEN -l.amount ELSE 0 END), 0)
       FROM merchant_wallet_ledger l WHERE l.merchant_id=m.id) AS wallet_balance,
      (SELECT COALESCE(SUM(l.commission_amount), 0)
       FROM merchant_wallet_ledger l WHERE l.merchant_id=m.id) AS total_commission,
      EXISTS (SELECT 1 FROM payments p WHERE p.merchant_id=m.id) AS payin_history,
      EXISTS (SELECT 1 FROM payout_transactions pt WHERE pt.merchant_id=m.id) AS payout_history
     FROM merchants m
     JOIN merchant_details d ON d.merchant_id=m.id
     WHERE d.merchant_code=?`,
    [merchantCode]
  );
  return rows[0];
};

exports.getProfileById = async (merchantId) => {
  const [rows] = await db.query(
    `SELECT m.id, d.merchant_code,m.password, m.name, m.email, d.mobile, d.company_name,
      m.status, d.bank_name, d.ifsc, d.account_number_encrypted,
      d.aadhaar_encrypted, d.pan_encrypted, d.gstin, d.payin_enabled,
      d.payout_enabled, d.payin_gateway_account_id, d.payout_gateway_account_id,
      d.payin_commission, d.payout_commission,
      (SELECT GROUP_CONCAT(a.gateway_account_id ORDER BY a.position SEPARATOR ',')
       FROM merchant_gateway_assignments a
       WHERE a.merchant_id=d.merchant_id AND a.direction='payin')
        AS payin_gateway_account_ids,
      (SELECT GROUP_CONCAT(a.gateway_account_id ORDER BY a.position SEPARATOR ',')
       FROM merchant_gateway_assignments a
       WHERE a.merchant_id=d.merchant_id AND a.direction='payout')
        AS payout_gateway_account_ids,
      d.payin_daily_limit, d.payin_min_amount, d.payin_max_amount,
      d.payout_daily_limit, d.payout_min_amount, d.payout_max_amount,
      d.merchant_token_encrypted,
      d.payout_api_key_encrypted,
      d.webhook_url, d.webhook_enabled,
      d.webhook_signing_secret_encrypted,
      d.payout_webhook_url, d.payout_webhook_enabled,
      d.payout_webhook_signing_secret_encrypted,
      d.direct_fund_commission_enabled, d.direct_fund_commission_percent,
      m.created_at, m.updated_at,
      d.created_at AS details_created_at, d.updated_at AS details_updated_at,
      d.merchant_token_last4,
      (SELECT COALESCE(SUM(CASE WHEN l.entry_type='credit' THEN l.amount
        WHEN l.entry_type='debit' THEN -l.amount ELSE 0 END), 0)
       FROM merchant_wallet_ledger l WHERE l.merchant_id=m.id) AS wallet_balance,
      (SELECT COALESCE(SUM(l.commission_amount), 0)
       FROM merchant_wallet_ledger l WHERE l.merchant_id=m.id) AS total_commission,
      EXISTS (SELECT 1 FROM payments p WHERE p.merchant_id=m.id) AS payin_history,
      EXISTS (SELECT 1 FROM payout_transactions pt WHERE pt.merchant_id=m.id) AS payout_history
     FROM merchants m
     LEFT JOIN merchant_details d ON d.merchant_id=m.id
     WHERE m.id=?`,
    [merchantId]
  );
  return rows[0];
};

exports.getWebhookUrlById = async (merchantId) => {
  const [rows] = await db.query(
    'SELECT webhook_url FROM merchant_details WHERE merchant_id=?',
    [merchantId]
  );
  return rows[0];
};

exports.getPayoutWebhookUrlById = async (merchantId) => {
  const [rows] = await db.query(
    'SELECT payout_webhook_url FROM merchant_details WHERE merchant_id=?',
    [merchantId]
  );
  return rows[0];
};

exports.getWebhookConfigsById = async (merchantId) => {
  const [rows] = await db.query(
    `SELECT webhook_url, webhook_enabled, payout_webhook_url, payout_webhook_enabled
     FROM merchant_details WHERE merchant_id=?`,
    [merchantId]
  );
  return rows[0];
};

async function getGatewayAssignmentsByCode(merchantCode, direction) {
  const [rows] = await db.query(
    `SELECT d.merchant_id, d.merchant_code, a.gateway_account_id,
        g.provider_name, g.gateway_code, g.direction, g.payment_methods, g.status,
        a.position
     FROM merchant_details d
     LEFT JOIN merchant_gateway_assignments a
       ON a.merchant_id=d.merchant_id AND a.direction=?
     LEFT JOIN payment_gateway_accounts g ON g.id=a.gateway_account_id
     WHERE d.merchant_code=?
     ORDER BY a.position, a.gateway_account_id`,
    [direction, merchantCode]
  );
  if (!rows.length) return null;
  return {
    merchant_id: rows[0].merchant_id,
    merchant_code: rows[0].merchant_code,
    gateways: rows.filter(row => row.gateway_account_id !== null)
  };
}

exports.getPayinGatewayAssignmentByCode = (merchantCode) =>
  getGatewayAssignmentsByCode(merchantCode, 'payin');

exports.getPayoutGatewayAssignmentByCode = (merchantCode) =>
  getGatewayAssignmentsByCode(merchantCode, 'payout');

async function assignGatewayAccountsByCode(merchantCode, gatewayAccountIds, adminId, direction) {
  const assignmentTable = direction === 'payin'
    ? 'merchant_payin_gateway_assignment_logs'
    : 'merchant_payout_gateway_assignment_logs';
  const legacyColumn = direction === 'payin'
    ? 'payin_gateway_account_id'
    : 'payout_gateway_account_id';
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      `SELECT merchant_id, merchant_code
       FROM merchant_details
       WHERE merchant_code=?
       FOR UPDATE`,
      [merchantCode]
    );
    if (!rows.length) {
      await connection.rollback();
      return false;
    }

    const current = rows[0];
    const [existingAssignments] = await connection.query(
      `SELECT gateway_account_id
       FROM merchant_gateway_assignments
       WHERE merchant_id=? AND direction=?
       ORDER BY position, gateway_account_id
       FOR UPDATE`,
      [current.merchant_id, direction]
    );
    const previousIds = existingAssignments.map(row => Number(row.gateway_account_id));
    await connection.query(
      `DELETE FROM merchant_gateway_assignments
       WHERE merchant_id=? AND direction=?`,
      [current.merchant_id, direction]
    );
    for (let index = 0; index < gatewayAccountIds.length; index += 1) {
      await connection.query(
        `INSERT INTO merchant_gateway_assignments (
          merchant_id, merchant_code, direction, gateway_account_id, position
        ) VALUES (?, ?, ?, ?, ?)`,
        [
          current.merchant_id,
          current.merchant_code,
          direction,
          gatewayAccountIds[index],
          index
        ]
      );
    }
    await connection.query(
      `UPDATE merchant_details
       SET ${legacyColumn}=?, updated_at=CURRENT_TIMESTAMP
       WHERE merchant_id=?`,
      [gatewayAccountIds.length ? gatewayAccountIds[0] : null, current.merchant_id]
    );
    const changedLength = Math.max(previousIds.length, gatewayAccountIds.length);
    for (let index = 0; index < changedLength; index += 1) {
      const previousId = previousIds[index] === undefined ? null : previousIds[index];
      const gatewayId = gatewayAccountIds[index] === undefined ? null : gatewayAccountIds[index];
      if (previousId === gatewayId) continue;
      await connection.query(
        `INSERT INTO ${assignmentTable} (
          merchant_id, merchant_code, previous_gateway_account_id,
          gateway_account_id, admin_id
        ) VALUES (?, ?, ?, ?, ?)`,
        [current.merchant_id, current.merchant_code, previousId, gatewayId, adminId]
      );
    }
    await connection.commit();
    return true;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error(`Failed to roll back ${direction} gateway assignment:`, rollbackError.message);
    }
    throw error;
  } finally {
    connection.release();
  }
}

exports.assignPayinGatewayByCode = (merchantCode, gatewayAccountIds, adminId) =>
  assignGatewayAccountsByCode(merchantCode, gatewayAccountIds, adminId, 'payin');

exports.assignPayoutGatewayByCode = (merchantCode, gatewayAccountIds, adminId) =>
  assignGatewayAccountsByCode(merchantCode, gatewayAccountIds, adminId, 'payout');

exports.getNextMerchantGatewayByCode = async (merchantCode, direction, gatewayCode) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [merchants] = await connection.query(
      `SELECT merchant_id
       FROM merchant_details
       WHERE merchant_code=?
       FOR UPDATE`,
      [merchantCode]
    );
    if (!merchants.length) {
      await connection.rollback();
      return null;
    }
    const merchantId = merchants[0].merchant_id;
    const values = [merchantId, direction, direction, 'both'];
    let gatewayCodeCondition = '';
    if (gatewayCode) {
      gatewayCodeCondition = ' AND g.gateway_code=?';
      values.push(gatewayCode);
    }
    const [gateways] = await connection.query(
      `SELECT a.gateway_account_id, g.provider_name, g.gateway_code,
          g.direction, g.payment_methods, g.status
       FROM merchant_gateway_assignments a
       JOIN payment_gateway_accounts g ON g.id=a.gateway_account_id
       WHERE a.merchant_id=? AND a.direction=?
         AND g.status='enabled' AND g.direction IN (?, ?)${gatewayCodeCondition}
       ORDER BY a.position, a.gateway_account_id`,
      values
    );
    if (!gateways.length) {
      await connection.commit();
      return null;
    }
    const [states] = await connection.query(
      `SELECT last_gateway_account_id
       FROM merchant_gateway_routing_state
       WHERE merchant_id=? AND direction=?
       FOR UPDATE`,
      [merchantId, direction]
    );
    const lastId = states.length && states[0].last_gateway_account_id !== null
      ? Number(states[0].last_gateway_account_id)
      : null;
    const lastIndex = gateways.findIndex(
      gateway => Number(gateway.gateway_account_id) === lastId
    );
    const selected = gateways[(lastIndex + 1) % gateways.length];
    await connection.query(
      `INSERT INTO merchant_gateway_routing_state (
        merchant_id, direction, last_gateway_account_id
      ) VALUES (?, ?, ?)
      ON DUPLICATE KEY UPDATE last_gateway_account_id=VALUES(last_gateway_account_id)`,
      [merchantId, direction, selected.gateway_account_id]
    );
    await connection.commit();
    return selected;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Failed to roll back merchant gateway selection:', rollbackError.message);
    }
    throw error;
  } finally {
    connection.release();
  }
};

exports.getNextMerchantGatewayById = async (merchantId, direction, gatewayCode) => {
  const [rows] = await db.query(
    'SELECT merchant_code FROM merchant_details WHERE merchant_id=?',
    [merchantId]
  );
  if (!rows.length) return null;
  return exports.getNextMerchantGatewayByCode(rows[0].merchant_code, direction, gatewayCode);
};

exports.listPayinGatewayAssignmentLogs = async (merchantCode, { limit, offset }) => {
  const [countRows, rows] = await Promise.all([
    db.query(
      `SELECT COUNT(*) AS total
       FROM merchant_payin_gateway_assignment_logs
       WHERE merchant_code=?`,
      [merchantCode]
    ),
    db.query(
      `SELECT l.id, l.merchant_id, l.merchant_code,
          l.previous_gateway_account_id, l.gateway_account_id,
          l.admin_id, a.name AS admin_name, l.assigned_at
       FROM merchant_payin_gateway_assignment_logs l
       LEFT JOIN admins a ON a.id=l.admin_id
       WHERE l.merchant_code=?
       ORDER BY l.assigned_at DESC, l.id DESC
       LIMIT ? OFFSET ?`,
      [merchantCode, limit, offset]
    )
  ]);
  return {
    rows: rows[0],
    total: Number(countRows[0][0].total)
  };
};

exports.assignPayoutGatewayByCode = async (merchantCode, gatewayAccountId, adminId) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      `SELECT merchant_id, merchant_code, payout_gateway_account_id
       FROM merchant_details
       WHERE merchant_code=?
       FOR UPDATE`,
      [merchantCode]
    );
    if (!rows.length) {
      await connection.rollback();
      return false;
    }

    const current = rows[0];
    await connection.query(
      `UPDATE merchant_details
       SET payout_gateway_account_id=?, updated_at=CURRENT_TIMESTAMP
       WHERE merchant_id=?`,
      [gatewayAccountId, current.merchant_id]
    );
    await connection.query(
      `INSERT INTO merchant_payout_gateway_assignment_logs (
        merchant_id, merchant_code, previous_gateway_account_id,
        gateway_account_id, admin_id
      ) VALUES (?, ?, ?, ?, ?)`,
      [
        current.merchant_id,
        current.merchant_code,
        current.payout_gateway_account_id,
        gatewayAccountId,
        adminId
      ]
    );
    await connection.commit();
    return true;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Failed to roll back payout gateway assignment:', rollbackError.message);
    }
    throw error;
  } finally {
    connection.release();
  }
};

exports.listPayoutGatewayAssignmentLogs = async (merchantCode, { limit, offset }) => {
  const [countRows, rows] = await Promise.all([
    db.query(
      `SELECT COUNT(*) AS total
       FROM merchant_payout_gateway_assignment_logs
       WHERE merchant_code=?`,
      [merchantCode]
    ),
    db.query(
      `SELECT l.id, l.merchant_id, l.merchant_code,
          l.previous_gateway_account_id, l.gateway_account_id,
          l.admin_id, a.name AS admin_name, l.assigned_at
       FROM merchant_payout_gateway_assignment_logs l
       LEFT JOIN admins a ON a.id=l.admin_id
       WHERE l.merchant_code=?
       ORDER BY l.assigned_at DESC, l.id DESC
       LIMIT ? OFFSET ?`,
      [merchantCode, limit, offset]
    )
  ]);
  return {
    rows: rows[0],
    total: Number(countRows[0][0].total)
  };
};

exports.updateByCode = async (merchantCode, merchantUpdates, detailUpdates) => {
  const merchantColumns = { name: 'name', email: 'email', status: 'status' };
  const detailColumns = {
    mobile: 'mobile',
    companyName: 'company_name',
    bankName: 'bank_name',
    ifsc: 'ifsc',
    accountNumberEncrypted: 'account_number_encrypted',
    aadhaarEncrypted: 'aadhaar_encrypted',
    panEncrypted: 'pan_encrypted',
    gstin: 'gstin',
    payinEnabled: 'payin_enabled',
    payoutEnabled: 'payout_enabled',
    payinCommission: 'payin_commission',
    payoutCommission: 'payout_commission',
    payinDailyLimit: 'payin_daily_limit',
    payinMinAmount: 'payin_min_amount',
    payinMaxAmount: 'payin_max_amount',
    payoutDailyLimit: 'payout_daily_limit',
    payoutMinAmount: 'payout_min_amount',
    payoutMaxAmount: 'payout_max_amount',
    directFundCommissionEnabled: 'direct_fund_commission_enabled',
    directFundCommissionPercent: 'direct_fund_commission_percent'
  };
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      'SELECT merchant_id FROM merchant_details WHERE merchant_code=? FOR UPDATE',
      [merchantCode]
    );
    if (!rows.length) {
      await connection.rollback();
      return false;
    }

    const id = rows[0].merchant_id;
    const merchantFields = Object.keys(merchantUpdates);
    if (merchantFields.length) {
      await connection.query(
        `UPDATE merchants SET ${merchantFields.map(field => `${merchantColumns[field]}=?`).join(', ')},
          updated_at=CURRENT_TIMESTAMP WHERE id=?`,
        [...merchantFields.map(field => merchantUpdates[field]), id]
      );
    }

    const detailFields = Object.keys(detailUpdates);
    if (detailFields.length) {
      await connection.query(
        `UPDATE merchant_details SET ${detailFields.map(field => `${detailColumns[field]}=?`).join(', ')},
          updated_at=CURRENT_TIMESTAMP WHERE merchant_id=?`,
        [...detailFields.map(field => detailUpdates[field]), id]
      );
    }

    await connection.commit();
    return true;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Failed to roll back merchant update:', rollbackError.message);
    }
    throw error;
  } finally {
    connection.release();
  }
};

exports.updateProfileById = async (merchantId, merchantUpdates, detailUpdates) => {
  const merchantColumns = { name: 'name', email: 'email' };
  const detailColumns = {
    mobile: 'mobile',
    companyName: 'company_name'
  };
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      'SELECT id FROM merchants WHERE id=? FOR UPDATE',
      [merchantId]
    );
    if (!rows.length) {
      await connection.rollback();
      return false;
    }

    const merchantFields = Object.keys(merchantUpdates);
    if (merchantFields.length) {
      await connection.query(
        `UPDATE merchants SET ${merchantFields.map(field => `${merchantColumns[field]}=?`).join(', ')},
          updated_at=CURRENT_TIMESTAMP WHERE id=?`,
        [...merchantFields.map(field => merchantUpdates[field]), merchantId]
      );
    }

    const detailFields = Object.keys(detailUpdates);
    if (detailFields.length) {
      const columns = detailFields.map(field => detailColumns[field]);
      await connection.query(
        `INSERT INTO merchant_details (merchant_id, ${columns.join(', ')})
         VALUES (?, ${columns.map(() => '?').join(', ')})
         ON DUPLICATE KEY UPDATE ${columns.map(column => `${column}=VALUES(${column})`).join(', ')}`,
        [merchantId, ...detailFields.map(field => detailUpdates[field])]
      );
    }

    await connection.commit();
    return true;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Failed to roll back merchant profile update:', rollbackError.message);
    }
    throw error;
  } finally {
    connection.release();
  }
};

exports.updateWebhookUrlById = async (merchantId, webhookUrl) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      'SELECT merchant_id FROM merchant_details WHERE merchant_id=? FOR UPDATE',
      [merchantId]
    );
    if (!rows.length) {
      await connection.rollback();
      return false;
    }

    await connection.query(
      `UPDATE merchant_details SET webhook_url=?, updated_at=CURRENT_TIMESTAMP
       WHERE merchant_id=?`,
      [webhookUrl, merchantId]
    );
    await connection.commit();
    return true;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Failed to roll back merchant webhook URL update:', rollbackError.message);
    }
    throw error;
  } finally {
    connection.release();
  }
};

exports.updateWebhookConfigById = async (
  merchantId,
  { url, enabled, signingSecretEncrypted, secretMode }
) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      `SELECT webhook_signing_secret_encrypted
       FROM merchant_details WHERE merchant_id=? FOR UPDATE`,
      [merchantId]
    );
    if (!rows.length) {
      await connection.rollback();
      return null;
    }

    let storedSecret = rows[0].webhook_signing_secret_encrypted;
    let signingSecretCreated = false;
    if (secretMode === 'replace') {
      storedSecret = signingSecretEncrypted;
    } else if (secretMode === 'clear') {
      storedSecret = null;
    } else if (secretMode === 'if_missing' && !storedSecret) {
      storedSecret = signingSecretEncrypted;
      signingSecretCreated = true;
    }

    await connection.query(
      `UPDATE merchant_details
       SET webhook_url=?, webhook_enabled=?, webhook_signing_secret_encrypted=?,
         updated_at=CURRENT_TIMESTAMP
       WHERE merchant_id=?`,
      [url, enabled, storedSecret, merchantId]
    );
    const [[config]] = await connection.query(
      `SELECT webhook_url, webhook_enabled, webhook_signing_secret_encrypted
       FROM merchant_details WHERE merchant_id=?`,
      [merchantId]
    );
    await connection.commit();
    return { ...config, signingSecretCreated };
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Failed to roll back merchant webhook configuration:', rollbackError.message);
    }
    throw error;
  } finally {
    connection.release();
  }
};

exports.updatePayoutWebhookConfigById = async (
  merchantId,
  { url, enabled, signingSecretEncrypted, secretMode }
) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      `SELECT payout_webhook_signing_secret_encrypted
       FROM merchant_details WHERE merchant_id=? FOR UPDATE`,
      [merchantId]
    );
    if (!rows.length) {
      await connection.rollback();
      return null;
    }

    let storedSecret = rows[0].payout_webhook_signing_secret_encrypted;
    let signingSecretCreated = false;
    if (secretMode === 'replace') {
      storedSecret = signingSecretEncrypted;
    } else if (secretMode === 'clear') {
      storedSecret = null;
    } else if (secretMode === 'if_missing' && !storedSecret) {
      storedSecret = signingSecretEncrypted;
      signingSecretCreated = true;
    }

    await connection.query(
      `UPDATE merchant_details
       SET payout_webhook_url=?, payout_webhook_enabled=?,
         payout_webhook_signing_secret_encrypted=?, updated_at=CURRENT_TIMESTAMP
       WHERE merchant_id=?`,
      [url, enabled, storedSecret, merchantId]
    );
    const [[config]] = await connection.query(
      `SELECT payout_webhook_url, payout_webhook_enabled,
         payout_webhook_signing_secret_encrypted
       FROM merchant_details WHERE merchant_id=?`,
      [merchantId]
    );
    await connection.commit();
    return { ...config, signingSecretCreated };
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Failed to roll back merchant payout webhook configuration:', rollbackError.message);
    }
    throw error;
  } finally {
    connection.release();
  }
};

exports.resetToken = async (merchantCode, tokenHash, tokenLast4, tokenEncrypted) => {
  const [result] = await db.query(
    `UPDATE merchant_details d
     JOIN merchants m ON m.id=d.merchant_id
     SET d.merchant_token_hash=?, d.merchant_token_last4=?,
       d.merchant_token_encrypted=?,
       d.updated_at=CURRENT_TIMESTAMP, m.updated_at=CURRENT_TIMESTAMP
     WHERE d.merchant_code=?`,
    [tokenHash, tokenLast4, tokenEncrypted, merchantCode]
  );
  return result.affectedRows > 0;
};

exports.resetPayoutApiKey = async (merchantCode, keyHash, keyLast4, keyEncrypted) => {
  const [result] = await db.query(
    `UPDATE merchant_details d
     JOIN merchants m ON m.id=d.merchant_id
     SET d.payout_api_key_hash=?, d.payout_api_key_last4=?,
       d.payout_api_key_encrypted=?,
       d.updated_at=CURRENT_TIMESTAMP, m.updated_at=CURRENT_TIMESTAMP
     WHERE d.merchant_code=?`,
    [keyHash, keyLast4, keyEncrypted, merchantCode]
  );
  return result.affectedRows > 0;
};

exports.getPayoutApiKey = async (merchantCode) => {
  const [rows] = await db.query(
    `SELECT d.payout_api_key_encrypted
     FROM merchant_details d
     WHERE d.merchant_code=?`,
    [merchantCode]
  );
  return rows[0];
};

exports.findByCodeAndTokenHash = async (merchantCode, tokenHash) => {
  const [rows] = await db.query(
    `SELECT m.id, m.status, d.payin_enabled, d.payout_enabled
     FROM merchants m
     JOIN merchant_details d ON d.merchant_id=m.id
     WHERE d.merchant_code=? AND d.merchant_token_hash=?`,
    [merchantCode, tokenHash]
  );
  return rows[0];
};

exports.findByCodeAndPayoutApiKeyHash = async (merchantCode, keyHash) => {
  const [rows] = await db.query(
    `SELECT m.id, m.name, m.email, m.status, d.merchant_code, d.mobile,
      d.company_name, d.payout_enabled
     FROM merchants m
     JOIN merchant_details d ON d.merchant_id=m.id
     WHERE d.merchant_code=? AND d.payout_api_key_hash=?`,
    [merchantCode, keyHash]
  );
  return rows[0];
};

exports.findPublicPayinMerchantByCode = async (merchantCode) => {
  const [rows] = await db.query(
    `SELECT m.id, m.status, d.merchant_code, d.company_name, d.payin_enabled,
      d.payin_min_amount, d.payin_max_amount
     FROM merchants m
     JOIN merchant_details d ON d.merchant_id=m.id
     WHERE d.merchant_code=?`,
    [merchantCode]
  );
  return rows[0];
};

exports.getLedger = async (merchantCode) => {
  const [rows] = await db.query(
    `SELECT l.id, l.entry_type, l.amount, l.commission_amount,
      l.balance_after, l.reference, l.description, l.created_at
     FROM merchant_wallet_ledger l
     JOIN merchant_details d ON d.merchant_id=l.merchant_id
     WHERE d.merchant_code=?
     ORDER BY l.id DESC
     LIMIT 100`,
    [merchantCode]
  );
  return rows;
};

exports.createLedgerEntry = async (merchantCode, entry) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [merchants] = await connection.query(
      `SELECT m.id
       FROM merchants m
       JOIN merchant_details d ON d.merchant_id=m.id
       WHERE d.merchant_code=?
       FOR UPDATE`,
      [merchantCode]
    );
    if (!merchants.length) {
      await connection.rollback();
      return null;
    }

    const merchantId = merchants[0].id;
    const [[totals]] = await connection.query(
      `SELECT COALESCE(SUM(CASE WHEN entry_type='credit' THEN amount
        WHEN entry_type='debit' THEN -amount ELSE 0 END), 0) AS balance
       FROM merchant_wallet_ledger
       WHERE merchant_id=?`,
      [merchantId]
    );
    const balanceCents = decimalToCents(totals.balance);
    const amountCents = BigInt(Math.round(entry.amount * 100));
    if (entry.type === 'debit' && amountCents > balanceCents) {
      const error = new Error('Insufficient merchant wallet balance');
      error.status = 409;
      throw error;
    }

    const balanceAfterCents = balanceCents +
      (entry.type === 'credit' ? amountCents : entry.type === 'debit' ? -amountCents : 0);
    if (balanceAfterCents > 999999999999n) {
      const error = new Error('Merchant wallet balance limit exceeded');
      error.status = 409;
      throw error;
    }
    const balanceAfter = centsToDecimal(balanceAfterCents);
    const [result] = await connection.query(
      `INSERT INTO merchant_wallet_ledger (
        merchant_id, entry_type, amount, commission_amount, balance_after,
        reference, description
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        merchantId, entry.type, entry.amount, entry.commissionAmount,
        balanceAfter, entry.reference, entry.description
      ]
    );
    const [[created]] = await connection.query(
      `SELECT id, entry_type, amount, commission_amount, balance_after,
        reference, description, created_at
       FROM merchant_wallet_ledger WHERE id=?`,
      [result.insertId]
    );
    await connection.commit();
    return created;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Failed to roll back wallet ledger entry:', rollbackError.message);
    }
    throw error;
  } finally {
    connection.release();
  }
};

exports.findForAuthentication = async (id) => {
  const [rows] = await db.query(
    `SELECT m.id, m.name, m.email, m.status, d.merchant_code, d.mobile, d.company_name,
      d.payin_enabled, d.payout_enabled
     FROM merchants m
     LEFT JOIN merchant_details d ON d.merchant_id=m.id
     WHERE m.id=?`,
    [id]
  );
  return rows[0];
};
