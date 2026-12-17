import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultProfile } from '../systems/saving/SaveManager';
import { ProgressionManager } from './ProgressionManager';

test('ProgressionManager deducts credits and unlocks vehicle when affordable', () => {
  const pm = new ProgressionManager();
  const base = { ...createDefaultProfile(), credits: 25000 };

  const res = pm.unlockVehicle(base, 'dune_hawk'); // 18000 CR
  assert.equal(res.success, true);
  assert.equal(res.updated.credits, 7000);
  assert.equal(res.updated.selectedVehicle, 'dune_hawk');
  assert.ok(res.updated.unlockedVehicles.includes('dune_hawk'));
});

test('ProgressionManager blocks purchase when credits are insufficient', () => {
  const pm = new ProgressionManager();
  const base = { ...createDefaultProfile(), credits: 12000 };

  const res = pm.unlockVehicle(base, 'dune_hawk'); // 18000 CR
  assert.equal(res.success, false);
  assert.equal(res.updated.credits, 12000);
  assert.equal(res.updated.unlockedVehicles.includes('dune_hawk'), false);
});

test('ProgressionManager merges customization patches cleanly per vehicle', () => {
  const pm = new ProgressionManager();
  const base = createDefaultProfile();
  const updated = pm.updateCustomization(base, 'vortex_x', {
    paintColor: '#00E5FF',
    finish: 'pearl',
    underglowEnabled: true,
  });

  assert.equal(updated.customizations.vortex_x.paintColor, '#00E5FF');
  assert.equal(updated.customizations.vortex_x.finish, 'pearl');
  assert.equal(updated.customizations.vortex_x.underglowEnabled, true);
  assert.equal(updated.customizations.raven_gt.paintColor, base.customizations.raven_gt.paintColor);
});
