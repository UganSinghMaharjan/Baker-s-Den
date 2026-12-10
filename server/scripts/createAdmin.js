#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.resolve(__dirname, '..');
const dataDir = path.join(serverDir, 'data');
const adminFile = path.join(dataDir, 'admin.json');
const envFile = path.join(serverDir, '.env');

function askQuestion(rl, promptText) {
  return new Promise((resolve) => rl.question(promptText, (ans) => resolve(ans.trim())));
}

async function main() {
  const args = process.argv.slice(2);
  let email = '';
  let password = '';

  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--email' && args[i + 1]) email = args[i + 1].trim();
    if (args[i] === '--password' && args[i + 1]) password = args[i + 1];
  }

  if (!email || !password) {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    console.log("=== Baker's Den — Create / Update Staff Admin ===");
    if (!email) {
      email = await askQuestion(rl, 'Admin Email (e.g. admin@bakersden.atelier): ');
    }
    if (!password) {
      password = await askQuestion(rl, 'Admin Password (min 8 chars): ');
    }
    rl.close();
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Error: Please provide a valid email address.');
    process.exit(1);
  }
  if (!password || password.length < 8) {
    console.error('Error: Password must be at least 8 characters.');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(
    adminFile,
    JSON.stringify(
      {
        email: email.toLowerCase(),
        passwordHash,
        updatedAt: new Date().toISOString(),
      },
      null,
      2
    ),
    'utf8'
  );

  // Also update or append ADMIN_EMAIL and ADMIN_PASSWORD_HASH in server/.env
  let envContent = '';
  if (fs.existsSync(envFile)) {
    envContent = fs.readFileSync(envFile, 'utf8');
  }
  const lines = envContent
    .split('\n')
    .filter(
      (line) =>
        !line.startsWith('ADMIN_EMAIL=') && !line.startsWith('ADMIN_PASSWORD_HASH=')
    );
  lines.push(`ADMIN_EMAIL=${email.toLowerCase()}`);
  lines.push(`ADMIN_PASSWORD_HASH=${passwordHash}`);
  fs.writeFileSync(envFile, `${lines.filter(Boolean).join('\n')}\n`, 'utf8');

  console.log(`\n✓ Admin credentials saved for ${email.toLowerCase()}`);
  console.log(`  - Stored bcrypt hash in: ${adminFile}`);
  console.log(`  - Updated ADMIN_EMAIL and ADMIN_PASSWORD_HASH in: ${envFile}`);
}

main().catch((err) => {
  console.error('Failed to create admin:', err.message);
  process.exit(1);
});
