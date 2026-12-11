import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AIRacingLine } from './AIRacingLine';
import { AIDecisionSystem } from './AIDecisionSystem';
import { COMPETITIVE_OPPONENT_ROSTER } from './AIManager';

function buildOvalTestCurve(): THREE.CatmullRomCurve3 {
  // Closed circuit with long straights and tight hairpin ends
  const pts: THREE.Vector3[] = [];
  const rx = 240;
  const rz = 90;
  const count = 24;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * rx, 0, Math.sin(a) * rz));
  }
  return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.45);
}

test('AIRacingLine samples closed circuit nodes, keeps apex offsets inside track bounds, and triggers corner braking lookahead', () => {
  const curve = buildOvalTestCurve();
  const line = new AIRacingLine(curve, 8.0, 200);

  assert.equal(line.nodes.length, 200);
  assert.ok(line.totalLengthM > 800, 'Circuit arc length should exceed 800m');
  assert.ok(line.minimapPath.length >= 40, 'Minimap polyline should be populated');

  for (const node of line.nodes) {
    assert.ok(
      Math.abs(node.optimalLateralOffset) <= line.safeMaxLateral + 1e-6,
      'Apex offset must never exceed safeMaxLateral',
    );
    assert.ok(node.baseTargetSpeedMps >= 26 && node.baseTargetSpeedMps <= 98);
    assert.ok(node.minimapX >= 0 && node.minimapX <= 1);
    assert.ok(node.minimapY >= 0 && node.minimapY <= 1);
  }

  // Pick node approaching tight end turn (x ~ +rx -> high curvature)
  let sharpestIdx = 0;
  let maxCurv = 0;
  for (const n of line.nodes) {
    if (n.curvature > maxCurv) {
      maxCurv = n.curvature;
      sharpestIdx = n.index;
    }
  }
  assert.ok(maxCurv > 0.008, 'Oval ends should produce noticeable corner curvature');

  const approachIdx = (sharpestIdx - 6 + line.nodes.length) % line.nodes.length;
  const highSpeedLookahead = line.analyzeLookahead(approachIdx, 75, 'medium', 92);
  assert.equal(highSpeedLookahead.shouldBrake, true, 'High-speed approach to tight curve should trigger braking');

  const easyLookahead = line.analyzeLookahead(approachIdx, 50, 'easy', 92);
  const hardLookahead = line.analyzeLookahead(approachIdx, 50, 'hard', 92);
  assert.ok(
    hardLookahead.cornerTargetSpeedMps > easyLookahead.cornerTargetSpeedMps,
    'Hard AI should carry faster target corner speed than Easy AI',
  );
});

test('AIDecisionSystem distinguishes difficulties, overtakes slower blockers cleanly, avoids collisions, and recovers off-track cars', () => {
  const curve = buildOvalTestCurve();
  const line = new AIRacingLine(curve, 8.0, 200);
  const decider = new AIDecisionSystem();
  const rival = COMPETITIVE_OPPONENT_ROSTER[0];

  const startNode = line.getNode(25);
  const carHeading = Math.atan2(-startNode.tangent.x, -startNode.tangent.z);
  const projOnLine = line.projectPosition(startNode.position, 25);

  // 1. Speed cap difference across Easy vs Hard
  const easyOut = decider.evaluate({
    dt: 1 / 60,
    racerId: rival.id,
    difficulty: 'easy',
    profile: rival,
    racingLine: line,
    projection: projOnLine,
    vehiclePos: startNode.position.clone(),
    headingRad: carHeading,
    speedMps: 20,
    vehicleMaxSpeedMps: 90,
    nearbyRacers: [],
    finished: false,
    stuckTimerSec: 0,
    mistakeTimerSec: 0,
    laneHoldTimerSec: 0,
    currentPreferredOffset: 0,
    seedOffset: 0.2,
    elapsedSec: 5,
  });

  const hardOut = decider.evaluate({
    dt: 1 / 60,
    racerId: rival.id,
    difficulty: 'hard',
    profile: rival,
    racingLine: line,
    projection: projOnLine,
    vehiclePos: startNode.position.clone(),
    headingRad: carHeading,
    speedMps: 20,
    vehicleMaxSpeedMps: 90,
    nearbyRacers: [],
    finished: false,
    stuckTimerSec: 0,
    mistakeTimerSec: 0,
    laneHoldTimerSec: 0,
    currentPreferredOffset: 0,
    seedOffset: 0.2,
    elapsedSec: 5,
  });

  assert.ok(hardOut.targetSpeedMps > easyOut.targetSpeedMps, 'Hard AI target speed must exceed Easy AI');

  // 2. Tactical Overtaking around slower car ahead on right side of track
  const straightIdx = 50; // flat side straight (z = +rz, tangent ~ -x)
  const strNode = line.getNode(straightIdx);
  const strHeading = Math.atan2(-strNode.tangent.x, -strNode.tangent.z);
  const strProj = line.projectPosition(strNode.position, straightIdx);
  const aheadT = line.getTForDistanceOffset(strNode.t, 15);
  const blockerPos = curve.getPointAt(aheadT).addScaledVector(strNode.right, 1.0);

  const overtakeOut = decider.evaluate({
    dt: 0.05,
    racerId: rival.id,
    difficulty: 'hard',
    profile: { ...rival, aggression: 0.88 },
    racingLine: line,
    projection: strProj,
    vehiclePos: strNode.position.clone(),
    headingRad: strHeading,
    speedMps: 52,
    vehicleMaxSpeedMps: 92,
    nearbyRacers: [
      {
        racerId: 'slow_car',
        position: blockerPos,
        speedMps: 30,
        t: aheadT,
        lateralOffset: 1.0,
      },
    ],
    finished: false,
    stuckTimerSec: 0,
    mistakeTimerSec: 0,
    laneHoldTimerSec: 0,
    currentPreferredOffset: 0.2,
    seedOffset: 0,
    elapsedSec: 12,
  });

  assert.equal(overtakeOut.state, 'Overtaking');
  assert.ok(
    Math.abs(overtakeOut.preferredLaneOffset) <= line.safeMaxLateral,
    'Overtake lane must remain inside safe track margins',
  );

  // 3. Collision Avoidance when another car is dangerously close right in front
  const nearT = line.getTForDistanceOffset(strNode.t, 4.8);
  const nearPos = curve.getPointAt(nearT);
  const avoidOut = decider.evaluate({
    dt: 0.05,
    racerId: rival.id,
    difficulty: 'medium',
    profile: rival,
    racingLine: line,
    projection: strProj,
    vehiclePos: strNode.position.clone(),
    headingRad: strHeading,
    speedMps: 45,
    vehicleMaxSpeedMps: 90,
    nearbyRacers: [
      {
        racerId: 'blocker',
        position: nearPos,
        speedMps: 18,
        t: nearT,
        lateralOffset: 0,
      },
    ],
    finished: false,
    stuckTimerSec: 0,
    mistakeTimerSec: 0,
    laneHoldTimerSec: 0,
    currentPreferredOffset: 0,
    seedOffset: 0,
    elapsedSec: 8,
  });
  assert.equal(avoidOut.state, 'AvoidingCollision');
  assert.ok(avoidOut.input.brake > 0.2, 'Collision avoidance should apply brake when closing fast');

  // 4. Recovery state when stuck or off-track beyond barrier line
  const offPos = strNode.position.clone().addScaledVector(strNode.right, 13.0);
  const offProj = line.projectPosition(offPos, straightIdx);
  const recoverOut = decider.evaluate({
    dt: 0.05,
    racerId: rival.id,
    difficulty: 'medium',
    profile: rival,
    racingLine: line,
    projection: offProj,
    vehiclePos: offPos,
    headingRad: strHeading,
    speedMps: 1,
    vehicleMaxSpeedMps: 90,
    nearbyRacers: [],
    finished: false,
    stuckTimerSec: 2.9,
    mistakeTimerSec: 0,
    laneHoldTimerSec: 0,
    currentPreferredOffset: 0,
    seedOffset: 0,
    elapsedSec: 15,
  });
  assert.equal(recoverOut.state, 'Recovering');
  assert.equal(recoverOut.needsRecovery, true);
});
