import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormField, SelectField } from "@/components/ui/form-field";
import { StatusPill } from "@/components/ui/status-pill";
import { DialogDemo } from "./dialog-demo";

export const metadata: Metadata = { title: "Design check | BidArena_SC" };

const colours = [
  ["bg", "bg-bg"],
  ["surface", "bg-surface"],
  ["surface-raised", "bg-surface-raised"],
  ["border", "bg-border"],
  ["border-control", "bg-border-control"],
  ["text", "bg-text"],
  ["text-muted", "bg-text-muted"],
  ["violet", "bg-violet"],
  ["gold", "bg-gold"],
  ["green", "bg-green"],
  ["danger", "bg-danger"],
  ["accent-gradient", "bg-accent-gradient"],
  ["stage-glow", "bg-stage-glow"],
];

/** Shows every base component for review. Not available on the live site. */
export default function DesignPage() {
  if (process.env.VERCEL_ENV === "production") notFound();

  return (
    <main className="mx-auto flex max-w-300 flex-col gap-6 p-4 md:p-6">
      <h1 className="type-h1">Design check</h1>
      <Link href="/design/live-room" className="self-start text-violet underline">
        Live room in every state
      </Link>
      <Link
        href="/design/manager-room"
        className="self-start text-violet underline"
      >
        Manager screen in every state
      </Link>
      <Link
        href="/design/control-room"
        className="self-start text-violet underline"
      >
        Admin control screen in every state
      </Link>

      <Card title="Buttons">
        <div className="flex flex-wrap items-start gap-4">
          <Button variant="primary" size="large">
            Main action
          </Button>
          <Button variant="primary" size="large" pending>
            Main action
          </Button>
          <Button
            variant="primary"
            size="large"
            disabledReason="The auction is paused"
          >
            Main action
          </Button>
          <Button>Quiet</Button>
          <Button pending>Quiet</Button>
          <Button disabledReason="Choose a player first">Quiet</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="danger" pending>
            Danger
          </Button>
        </div>
      </Card>

      <Card title="Form fields">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Team name" placeholder="Example Tigers" />
          <FormField
            label="Budget"
            inputMode="numeric"
            defaultValue="10000"
            help="Virtual points for each team"
          />
          <FormField
            label="Lowest base price"
            inputMode="numeric"
            defaultValue="-5"
            help="A whole number"
            error="Enter a number above 0"
          />
          <FormField
            label="Sport"
            defaultValue="Cricket"
            disabledReason="Cannot change after the auction starts"
          />
          <SelectField label="Sport" defaultValue="football">
            <option value="football">Football</option>
            <option value="cricket">Cricket</option>
          </SelectField>
        </div>
      </Card>

      <Card title="Status pills">
        <div className="flex flex-wrap gap-3">
          <StatusPill status="draft" />
          <StatusPill status="live" />
          <StatusPill status="paused" />
          <StatusPill status="ended" />
          <StatusPill status="reconnecting" />
        </div>
      </Card>

      <Card title="Dialog">
        <DialogDemo />
      </Card>

      <Card title="Text">
        <p className="type-display text-gold">1,600 pts</p>
        <p className="type-h1">Player name</p>
        <p className="type-h2">Panel title</p>
        <p>Body text and table rows</p>
        <p className="type-label text-text-muted">Label text</p>
      </Card>

      <Card title="Colours">
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {colours.map(([name, look]) => (
            <li key={name} className="type-label">
              <span
                className={`block h-12 rounded-control border border-border-control ${look}`}
              />
              {name}
            </li>
          ))}
        </ul>
      </Card>
    </main>
  );
}
