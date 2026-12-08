const db = require('../../config/db');
const notifications = require('../notification/repository');

const lockName = 'ultrapay_daily_payin_settlement';
const maximumBalanceCents = 999999999999n;

function decimalToCents(value) {
  const text = String(value);
  const negative = text.startsWith('-');
  const [whole, fraction = ''] = (negative ? text.slice(1) : text).split('.');
  const cents = BigInt(whole) * 100n + BigInt((fraction + '00').slice(0, 2));
  return negative ? -cents : cents;
}

function centsToDecimal(cents) {
  const negative = cents < 0n;
  const absolute = negative ? -cents : cents;
  return `${negative ? '-' : ''}${absolute / 100n}.${(absolute % 100n)
    .toString().padStart(2, '0')}`;
}

function netAmountCents(payment) {
  return payment.net_amount === null
    ? decimalToCents(payment.amount) - decimalToCents(payment.commission_amount || 0)
    : decimalToCents(payment.net_amount);
}

async function settleMerchantDate(connection, merchantId, transactionDate) {
  await connection.beginTransaction();
  try {
    const [merchantRows] = await connection.query(
      `SELECT m.id, d.merchant_code
       FROM merchants m
       JOIN merchant_details d ON d.merchant_id=m.id
       WHERE m.id=? FOR UPDATE`,
      [merchantId]
    );
    if (!merchantRows.length) {
      throw new Error(`Merchant ${merchantId} was not found during daily payin settlement`);
    }

    const [payments] = await connection.query(
      `SELECT id, reference, amount, commission_amount, net_amount
       FROM payments
       WHERE merchant_id=? AND currency='INR'
         AND status='succeeded' AND settlement_status='pending'
         AND daily_settlement_id IS NULL
         AND created_at>=? AND created_at<DATE_ADD(?, INTERVAL 1 DAY)
       ORDER BY id
       FOR UPDATE`,
      [merchantId, transactionDate, transactionDate]
    );
    if (!payments.length) {
      await connection.commit();
      return false;
    }

    const totals = payments.reduce((sum, payment) => {
      const amountCents = decimalToCents(payment.amount);
      const commissionCents = decimalToCents(payment.commission_amount || 0);
      const netCents = netAmountCents(payment);
      if (amountCents <= 0n || commissionCents < 0n ||
          commissionCents > amountCents || netCents < 0n ||
          netCents > amountCents || amountCents - commissionCents !== netCents) {
        throw new Error(`Payin ${payment.id} has invalid settlement amounts`);
      }
      sum.payin += amountCents;
      sum.charge += commissionCents;
      sum.settled += netCents;
      return sum;
    }, { payin: 0n, charge: 0n, settled: 0n });

    if (totals.payin <= 0n || totals.payin > maximumBalanceCents ||
        totals.charge < 0n || totals.charge > totals.payin ||
        totals.settled < 0n || totals.settled > totals.payin ||
        totals.settled > maximumBalanceCents ||
        totals.payin - totals.charge !== totals.settled) {
      throw new Error(
        `Daily payin settlement amount is invalid or exceeds the supported range for merchant ${merchantId}`
      );
    }

    const [[wallet]] = await connection.query(
      `SELECT COALESCE(SUM(CASE WHEN entry_type='credit' THEN amount
        WHEN entry_type='debit' THEN -amount ELSE 0 END), 0) AS balance
       FROM merchant_wallet_ledger
       WHERE merchant_id=?`,
      [merchantId]
    );
    let balanceAfterCents = decimalToCents(wallet.balance);
    if (balanceAfterCents + totals.settled > maximumBalanceCents ||
        balanceAfterCents + totals.settled < -maximumBalanceCents) {
      throw new Error(`Merchant wallet balance limit exceeded for merchant ${merchantId}`);
    }

    const reference = `PAYIN-WALLET-${transactionDate.replace(/-/g, '')}-${merchantId}-${payments[0].id}`;
    const [settlementResult] = await connection.query(
      `INSERT INTO merchant_settlements (
        merchant_id, settlement_date, transaction_date, settlement_type,
        batch_reference, payin_amount, charge_amount, settled_amount,
        mode, utr, status
      ) VALUES (?, CURRENT_DATE(), ?, 'daily_payin', ?, ?, ?, ?, 'WALLET', NULL, 'settled')`,
      [
        merchantId,
        transactionDate,
        reference,
        centsToDecimal(totals.payin),
        centsToDecimal(totals.charge),
        centsToDecimal(totals.settled)
      ]
    );

    let firstLedgerId;
    for (const payment of payments) {
      const paymentNetCents = netAmountCents(payment);
      balanceAfterCents += paymentNetCents;
      const [ledgerResult] = await connection.query(
        `INSERT INTO merchant_wallet_ledger (
          merchant_id, entry_type, amount, commission_amount, balance_after,
          reference, description
        ) VALUES (?, 'credit', ?, 0, ?, ?, ?)`,
        [
          merchantId,
          centsToDecimal(paymentNetCents),
          centsToDecimal(balanceAfterCents),
          payment.reference,
          `Payin ${payment.reference} settled in daily batch ${reference}`
        ]
      );
      if (firstLedgerId === undefined) firstLedgerId = ledgerResult.insertId;
    }
    await connection.query(
      'UPDATE merchant_settlements SET wallet_ledger_id=? WHERE id=?',
      [firstLedgerId, settlementResult.insertId]
    );

    await connection.query(
      `UPDATE payments
       SET settlement_status='settled', daily_settlement_id=?,
         updated_at=CURRENT_TIMESTAMP
       WHERE id IN (${payments.map(() => '?').join(', ')})`,
      [settlementResult.insertId, ...payments.map(payment => payment.id)]
    );
    await notifications.createForMerchant(connection, merchantId, {
      category: 'payin',
      title: 'Daily payin settlement credited',
      message: `INR ${centsToDecimal(totals.settled)} for ${transactionDate} payins was credited to your wallet.`,
      resourceType: 'settlement',
      resourceId: `ST${String(settlementResult.insertId).padStart(6, '0')}`
    });

    await connection.commit();
    return true;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Failed to roll back daily payin settlement:', rollbackError.message);
    }
    throw error;
  }
}

exports.run = async () => {
  const connection = await db.getConnection();
  let lockAcquired = false;
  try {
    const [lockRows] = await connection.query(
      'SELECT GET_LOCK(?, 0) AS acquired',
      [lockName]
    );
    lockAcquired = Number(lockRows[0].acquired) === 1;
    if (!lockAcquired) return { skipped: true, settledCount: 0 };

    const [settings] = await connection.query(
      `SELECT DATE_FORMAT(active_from, '%Y-%m-%d') AS active_from
       FROM daily_payin_settlement_settings
       WHERE id=1`
    );
    if (!settings.length) {
      throw new Error('Daily payin settlement activation date is missing');
    }

    const [groups] = await connection.query(
      `SELECT p.merchant_id,
        DATE_FORMAT(DATE(p.created_at), '%Y-%m-%d') AS transaction_date
       FROM payments p
       WHERE p.currency='INR' AND p.status='succeeded'
         AND p.settlement_status='pending'
         AND p.daily_settlement_id IS NULL
         AND DATE(p.created_at)>=?
         AND p.created_at<CURRENT_DATE()
       GROUP BY p.merchant_id, DATE(p.created_at)
       ORDER BY DATE(p.created_at), p.merchant_id`,
      [settings[0].active_from]
    );

    let settledCount = 0;
    const failures = [];
    for (const group of groups) {
      try {
        if (await settleMerchantDate(
          connection, group.merchant_id, group.transaction_date
        )) {
          settledCount += 1;
        }
      } catch (error) {
        failures.push(error);
        console.error(
          `Daily payin settlement failed for merchant ${group.merchant_id} on ${group.transaction_date}:`,
          error.message
        );
      }
    }
    if (failures.length) {
      throw new Error(`Daily payin settlement failed for ${failures.length} merchant/date group(s)`);
    }
    return { skipped: false, settledCount };
  } finally {
    if (lockAcquired) {
      try {
        const [releaseRows] = await connection.query(
          'SELECT RELEASE_LOCK(?) AS released',
          [lockName]
        );
        if (Number(releaseRows[0].released) !== 1) {
          console.error('Unable to confirm release of the daily payin settlement lock');
        }
      } catch (error) {
        console.error('Failed to release the daily payin settlement lock:', error.message);
      }
    }
    connection.release();
  }
};
