// Indice de middlewares
// Permite importarlos todos desde un solo lugar
const { authenticateToken, generateAccessToken, generateRefreshToken } = require('./auth');
const { authorize, authorizeEngagementMember, authorizeFindingEdit } = require('./rbac');
const { loginLimiter, apiLimiter } = require('./rateLimiter');
const errorHandler = require('./errorHandler');
const inputSanitizer = require('./inputSanitizer');

module.exports = {
  authenticateToken,
  generateAccessToken,
  generateRefreshToken,
  authorize,
  authorizeEngagementMember,
  authorizeFindingEdit,
  loginLimiter,
  apiLimiter,
  errorHandler,
  inputSanitizer
};