const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');

const approvedMotor = 'bf9ca448af504b2876c3dcce201ea5fb161a2202c778a3435a03a0b4c32a772c';
// Also protect the mobile file's dependencies outside the function, including clamp.
const approvedMobileFile = 'e3f9fde8ad5d3869b4520721d6c911eb676b7a494cccd3fc5438071c05eb7550';
const approvedLegacyBlock = '2cdd0a49f0242850071910b8a20f7cc943c3487be386abc13466aa20df9d5c3f';
const motorFunction = /^function catraca\(.*\}$/m;
const motorBlock =
  /^\/\/ BEGIN POWERCATRACA MOTOR - PROTECTED\n([\s\S]*?)\n\/\/ END POWERCATRACA MOTOR - PROTECTED$/m;

function sha256(source) {
  return createHash('sha256').update(source).digest('hex');
}

function verifyMotor(root = resolve(__dirname, '..')) {
  const mobilePath = 'src/domain/motor.js';
  const legacyPath = 'legacy/src/powercatraca.js';
  const read = (path) => readFileSync(resolve(root, path), 'utf8').replace(/\r\n/g, '\n');

  const mobile = read(mobilePath);
  const legacy = motorBlock.exec(read(legacyPath))?.[1] ?? '';
  for (const [path, source] of [
    [mobilePath, mobile],
    [legacyPath, legacy],
  ]) {
    const motor = motorFunction.exec(source)?.[0];
    if (!motor || sha256(motor) !== approvedMotor) {
      throw new Error(
        `Motor protegido alterado: ${path}. Exige autorização e validação diferencial.`,
      );
    }
  }

  if (sha256(mobile) !== approvedMobileFile) {
    throw new Error(
      `Arquivo do motor protegido alterado: ${mobilePath}. Exige autorização e validação diferencial.`,
    );
  }
  if (sha256(legacy) !== approvedLegacyBlock) {
    throw new Error(
      `Bloco do motor protegido alterado: ${legacyPath}. Exige autorização e validação diferencial.`,
    );
  }
}

module.exports = { verifyMotor };

if (require.main === module) {
  verifyMotor();
  console.log('Motor protegido: hash aprovado preservado.');
}
