"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { Modal } from "@/components/Modals";
import { AT_MALL_RADIUS_M, MALL_LOCATION, distanceMetres, formatDistance } from "@/lib/geo";
import { FLOOR_RAIL_ORDER, floorTitle, getDirectory } from "@/lib/mall";
import type { DirectorySpace, FloorId } from "@/types/mall";

/** What the phone's location says about where the visitor is. */
type Fix =
  | { kind: "checking" }
  | { kind: "at-mall" }
  | { kind: "away"; distance: number }
  | { kind: "error"; message: string };

interface Entry {
  space: DirectorySpace;
  floor: FloorId;
}

const allEntries: Entry[] = FLOOR_RAIL_ORDER.flatMap((floor) =>
  getDirectory(floor)
    .filter((space) => !space.comingSoon)
    .map((space) => ({ space, floor })),
);

const MAX_RESULTS = 40;

interface LocateModalProps {
  /** The level the visitor is looking at; its shops are listed first. */
  floor: FloorId;
  /** The visitor picked the shop they're standing beside. */
  onPick: (floor: FloorId, unitId: string) => void;
  onClose: () => void;
}

/**
 * "Where am I?": checks the phone's GPS against the mall's position, then asks which shop the visitor is
 * beside. GPS can say you're at the mall but not which floor or shop, so the shop is the visitor's pick.
 */
export function LocateModal({ floor, onPick, onClose }: LocateModalProps) {
  const [fix, setFix] = useState<Fix>(() =>
    typeof navigator !== "undefined" && "geolocation" in navigator
      ? { kind: "checking" }
      : { kind: "error", message: "This browser can’t share its location." },
  );
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return;
    let cancelled = false;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (cancelled) return;
        const distance = distanceMetres({ lat: position.coords.latitude, lng: position.coords.longitude }, MALL_LOCATION);
        // Give a fuzzy fix the benefit of the doubt: inside the radius once its error circle is counted.
        const atMall = distance - Math.min(position.coords.accuracy, 200) <= AT_MALL_RADIUS_M;
        setFix(atMall ? { kind: "at-mall" } : { kind: "away", distance });
      },
      (error) => {
        if (cancelled) return;
        setFix({
          kind: "error",
          message:
            error.code === error.PERMISSION_DENIED
              ? "Location is blocked for this site, so we can’t check if you’re at the mall."
              : "We couldn’t get a location fix just now.",
        });
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matches = needle
      ? allEntries.filter(({ space }) => `${space.name} ${space.unitNumber} ${space.category}`.toLowerCase().includes(needle))
      : allEntries.filter((entry) => entry.floor === floor);
    return matches.slice(0, MAX_RESULTS);
  }, [query, floor]);

  return (
    <Modal label="Where are you?" className="locate-modal" heading="Where are you?" onClose={onClose}>
      <p className="locate-status" data-kind={fix.kind} role="status">
        <Icon name={fix.kind === "at-mall" ? "pin" : "locate"} size={16} />
        <span>
          {fix.kind === "checking" && "Checking your location…"}
          {fix.kind === "at-mall" && (
            <>
              <strong>You’re at IOI City Mall.</strong> GPS can’t tell which floor or shop you’re beside indoors,
              so pick the shop you’re next to.
            </>
          )}
          {fix.kind === "away" && (
            <>
              You’re about <strong>{formatDistance(fix.distance)}</strong> from IOI City Mall. Pick a shop to start
              exploring from there.
            </>
          )}
          {fix.kind === "error" && <>{fix.message} Pick the shop you’re next to instead.</>}
        </span>
      </p>
      <label className="directory-search locate-search">
        <Icon name="search" size={16} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Shop name or unit, e.g. G-232"
          aria-label="Search for the shop you're next to"
        />
        {query && (
          <button type="button" className="directory-clear" aria-label="Clear search" onClick={() => setQuery("")}>
            <Icon name="close" size={14} />
          </button>
        )}
      </label>
      <p className="locate-hint">{query.trim() ? "Matching shops" : `Shops on ${floorTitle(floor)}`}</p>
      <ul className="locate-results">
        {results.map(({ space, floor: spaceFloor }) => (
          <li key={space.unitId}>
            <button type="button" onClick={() => onPick(spaceFloor, space.unitId)}>
              <span>
                <strong>{space.name}</strong>
                <small>
                  {space.unitNumber} · {floorTitle(spaceFloor)}
                </small>
              </span>
              <Icon name="chevronRight" size={14} />
            </button>
          </li>
        ))}
        {results.length === 0 && <li className="locate-empty">No shops match “{query.trim()}”.</li>}
      </ul>
    </Modal>
  );
}
