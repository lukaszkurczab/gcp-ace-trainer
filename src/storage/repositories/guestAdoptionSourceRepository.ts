import type { GuestMergeSnapshotRequestDto } from "../../infrastructure/clients/PatternlyApiClientAdapter";
import { STORAGE_KEYS } from "../keys";
import { readCanonicalJson, removeCanonicalValue, writeCanonicalJson } from "./canonicalRecordCodec";

/**
 * Guest data waiting for adoption, kept in the target account profile because
 * the guest profile is not active there. `resolved` means the choice is
 * committed and only the guest profile still has to be retired.
 */
export type GuestAdoptionSource = Readonly<{
  guestProfileId: string;
  snapshot: GuestMergeSnapshotRequestDto;
  phase: "pending" | "resolved";
}>;

function isGuestAdoptionSource(value: unknown): value is GuestAdoptionSource {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const { guestProfileId, snapshot, phase } = value as Partial<GuestAdoptionSource>;
  return typeof guestProfileId === "string" && guestProfileId.length > 0
    && (phase === "pending" || phase === "resolved")
    && typeof snapshot === "object" && snapshot !== null && typeof snapshot.guestUserId === "string" && Array.isArray(snapshot.records);
}

export function readGuestAdoptionSource(): GuestAdoptionSource | null {
  return readCanonicalJson(STORAGE_KEYS.GUEST_ADOPTION_SOURCE, isGuestAdoptionSource);
}

export function saveGuestAdoptionSource(source: GuestAdoptionSource): void {
  writeCanonicalJson(STORAGE_KEYS.GUEST_ADOPTION_SOURCE, source);
}

export function clearGuestAdoptionSource(): void {
  removeCanonicalValue(STORAGE_KEYS.GUEST_ADOPTION_SOURCE);
}
