const payoutApiDocs = require('../../src/modules/payout/docs-spec');

module.exports = {
  up: async (db) => {
    await db.query(
      `INSERT INTO api_documentation_specs (document_key, specification)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE specification=VALUES(specification)`,
      ['merchant_payout', JSON.stringify(payoutApiDocs)]
    );
  }
};
