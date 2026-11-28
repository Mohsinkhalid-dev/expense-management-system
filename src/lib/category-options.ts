import type { CategoryDto } from "@/lib/queries/categories";

export type CategoryOption = { id: string; name: string; group?: string };

/** Flatten a category list into select options; children are grouped under their parent name. */
export function toCategoryOptions(categories: CategoryDto[]): CategoryOption[] {
  const parents = categories.filter((c) => !c.parentId);
  const options: CategoryOption[] = [];
  for (const p of parents) {
    const children = categories.filter((c) => c.parentId === p.id);
    if (children.length === 0) options.push({ id: p.id, name: p.name });
    else children.forEach((c) => options.push({ id: c.id, name: c.name, group: p.name }));
  }
  return options;
}
