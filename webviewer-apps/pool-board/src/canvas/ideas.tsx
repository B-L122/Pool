import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface Idea {
  readonly title: string;
  readonly description: string;
  /** What "Copy prompt" puts on the clipboard, for the user to paste into their agent. */
  readonly prompt: string;
  readonly preview: ReactNode;
}

const Line = ({
  accent,
  className,
}: {
  accent?: boolean;
  className?: string;
}) => (
  <div
    className={cn(
      "h-1 rounded-full",
      accent ? "bg-primary" : "bg-muted-foreground/25",
      className
    )}
  />
);

const dashboardBars = [35, 50, 40, 65, 55, 90, 60] as const;

const DashboardPreview = () => (
  <div className="flex h-full flex-col gap-2">
    <div className="grid grid-cols-3 gap-2">
      {[0, 1, 2].map((tile) => (
        <div
          className="bg-card flex h-5 items-center rounded-md px-2"
          key={tile}
        >
          <Line
            accent={tile === 0}
            className={tile === 0 ? "w-3/5" : "w-2/5"}
          />
        </div>
      ))}
    </div>
    <div className="bg-card flex flex-1 items-end gap-1.5 rounded-md px-2 pt-2">
      {dashboardBars.map((height, index) => (
        <div
          className={cn(
            "flex-1 rounded-t-sm",
            index === 5 ? "bg-primary" : "bg-muted-foreground/15"
          )}
          key={height}
          style={{ height: `${height}%` }}
        />
      ))}
    </div>
  </div>
);

const KanbanPreview = () => (
  <div className="grid h-full grid-cols-3 gap-2">
    {[2, 3, 1].map((cards, column) => (
      <div
        className="bg-card flex flex-col gap-1.5 rounded-md p-1.5"
        key={column}
      >
        {Array.from({ length: cards }, (_, card) => (
          <div
            className={cn(
              "h-4 rounded-sm",
              column === 1 && card === 0
                ? "bg-primary scale-105 -rotate-3 shadow-md"
                : "bg-muted"
            )}
            key={card}
          />
        ))}
      </div>
    ))}
  </div>
);

// Which of the 28 cells carry an event, and whether it is the highlighted one.
const calendarEvents = new Map<number, boolean>([
  [2, false],
  [5, false],
  [9, true],
  [12, false],
  [16, false],
  [19, true],
  [24, false],
  [26, false],
]);

const CalendarPreview = () => (
  <div className="grid h-full grid-cols-7 grid-rows-4 gap-1">
    {Array.from({ length: 28 }, (_, cell) => (
      <div
        className="bg-card flex items-center justify-center rounded-sm px-1"
        key={cell}
      >
        {calendarEvents.has(cell) && (
          <Line accent={calendarEvents.get(cell)} className="w-full" />
        )}
      </div>
    ))}
  </div>
);

const TablePreview = () => (
  <div className="flex h-full flex-col gap-1">
    <div className="bg-card flex h-4 items-center gap-2 rounded-sm px-2">
      <Line className="bg-muted-foreground/40 w-1/5" />
      <Line className="bg-muted-foreground/40 w-1/4" />
      <Line className="bg-muted-foreground/40 w-1/6" />
    </div>
    {[0, 1, 2, 3].map((row) => (
      <div
        className="bg-card flex flex-1 items-center gap-2 rounded-sm px-2"
        key={row}
      >
        <Line accent={row === 1} className="w-1/5" />
        <Line className="w-1/4" />
        <Line className="w-1/6" />
      </div>
    ))}
  </div>
);

const FormPreview = () => (
  <div className="bg-card flex h-full flex-col justify-between rounded-md p-2.5">
    {[0, 1].map((field) => (
      <div className="flex flex-col gap-1" key={field}>
        <Line className="w-1/4" />
        <div className="border-border bg-muted/50 h-4 rounded-sm border" />
      </div>
    ))}
    <div className="bg-primary h-4 w-14 self-end rounded-sm" />
  </div>
);

// Each bar's offset and width, as a share of the timeline.
const timelineBars = [
  { start: 0, width: 40 },
  { start: 25, width: 45 },
  { start: 50, width: 35 },
  { start: 15, width: 30 },
] as const;

const TimelinePreview = () => (
  <div className="bg-card flex h-full flex-col justify-between rounded-md p-2.5">
    {timelineBars.map((bar, index) => (
      <div className="h-3" key={bar.start}>
        <div
          className={cn(
            "h-full rounded-full",
            index === 1 ? "bg-primary" : "bg-muted-foreground/15"
          )}
          style={{ marginLeft: `${bar.start}%`, width: `${bar.width}%` }}
        />
      </div>
    ))}
  </div>
);

export const ideas: readonly Idea[] = [
  {
    description: "Key numbers and charts at a glance.",
    preview: <DashboardPreview />,
    prompt:
      "Replace the canvas page of this web viewer app with a dashboard for my FileMaker file. Look at my tables and layouts first, suggest the key numbers and charts worth showing, and build it once I agree. Look for shadcn/ui components before building your own, such as the shadcn chart and card.",
    title: "Dashboard",
  },
  {
    description: "Drag records between stages to update them.",
    preview: <KanbanPreview />,
    prompt:
      "Replace the canvas page of this web viewer app with a kanban board for my FileMaker file. Find a table with a status or stage field, show its records as cards in one column per stage, and save the change when I drag a card to another column. Look for shadcn/ui components before building your own, such as the shadcn card and badge, and use a drag-and-drop library like dnd-kit rather than writing drag handling from scratch.",
    title: "Kanban board",
  },
  {
    description: "See records by day, week or month.",
    preview: <CalendarPreview />,
    prompt:
      "Replace the canvas page of this web viewer app with a calendar for my FileMaker file. Find a table with date fields, show its records by day, week or month, and let me open a record from the calendar. Look for shadcn/ui components before building your own, such as the shadcn calendar, popover and tabs.",
    title: "Calendar",
  },
  {
    description: "Search, sort and edit records in place.",
    preview: <TablePreview />,
    prompt:
      "Replace the canvas page of this web viewer app with a searchable table for my FileMaker file. Ask me which table to show, then let me search, sort and edit its records in place. Look for shadcn/ui components before building your own, such as the shadcn data table, input and dropdown menu, and build the table with TanStack Table rather than from scratch.",
    title: "Searchable table",
  },
  {
    description: "Add records through a guided form that checks each field.",
    preview: <FormPreview />,
    prompt:
      "Replace the canvas page of this web viewer app with a form for adding records to my FileMaker file. Ask me which table it is for, check each field as I fill it in, and show me the new record once it is saved. Look for shadcn/ui components before building your own, such as the shadcn form, input, select and date picker, and validate the fields with zod.",
    title: "Entry form",
  },
  {
    description: "Lay out projects and tasks across the weeks ahead.",
    preview: <TimelinePreview />,
    prompt:
      "Replace the canvas page of this web viewer app with a timeline for my FileMaker file. Find a table with start and end dates, draw each record as a bar across the weeks, and let me open a record from its bar. Look for shadcn/ui components before building your own, such as the shadcn card, tooltip and scroll area.",
    title: "Timeline",
  },
];
