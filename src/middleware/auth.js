const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res
      .status(401)
      .json({ error: "Missing or invalid authorization header" });
  }

  const token = authHeader.split(" ")[1];
  const validToken = process.env.AUTH_TOKEN;

  if (token !== validToken) {
    return res.status(401).json({ error: "Invalid token" });
  }

  next();
};

module.exports = authMiddleware;
