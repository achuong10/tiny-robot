import { gateOpen } from "../domain/world.ts";
import type { World } from "../domain/world.ts";

// Complete public rules remain available even when optional strategy clues
// have faded away. This describes physics, never a puzzle's move sequence.
export function equipmentRules(w: World): readonly string[] {
  return [
    ...(w.docks.some(d => d.accepts) ? ["Socket letters show which cubes may be placed there. A wrong cube already parked there can be picked up."] : []),
    ...(w.gates?.some(g => g.requires) ? ["An & gate needs cubes on every linked plate at the same time."] : []),
    ...(w.gates?.some(g => g.latch) ? ["An L gate remembers activation until Reset, even after its plates are emptied."] : []),
    ...(w.docks.some(d => d.transferTo) ? ["Place on a T sender to transfer the cube to its receiver; the robot stays beside the sender. Both ends must be empty and accept the cube. Arrival can activate the receiver's plate or charger. Retrieve the cube from its receiver."] : []),
    ...(w.lanes?.length ? ["Enter an arrow tile only in the arrow's direction; leave in any direction. These are physical barriers to wrong-way entry, separate from painted avoidance zones."] : []),
    ...(w.docks.some(d => d.charge) ? ["A charger refills only when a cube is placed on it. Placement still needs one energy. Each charge is consumed once; a spent station remains an ordinary dock."] : []),
    ...(w.cubes.some(c => c.moveCost) ? ["Carrying a 2E cube costs two energy per step. Empty-handed movement, pickup and placement cost one."] : []),
  ];
}

// Player/accessibility presentation only. Never used to construct model input.
export function equipmentNotes(w: World): readonly string[] {
  return [
    ...(w.gates ?? []).map(g => `${g.label}: ${gateOpen(w, g) ? "open" : "closed"}${g.latched ? ", latched" : ""}. ${[g.plateId, ...(g.requires ?? [])].map(id => w.docks.find(d => d.id === id)?.label ?? id).join(" AND ")}${g.latch ? " activate its permanent memory." : " must stay occupied."}`),
    ...w.docks.flatMap(d => d.charge ? [`${d.label}: charger, +${d.charge.amount} energy on placement; ${d.charge.uses} ${d.charge.uses === 1 ? "charge" : "charges"} left.`] : []),
    ...w.docks.flatMap(d => d.accepts ? [`${d.label}: accepts ${d.accepts.map(id => id.slice(5).toUpperCase()).join(" or ")} only.`] : []),
    ...w.docks.flatMap(d => d.transferTo ? [`${d.label}: transfer sender to ${w.docks.find(to => to.id === d.transferTo)?.label ?? d.transferTo}; receiver must be empty.`] : []),
    ...(w.lanes ?? []).map(l => `Arrow at (${l.cell.x}, ${l.cell.y}): enter moving ${l.direction} only.`),
    ...w.cubes.flatMap(c => c.moveCost ? [`${c.label}: heavy, ${c.moveCost} energy per step while carried.`] : []),
  ];
}
