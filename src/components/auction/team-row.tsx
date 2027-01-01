import { points } from "@/lib/auction/format";
import type { TeamState } from "@/lib/auction/state";

type TeamRowProps = { team: TeamState; maxSquad: number; leading: boolean };

export function TeamRow({ team, maxSquad, leading }: TeamRowProps) {
  const full = team.players_owned >= maxSquad;
  const figures = [
    ["Points left", points(team.budget_left)],
    ["Maximum bid", full ? "Squad full" : points(team.max_bid)],
    ["Squad", `${team.players_owned} of ${maxSquad}`],
  ];

  return (
    <div
      className={`rounded-control border p-3 ${leading ? "border-gold" : "border-border"}`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="min-w-0 wrap-anywhere">{team.name}</h3>
        {leading && <span className="type-label text-gold">Highest bid</span>}
      </div>
      <dl className="mt-1 flex flex-wrap gap-x-6 gap-y-1">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt className="type-label text-text-muted">{label}</dt>
            <dd className={value.endsWith("pts") ? "text-gold" : ""}>{value}</dd>
          </div>
        ))}
      </dl>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center text-violet underline">
          Players<span className="sr-only"> of {team.name}</span>
        </summary>
        <SquadList squad={team.squad} />
      </details>
    </div>
  );
}

export function SquadList({ squad }: { squad: TeamState["squad"] }) {
  if (squad.length === 0)
    return <p className="text-text-muted">No players yet</p>;
  return (
    <ul className="flex flex-col gap-1">
      {squad.map((player) => (
        <li key={player.id} className="flex justify-between gap-4">
          <span className="min-w-0 wrap-anywhere">{player.name}</span>
          <span className="shrink-0 text-gold">{points(player.price)}</span>
        </li>
      ))}
    </ul>
  );
}
