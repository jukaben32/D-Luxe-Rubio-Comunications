module.exports = async function handler(_req, res) {
  const configured = Boolean(process.env.DATABASE_URL);
  res.status(configured ? 200 : 503).json({
    ok: configured,
    databaseConfigured: configured,
  });
};
