import { spawn } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { X509Certificate, createPrivateKey } from 'node:crypto';
import { join, resolve, dirname, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
function fail(message) {
  console.error('[SpaFlow HTTPS] ' + message);
  process.exit(1);
}

const localAppData = process.env.LOCALAPPDATA;
const directory = process.env.SPAFLOW_FRONTEND_CERT_DIR
  || (localAppData && join(localAppData, 'SpaFlow', 'certificates', 'frontend'));
if (!directory || !isAbsolute(directory)) fail('Defina SPAFLOW_FRONTEND_CERT_DIR como caminho absoluto para os certificados de desenvolvimento.');

const certPath = resolve(directory, 'localhost.pem');
const keyPath = resolve(directory, 'localhost-key.pem');
const cli = join(root, 'node_modules', '@angular', 'cli', 'bin', 'ng.js');
for (const file of [certPath, keyPath, cli]) {
  if (!existsSync(file)) fail('Arquivo necessario nao encontrado: ' + file);
}

let certificate;
try {
  certificate = new X509Certificate(readFileSync(certPath));
  const key = createPrivateKey(readFileSync(keyPath));
  const now = Date.now();
  if (now < Date.parse(certificate.validFrom) || now > Date.parse(certificate.validTo)) {
    fail('Certificado localhost fora da validade.');
  }
  if (!certificate.checkHost('localhost', { subject: 'never' })) {
    fail('Certificado sem localhost valido no Subject Alternative Name.');
  }
  if (!certificate.checkPrivateKey(key)) {
    fail('Chave privada nao corresponde ao certificado configurado.');
  }
} catch {
  fail('Certificado/chave PEM invalido ou nao legivel.');
}

// Do not allow command-line flags to replace the agreed local TLS configuration.
const validateOnly = process.argv.length === 3 && process.argv[2] === '--validate-only';
if (process.argv.length > 2 && !validateOnly) {
  fail('Execute npm start sem parametros extras. A configuracao HTTPS local e fixa.');
}

console.log('[SpaFlow HTTPS] Certificado: ' + certPath);
console.log('[SpaFlow HTTPS] SHA1: ' + certificate.fingerprint.replaceAll(':', ''));
console.log('[SpaFlow HTTPS] URL: https://localhost:4200/');
if (validateOnly) {
  console.log('[SpaFlow HTTPS] Validacao local aprovada; servidor nao iniciado.');
  process.exit(0);
}

const child = spawn(process.execPath, [
  cli, 'serve', 'spaflow-web',
  '--configuration=development',
  '--host=localhost', '--port=4200', '--ssl=true',
  '--ssl-cert=' + certPath, '--ssl-key=' + keyPath
], { cwd: root, stdio: 'inherit', shell: false });
child.on('error', () => fail('Nao foi possivel iniciar Angular CLI.'));
child.on('exit', (code, signal) => {
  process.exitCode = code ?? (signal === 'SIGINT' ? 130 : 1);
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    if (child.exitCode === null) {
      try { child.kill(signal); } catch { /* child already exited */ }
    }
  });
}