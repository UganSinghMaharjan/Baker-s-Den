import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  generateCryptoSuffix,
  isValidPublicTrackingCode,
  normalizeTrackingCodeInput,
} from '../data/store.js';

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
  const usedTrackingNorms = new Set();

  for (const o of orders) {
    if (o.orderId) {
      usedOrderIds.add(String(o.orderId).trim().toUpperCase());
      const m = String(o.orderId).match(/^BD-(\d{6,10})$/i);
      if (m) {
        const n = Number(m[1]);
        if (n > maxSeq) maxSeq = n;
      }
    }
    if (o.trackingId && isValidPublicTrackingCode(o.trackingId)) {
      usedTrackingNorms.add(normalizeTrackingCodeInput(o.trackingId));
    }
  }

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

    if (!order.trackingId || !isValidPublicTrackingCode(order.trackingId)) {
      if (order.trackingId && String(order.trackingId).toUpperCase().startsWith('TRK-')) {
        order.legacyTrackingId = order.trackingId;
      }
      let candidate = '';
      while (!candidate) {
        const suffix = generateCryptoSuffix(6);
        if (/^\d+$/.test(suffix)) continue;
        const c = `BD-${suffix}`;
        const norm = normalizeTrackingCodeInput(c);
        if (!usedTrackingNorms.has(norm) && !usedOrderIds.has(c)) {
          candidate = c;
          usedTrackingNorms.add(norm);
        }
      }
      order.trackingId = candidate;
      touched = true;
    }

    if (Array.isArray(order.statusHistory)) {
      const normalizedHistory = order.statusHistory.map((entry) => ({
        status: entry.to || entry.status || order.orderStatus || 'Placed',
        changedBy: entry.changedBy || (entry.status === 'Placed' ? 'customer' : 'staff'),
        changedAt: entry.changedAt || entry.timestamp || order.createdAt || new Date().toISOString(),
        ...(entry.field ? { field: entry.field } : {}),
      }));
      if (JSON.stringify(normalizedHistory) !== JSON.stringify(order.statusHistory)) {
        order.statusHistory = normalizedHistory;
        touched = true;
      }
    }

    if (touched) updatedCount += 1;
  }

  parsed.orderSequence = maxSeq;

  if (updatedCount > 0) {
    const tmpPath = `${dbPath}.tmp-${process.pid}`;
    fs.writeFileSync(tmpPath, JSON.stringify(parsed, null, 2), 'utf8');
    fs.renameSync(tmpPath, dbPath);
    console.log(
      `Migrated ${updatedCount} existing order(s) to BD-XXXXXX tracking codes and normalized statusHistory.`
    );
  } else {
    console.log(`All ${orders.length} existing order(s) already have valid BD-XXXXXX tracking codes.`);
  }
}

runMigration();
