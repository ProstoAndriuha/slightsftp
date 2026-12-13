#!/usr/bin/env node
/**
 * Builds every app icon from assets/icon.svg:   node tools/generate-icons.js
 *
 *   assets/icon.png          1024 px: window, tray, macOS .dmg, web GUI
 *   assets/icon.ico          Windows (window and tray)
 *   build/icons/NxN.png      Linux .deb / AppImage, 16-512 px (hicolor sizes)
 *   build/icon.png           256 px
 *   build/icon.ico           Windows installer and shortcuts
 *
 * Renders with Playwright's Chromium (a dev dependency), so the edges are
 * anti-aliased the same way at every size.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');
const pngToIco = require('png-to-ico');

const root = path.join(__dirname, '..');
const svg = fs.readFileSync(path.join(root, 'assets', 'icon.svg'), 'utf8');
const LINUX_SIZES = [16, 24, 32, 48, 64, 128, 256, 512];
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const render = async (size) => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<html><body style="margin:0;background:transparent">` +
      svg.replace('<svg ', `<svg style="display:block;width:${size}px;height:${size}px" `) +
      `</body></html>`);
    return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  };

  const out = {};
  for (const size of new Set([...LINUX_SIZES, ...ICO_SIZES, 1024])) out[size] = await render(size);
  await browser.close();

  const write = (rel, buf) => {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, buf);
    console.log(`✓ ${rel}`);
  };
  write('assets/icon.png', out[1024]);
  write('build/icon.png', out[256]);
  for (const size of LINUX_SIZES) write(`build/icons/${size}x${size}.png`, out[size]);
  const ico = await (pngToIco.default || pngToIco)(ICO_SIZES.map(s => out[s]));
  write('assets/icon.ico', ico);
  write('build/icon.ico', ico);
}

main().catch(err => { console.error('✗', err.message); process.exit(1); });
