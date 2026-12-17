import { WorldDefinition, WorldId } from '../core/types';
import { WORLD_CATALOG, getWorldById } from './worldCatalog';

export class TrackManager {
  private activeWorldId: WorldId = 'azure_coast';
  private activeTrackId = 'ocean_edge_sprint';

  getAllWorlds(): WorldDefinition[] {
    return WORLD_CATALOG;
  }

  getActiveWorld(): WorldDefinition {
    return getWorldById(this.activeWorldId);
  }

  getActiveTrackId(): string {
    return this.activeTrackId;
  }

  selectWorld(worldId: WorldId): WorldDefinition {
    this.activeWorldId = worldId;
    const world = getWorldById(worldId);
    this.activeTrackId = world.tracks[0]?.id ?? 'ocean_edge_sprint';
    return world;
  }

  selectTrack(trackId: string): void {
    this.activeTrackId = trackId;
  }
}
