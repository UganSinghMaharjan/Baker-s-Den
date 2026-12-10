import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { generateCryptoSuffix, normalizeTrackCode } from '../data/store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.resolve(__dirname, '../data/db.json');

function runMigration() {
  if (!fs.existsSync(dbPath)) {
    console.log('No db.json found to migrate.');
    return;
  }

  const raw = fs.readFileSync(dbPath, 'utf8');
  const backupPath = path.resolve(__dirname, `../data/db.backup-${Date.now()}.json`);
  fs.writeFileSync(backupPath, raw, 'utf8');
  console.log(`Created backup at ${backupPath}`);

  const parsed = JSON.parse(raw);
  const orders = Array.isArray(parsed.orders) ? parsed.orders : [];
  let maxSeq = Number(parsed.orderSequence) || 20260015;
  const usedOrderIds = new Set();

  for (const o of orders) {
    if (o.orderId) {
      usedOrderIds.add(String(o.orderId).trim().toUpperCase());
      const m = String(o.orderId).match(/^BD-(\d{6,10})$/i);
      if (m) {
        const n = Number(m[1]);
        if (n > maxSeq) maxSeq = n;
      }
    }
  }

  const usedTrackCodes = new Set(
    orders.filter((o) => o.trackingId).map((o) => normalizeTrackCode(o.trackingId))
  );

  let updatedCount = 0;
  for (const order of orders) {
    let touched = false;
    if (!order.orderId || typeof order.orderId !== 'string' || !order.orderId.trim()) {
      maxSeq += 1;
      while (usedOrderIds.has(`BD-${maxSeq}`)) {
        maxSeq += 1;
      }
      order.orderId = `BD-${maxSeq}`;
      usedOrderIds.add(order.orderId);
      touched = true;
    }

    if (!order.trackingId || typeof order.trackingId !== 'string' || !order.trackingId.trim()) {
      let suffix = generateCryptoSuffix(6);
      while (usedTrackCodes.has(suffix)) {
        suffix = generateCryptoSuffix(6);
      }
      order.trackingId = `TRK-${suffix}`;
      usedTrackCodes.add(suffix);
      touched = true;
    }

    if (touched) updatedCount += 1;
  }

  parsed.orderSequence = maxSeq;

  if (updatedCount > 0) {
    const tmpPath = `${dbPath}.tmp-${process.pid}`;
    fs.writeFileSync(tmpPath, JSON.stringify(parsed, null, 2), 'utf8');
    fs.renameSync(tmpPath, dbPath);
    console.log(`Migrated ${updatedCount} existing order(s) to ensure both Order ID and Track ID.`);
  } else {
    console.log(`All ${orders.length} existing order(s) already have both Order ID and Track ID.`);
  }
}

runMigration();
