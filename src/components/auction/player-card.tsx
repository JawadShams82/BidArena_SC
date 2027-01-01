import { Card } from "@/components/ui/card";
import { points } from "@/lib/auction/format";
import type { Lot } from "@/lib/auction/state";
import { PlayerPhoto } from "./player-photo";

/** The player on offer. The photo is beside the name on a phone, above it elsewhere. */
export function PlayerCard({ player }: { player: Lot["player"] }) {
  return (
    <Card className="relative overflow-hidden">
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-stage-glow"
      />
      <div className="relative flex items-center gap-4 md:flex-col md:text-center">
        <PlayerPhoto
          name={player.name}
          path={player.photo_path}
          className="w-20 md:w-56 xl:w-72"
        />
        <div className="min-w-0">
          <h2 className="type-h1 wrap-anywhere">{player.name}</h2>
          <p className="wrap-anywhere">{player.department}</p>
          <p className="mt-1">
            <span className="type-label text-text-muted">Base price </span>
            <span className="text-gold">{points(player.base_price)}</span>
          </p>
        </div>
      </div>
    </Card>
  );
}
