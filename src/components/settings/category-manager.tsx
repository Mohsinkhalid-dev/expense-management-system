"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createCategory, deleteCategory } from "@/lib/actions/settings";
import type { CategoryTree } from "@/lib/queries/categories";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchableSelect } from "@/components/shared/searchable-select";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { SubmitButton } from "@/components/shared/submit-button";

export function CategoryManager({ tree }: { tree: CategoryTree[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(
    null,
  );
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [parentId, setParentId] = useState<string>("");

  const parents = tree.filter((p) => p.kind === kind);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await createCategory({
        name,
        kind,
        parentId: parentId || null,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Category added");
      setName("");
      setParentId("");
      setOpen(false);
      router.refresh();
    });
  }

  async function remove() {
    if (!deleting) return;
    const result = await deleteCategory(deleting.id);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Category deleted");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="text-base">Categories</CardTitle>
          <CardDescription>
            System categories are fixed; you can add your own sub-categories.
          </CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          <Plus className="size-4" aria-hidden />
          Add
        </Button>
      </CardHeader>
      <CardContent>
        <ul className="md:grid md:grid-cols-2 md:gap-x-8">
          {tree.map((p) => (
            <li key={p.id} className="border-b py-2.5 last:border-b-0">
              <div className="flex items-center gap-2 text-sm font-medium">
                <span
                  className="size-2.5 rounded-sm"
                  style={{ background: p.color ?? "var(--chart-other)" }}
                  aria-hidden
                />
                {p.name}
                <span className="text-xs font-normal text-muted-foreground">
                  {p.kind}
                </span>
              </div>
              {p.children.length ? (
                <ul className="mt-1.5 flex flex-wrap gap-1.5 pl-4">
                  {p.children.map((c) => (
                    <li
                      key={c.id}
                      className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs"
                    >
                      {c.name}
                      {c.isSystem ? (
                        <Lock
                          className="size-3 text-muted-foreground"
                          aria-label="System category"
                        />
                      ) : (
                        <button
                          type="button"
                          className="rounded-full p-0.5 text-muted-foreground hover:text-destructive"
                          aria-label={`Delete ${c.name}`}
                          onClick={() =>
                            setDeleting({ id: c.id, name: c.name })
                          }
                        >
                          <Trash2 className="size-3" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      </CardContent>

      <ResponsiveDialog
        open={open}
        onOpenChange={setOpen}
        title="Add category"
        description="Custom categories appear in the add-expense and add-income forms."
        footer={
          <div className="flex w-full gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="flex-1 sm:flex-none"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <SubmitButton
              form="category-form"
              pending={pending}
              className="flex-1 sm:flex-none"
            >
              Add
            </SubmitButton>
          </div>
        }
      >
        <form id="category-form" onSubmit={submit} className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="category-name">Name</Label>
            <Input
              id="category-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              required
              autoFocus
            />
          </div>
          <div className="grid gap-2">
            <Label>Type</Label>
            <SearchableSelect
              value={kind}
              onValueChange={(v) => {
                setKind(v as "expense" | "income");
                setParentId("");
              }}
              searchable={false}
              aria-label="Kind"
              options={[
                { value: "expense", label: "Expense" },
                { value: "income", label: "Income" },
              ]}
            />
          </div>
          <div className="grid gap-2">
            <Label>Parent (optional)</Label>
            <SearchableSelect
              value={parentId || "__none"}
              onValueChange={(v) => setParentId(v === "__none" ? "" : v)}
              placeholder="No parent"
              searchPlaceholder="Search categories…"
              aria-label="Parent category"
              options={[
                { value: "__none", label: "No parent (top level)" },
                ...parents.map((p) => ({ value: p.id, label: p.name })),
              ]}
            />
          </div>
        </form>
      </ResponsiveDialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete "${deleting?.name}"?`}
        description="Only possible when no entries use this category."
        onConfirm={remove}
      />
    </Card>
  );
}
