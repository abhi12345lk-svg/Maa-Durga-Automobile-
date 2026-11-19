const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_change_me_in_production';

// Verify JWT token
const requireAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing or invalid authentication token' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Unauthorized: Token has expired or is invalid' });
  }
};

// Check role-based permission
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const userRole = (req.user.role || 'STAFF').toUpperCase();
    
    // ADMIN has blanket access to everything
    if (userRole === 'ADMIN') {
      return next();
    }

    const normalizedAllowed = allowedRoles.map(r => r.toUpperCase());
    if (normalizedAllowed.includes(userRole)) {
      return next();
    }

    return res.status(403).json({
      error: `Access Forbidden: Role '${userRole}' does not have permission for this action. Allowed: ${allowedRoles.join(', ')}`
    });
  };
};

module.exports = {
  requireAuth,
  authorize
};
