import { AssetManager } from '../../systems/assets/AssetManager';
import { buildAzureCoastCircuit } from '../tracks/AzureCoastCircuit';
import { getCircuitBlueprint } from '../tracks/TrackRegistry';
import { buildAlpineWorld } from './AlpineWorld';
import { buildDesertWorld } from './DesertWorld';
import { buildForestWorld } from './ForestWorld';
import { buildMetropolisWorld } from './MetropolisWorld';
import { WorldCircuitRig } from './WorldRig';

export type WorldCircuitBuilder = (assetManager: AssetManager, trackId: string) => WorldCircuitRig;

const WORLD_BUILDERS = new Map<string, WorldCircuitBuilder>([
  ['dustline_desert', buildDesertWorld],
  ['apex_alpine', buildAlpineWorld],
  ['neon_metropolis', buildMetropolisWorld],
  ['wildshadow_forest', buildForestWorld],
]);

export function registerWorldBuilder(worldId: string, builder: WorldCircuitBuilder): void {
  WORLD_BUILDERS.set(worldId, builder);
}

export function buildWorldCircuit(assetManager: AssetManager, trackId: string): WorldCircuitRig {
  const blueprint = getCircuitBlueprint(trackId);
  if (blueprint.worldId === 'azure_coast') {
    const azure = buildAzureCoastCircuit(assetManager, trackId);
    return {
      ...azure,
      worldId: 'azure_coast',
      trackId,
      resolveSurfaceAt: () => 'dry_asphalt',
    };
  }
  const builder = WORLD_BUILDERS.get(blueprint.worldId);
  if (builder) {
    return builder(assetManager, trackId);
  }
  const fallback = buildAzureCoastCircuit(assetManager, 'ocean_edge_sprint');
  return {
    ...fallback,
    worldId: 'azure_coast',
    trackId: 'ocean_edge_sprint',
    resolveSurfaceAt: () => 'dry_asphalt',
  };
}
