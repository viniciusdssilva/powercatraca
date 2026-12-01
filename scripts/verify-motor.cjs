const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');

const expected = 'bf9ca448af504b2876c3dcce201ea5fb161a2202c778a3435a03a0b4c32a772c';
for (const path of ['src/domain/motor.js', 'legacy/src/powercatraca.js']) {
  const source = readFileSync(resolve(process.cwd(), path), 'utf8');
  const motor = /function catraca\(.*\r?\n/.exec(source)?.[0].trim();
  if (!motor || createHash('sha256').update(motor).digest('hex') !== expected) {
    throw new Error(
      `Motor protegido alterado: ${path}. Exige autorização e validação diferencial.`,
    );
  }
}
console.log('Motor protegido: hash aprovado preservado.');
