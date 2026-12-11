import { findTrackDescriptor, type TrackId } from "../../domain";
import { ALGORITHM_ROADMAP } from "../../tracks/coding-interview";
import { findTrackTopicName, humanizeTopicId } from "../../domain/tracks/trackTopicNames";

/** A learner-facing topic. `description` is present only when it adds to the title. */
export type TrackRoadmapCatalogNode = Readonly<{ description?: string; id: string; title: string }>;

/** Last-resort label for a node without authored metadata. */
export const titleForNode = humanizeTopicId;

export function getTrackRoadmapCatalog(trackId: TrackId): readonly TrackRoadmapCatalogNode[] {
  const descriptor = findTrackDescriptor(trackId);
  if (descriptor?.internalFamily === "coding_interview") {
    return ALGORITHM_ROADMAP.nodes.map((node) => Object.freeze({
      description: node.shortDescription,
      id: node.id,
      title: node.label,
    }));
  }

  const ids = descriptor?.presentation.roadmapNodeIds;
  if (!ids) throw new Error(`Roadmap catalogue unavailable for track ${trackId}.`);
  return ids.map((id) => {
    const name = findTrackTopicName(trackId, id);
    return Object.freeze({ ...(name?.description ? { description: name.description } : {}), id, title: name?.title ?? titleForNode(id) });
  });
}

/** Learner-facing title for any node of a track, including nodes outside the roadmap. */
export function topicTitleForNode(trackId: TrackId, nodeId: string): string {
  return getTrackRoadmapCatalog(trackId).find((node) => node.id === nodeId)?.title
    ?? findTrackTopicName(trackId, nodeId)?.title
    ?? titleForNode(nodeId);
}
