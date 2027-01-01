import { Card } from "@/components/ui/card";
import { points } from "@/lib/auction/format";
import type { Lot } from "@/lib/auction/state";
import { playerDetails } from "@/lib/players/details";
import { PlayerPhoto } from "./player-photo";

type PlayerCardProps = {
  player: Lot["player"];
  /** Keeps the photo small and beside the name on every screen. */
  compact?: boolean;
};

/** The player on offer. The photo is beside the name on a phone, above it elsewhere. */
export function PlayerCard({ player, compact = false }: PlayerCardProps) {
  return (
    <Card className="relative overflow-hidden">
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-stage-glow"
      />
      <div
        className={`relative flex items-center gap-4 ${compact ? "" : "md:flex-col md:text-center"}`}
      >
        <PlayerPhoto
          name={player.name}
          path={player.photo_path}
          className={compact ? "w-20" : "w-20 md:w-56 xl:w-72"}
        />
        <div className="min-w-0">
          <h2
            className={`wrap-anywhere ${player.name.length > 20 ? "max-md:type-h2 md:type-h1" : "type-h1"}`}
          >
            {player.name}
          </h2>
          {/* One line, and a smaller long name, keep the base price in view on a phone. */}
          <p className="wrap-anywhere">
            {[player.department, ...playerDetails(player)].join(" · ")}
          </p>
          <p className="mt-1">
            <span className="type-label text-text-muted">Base price </span>
            <span className="text-gold">{points(player.base_price)}</span>
          </p>
        </div>
      </div>
    </Card>
  );
}
