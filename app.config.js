const { verifyMotor } = require('./scripts/verify-motor.cjs');

module.exports = ({ config }) => {
  verifyMotor();
  return config;
};
