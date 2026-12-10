const db = require('../../config/db');

exports.getSpecification = async () => {
  const [rows] = await db.query(
    `SELECT specification, updated_at
     FROM api_documentation_specs
     WHERE document_key=?`,
    ['merchant_payout']
  );
  if (!rows.length) {
    const error = new Error('Payout API documentation specification is not configured');
    error.status = 500;
    throw error;
  }

  let specification = rows[0].specification;
  if (Buffer.isBuffer(specification)) specification = specification.toString('utf8');
  if (typeof specification === 'string') {
    try {
      specification = JSON.parse(specification);
    } catch (error) {
      const parseError = new Error('Stored payout API documentation is invalid JSON');
      parseError.status = 500;
      throw parseError;
    }
  }
  if (!specification || typeof specification !== 'object' || Array.isArray(specification)) {
    const error = new Error('Stored payout API documentation must be a JSON object');
    error.status = 500;
    throw error;
  }
  if (!Array.isArray(specification.apis)) {
    const error = new Error('Stored payout API documentation must contain an apis array');
    error.status = 500;
    throw error;
  }
  return {
    specification,
    updatedAt: rows[0].updated_at
  };
};
