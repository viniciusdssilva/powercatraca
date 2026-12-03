const { verifyMotor } = require('./scripts/verify-motor.cjs');
const { verifyPortalPatch } = require('./scripts/apply-webview-privacy-patch.cjs');

module.exports = ({ config }) => {
  verifyMotor();
  verifyPortalPatch();
  return config;
};
