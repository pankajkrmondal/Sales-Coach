/**
 * Playwright global setup: authenticates each test role and saves storage state.
 * Runs once before any specs. Each role's token is saved to .auth/<role>.json.
 *
 * Usage: Called by Playwright as globalSetup in playwright.config.js
 * Credentials come from frontend/.env.e2e
 */

import { chromium } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

// Load .env.e2e
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.join(__dirname, '..', '.env.e2e');

if (!fs.existsSync(envPath)) {
  throw new Error(
    `Missing frontend/.env.e2e file.\n` +
    `Create it with E2E credentials. See frontend/.env.e2e.example for the template.`
  );
}

// Parse .env.e2e file (simple line-by-line parser)
const envContent = fs.readFileSync(envPath, 'utf-8');
envContent.split('\n').forEach((line) => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#')) {
    const [key, ...valueParts] = trimmed.split('=');
    if (key) {
      const value = valueParts.join('=').trim();
      // Remove quotes if present
      process.env[key.trim()] = value.replace(/^["']|["']$/g, '');
    }
  }
});

const baseURL = process.env.E2E_BASE_URL || 'http://localhost:5173';

// Define test roles and their credentials
const roles = [
  {
    name: 'super-admin',
    email: process.env.E2E_SUPERADMIN_EMAIL,
    password: process.env.E2E_SUPERADMIN_PASSWORD,
  },
  {
    name: 'company-admin',
    email: process.env.E2E_ADMIN_EMAIL,
    password: process.env.E2E_ADMIN_PASSWORD,
  },
  {
    name: 'learner1',
    email: process.env.E2E_LEARNER1_EMAIL,
    password: process.env.E2E_LEARNER1_PASSWORD,
  },
  {
    name: 'learner2',
    email: process.env.E2E_LEARNER2_EMAIL,
    password: process.env.E2E_LEARNER2_PASSWORD,
  },
];

/**
 * Authenticates a single role by logging in and saving the storage state.
 */
async function authenticateRole(role) {
  console.log(`🔐 Authenticating ${role.name}...`);

  // Validate credentials
  if (!role.email || !role.password) {
    throw new Error(
      `Missing credentials for ${role.name}.\n` +
      `Set E2E_${role.name.toUpperCase()}_EMAIL and E2E_${role.name.toUpperCase()}_PASSWORD in frontend/.env.e2e`
    );
  }

  const browser = await chromium.launch();
  const page = await browser.newPage({ baseURL });

  try {
    // Navigate to login
    await page.goto('/login', { waitUntil: 'load' });

    // Wait for email input to be visible (Ant Design input field)
    await page.waitForSelector('input[placeholder="you@company.com"]', { timeout: 30000 });

    // Fill in credentials
    await page.fill('input[placeholder="you@company.com"]', role.email);
    await page.fill('input[placeholder="Your password"]', role.password);

    // Submit login form
    await page.click('button[type="submit"]');

    // Wait a moment for the login to process
    await page.waitForTimeout(2000);

    // Verify we got a token
    const token = await page.evaluate(() => localStorage.getItem('sc_token'));
    if (!token) {
      throw new Error(`No token found in localStorage after login for ${role.name}`);
    }

    // Save storage state (includes localStorage)
    const authDir = path.join(__dirname, '.auth');
    if (!fs.existsSync(authDir)) {
      fs.mkdirSync(authDir, { recursive: true });
    }

    const storageStatePath = path.join(authDir, `${role.name}.json`);
    const storageState = await page.context().storageState();
    fs.writeFileSync(storageStatePath, JSON.stringify(storageState, null, 2));

    console.log(`✓ ${role.name}: token saved to .auth/${role.name}.json`);
  } catch (error) {
    console.error(`❌ Failed to authenticate ${role.name}: ${error.message}`);
    throw error;
  } finally {
    await browser.close();
  }
}

/**
 * Runs authentication for all roles.
 */
async function globalSetup() {
  console.log('\n📋 E2E Auth Setup\n');
  console.log(`Base URL: ${baseURL}`);

  for (const role of roles) {
    await authenticateRole(role);
  }

  console.log('\n✅ All roles authenticated!\n');
}

export default globalSetup;
