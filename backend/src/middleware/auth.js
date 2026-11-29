const jwt = require('jsonwebtoken');
const config = require('../config/env');
const ApiError = require('../utils/ApiError');

function authenticate(req, res, next) {
  const header = req.get('Authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return next(new ApiError(401, 'AUTH_REQUIRED', 'Please log in to continue.'));
  if (!config.jwtSecret) return next(new ApiError(503, 'AUTH_NOT_CONFIGURED', 'Authentication is not configured.'));
  try {
    const payload = jwt.verify(match[1], config.jwtSecret);
    req.user = { id: payload.sub };
    return next();
  } catch {
    return next(new ApiError(401, 'INVALID_TOKEN', 'Your session has expired. Please log in again.'));
  }
}

function optionalAuthenticate(req, res, next) {
  const header = req.get('Authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return next();
  if (!config.jwtSecret) return next(new ApiError(503, 'AUTH_NOT_CONFIGURED', 'Authentication is not configured.'));
  try {
    const payload = jwt.verify(match[1], config.jwtSecret);
    req.user = { id: payload.sub };
    return next();
  } catch {
    return next(new ApiError(401, 'INVALID_TOKEN', 'Your session has expired. Please log in again.'));
  }
}

module.exports = { authenticate, optionalAuthenticate };
