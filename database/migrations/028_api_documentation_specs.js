const payinApiDocs = require('../../src/modules/payin/docs-spec');

module.exports = {
  up: async (db) => {
    await db.query(`CREATE TABLE api_documentation_specs (
      document_key VARCHAR(100) PRIMARY KEY,
      specification JSON NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP
    )`);
    await db.query(
      `INSERT INTO api_documentation_specs (document_key, specification)
       VALUES (?, ?)`,
      ['merchant_payin', JSON.stringify(payinApiDocs)]
    );
  }
};
