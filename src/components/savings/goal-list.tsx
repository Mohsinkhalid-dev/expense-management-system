"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PiggyBank, Plus } from "lucide-react";
import { toast } from "sonner";
import { countGoalTransactions, deleteGoal, setGoalStatus } from "@/lib/actions/savings";
import type { ContributionDto, GoalDto } from "@/lib/queries/savings";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { GoalCard, type GoalAction } from "./goal-card";
import { GoalDialog } from "./goal-dialog";
import { ContributionDialog, type ContributionKind } from "./contribution-dialog";
import { ContributionsDialog } from "./contributions-dialog";

type GoalStatus = GoalDto["status"];
type Deleting = { goal: GoalDto; deposits: number };

export function GoalList({
  goals,
  contributionsByGoal,
  today,
  showArchived,
}: {
  goals: GoalDto[];
  contributionsByGoal: Record<string, ContributionDto[]>;
  today: string;
  showArchived: boolean;
}) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<GoalDto | null>(null);
  const [contributing, setContributing] = useState<{ goal: GoalDto; kind: ContributionKind } | null>(null);
  const [history, setHistory] = useState<GoalDto | null>(null);
  const [deleting, setDeleting] = useState<Deleting | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // Dialogs keep showing fresh server data (saved amount, counts) after a refresh.
  const byId = new Map(goals.map((g) => [g.id, g]));
  const live = (g: GoalDto | null | undefined) => (g ? (byId.get(g.id) ?? g) : null);

  async function setStatus(goal: GoalDto, status: GoalStatus, message: string) {
    setBusyId(goal.id);
    const result = await setGoalStatus(goal.id, status);
    setBusyId(null);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(message);
    startTransition(() => router.refresh());
  }

  /** The delete confirm must state real counts (CC6 AC3), so count first, then open it. */
  async function prepareDelete(goal: GoalDto) {
    setBusyId(goal.id);
    const result = await countGoalTransactions(goal.id);
    setBusyId(null);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setDeleting({ goal, deposits: result.data.deposits });
  }

  async function handleDelete() {
    if (!deleting) return;
    const result = await deleteGoal(deleting.goal.id);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Goal deleted");
    startTransition(() => router.refresh());
  }

  function onAction(action: GoalAction, goal: GoalDto) {
    switch (action) {
      case "edit":
        setEditing(goal);
        break;
      case "deposit":
        setContributing({ goal, kind: "deposit" });
        break;
      case "withdraw":
        setContributing({ goal, kind: "withdrawal" });
        break;
      case "history":
        setHistory(goal);
        break;
      case "complete":
        void setStatus(goal, "completed", "Goal marked as completed");
        break;
      case "reactivate":
        void setStatus(goal, "active", "Goal reactivated");
        break;
      case "archive":
        void setStatus(goal, "archived", "Goal archived");
        break;
      case "restore":
        void setStatus(goal, goal.currentAmount >= goal.targetAmount ? "completed" : "active", "Goal restored");
        break;
      case "delete":
        void prepareDelete(goal);
        break;
    }
  }

  const current = goals.filter((g) => g.status !== "archived");
  const archived = goals.filter((g) => g.status === "archived");
  const historyGoal = live(history);
  const newGoalButton = (
    <Button onClick={() => setCreating(true)}>
      <Plus className="size-4" aria-hidden />
      New goal
    </Button>
  );

  return (
    <>
      {goals.length === 0 ? (
        <EmptyState icon={PiggyBank} title="No savings goals" description="Set a target and track deposits toward it." action={newGoalButton} />
      ) : (
        <div className="space-y-6">
          {current.length > 0 ? (
            <GoalGrid goals={current} today={today} busyId={busyId} onAction={onAction} />
          ) : (
            <EmptyState
              icon={PiggyBank}
              title="No active goals"
              description="All your goals are archived. Restore one below or create a new goal."
              action={newGoalButton}
            />
          )}
          {showArchived ? (
            <section aria-labelledby="archived-goals-heading" className="space-y-3">
              <h2 id="archived-goals-heading" className="text-sm font-semibold text-muted-foreground">
                Archived ({archived.length})
              </h2>
              {archived.length > 0 ? (
                <GoalGrid goals={archived} today={today} busyId={busyId} onAction={onAction} />
              ) : (
                <p className="text-sm text-muted-foreground">No archived goals.</p>
              )}
            </section>
          ) : null}
        </div>
      )}

      <GoalDialog open={creating} onOpenChange={setCreating} />
      <GoalDialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)} initial={editing} />
      <ContributionDialog
        open={Boolean(contributing)}
        onOpenChange={(o) => !o && setContributing(null)}
        goal={live(contributing?.goal)}
        initialKind={contributing?.kind ?? "deposit"}
      />
      <ContributionsDialog
        open={Boolean(history)}
        onOpenChange={(o) => !o && setHistory(null)}
        goal={historyGoal}
        rows={history ? (contributionsByGoal[history.id] ?? []) : []}
        onAddMoney={
          historyGoal && historyGoal.status !== "archived"
            ? () => {
                setHistory(null);
                setContributing({ goal: historyGoal, kind: "deposit" });
              }
            : undefined
        }
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting ? `Delete "${deleting.goal.name}"?` : "Delete goal?"}
        description={deleting ? deleteDescription(deleting) : undefined}
        onConfirm={handleDelete}
      />
    </>
  );
}

function GoalGrid({
  goals,
  today,
  busyId,
  onAction,
}: {
  goals: GoalDto[];
  today: string;
  busyId: string | null;
  onAction: (action: GoalAction, goal: GoalDto) => void;
}) {
  return (
    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
      {goals.map((g) => (
        <li key={g.id} className="min-w-0">
          <GoalCard goal={g} today={today} busy={busyId === g.id} onAction={onAction} />
        </li>
      ))}
    </ul>
  );
}

function deleteDescription({ goal, deposits }: Deleting): string {
  const n = goal.contributionsCount;
  if (n === 0) return `${goal.name} will be removed permanently. It has no contributions, so no transactions are affected.`;
  const sentences = [
    `${goal.name} will be removed permanently.`,
    `This also deletes ${n} ${n === 1 ? "contribution" : "contributions"} and ${deposits} expense ${deposits === 1 ? "transaction" : "transactions"} from Expenses.`,
  ];
  if (goal.status !== "archived") sentences.push("Prefer to keep the history? Cancel and choose Archive instead.");
  return sentences.join(" ");
}
