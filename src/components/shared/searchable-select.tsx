"use client";

import * as React from "react";
import { Check, ChevronDownIcon, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type SearchableOption = {
  value: string;
  /** Plain text: shown in the trigger and used for filtering. */
  label: string;
  /** Optional heading the option is listed under. */
  group?: string;
  /** Optional leading element (e.g. a bank logo). */
  icon?: React.ReactNode;
  /** Extra text that should match the search without being displayed. */
  keywords?: string;
};

type Props = Omit<React.ComponentProps<"button">, "value" | "onChange"> & {
  value: string | undefined;
  onValueChange: (value: string) => void;
  options: SearchableOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  /** Hide the search box for very short lists. */
  searchable?: boolean;
};

function matches(option: SearchableOption, query: string) {
  if (!query) return true;
  const q = query.toLowerCase();
  return `${option.label} ${option.group ?? ""} ${option.keywords ?? ""}`.toLowerCase().includes(q);
}

/**
 * A select with a search box. Looks like the shadcn SelectTrigger (same data-slot, so the global
 * touch-target and focus rules apply) and works inside <FormControl> — the aria/id props it
 * injects land on the trigger button.
 */
export function SearchableSelect({
  value,
  onValueChange,
  options,
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  emptyText = "No match",
  searchable = true,
  className,
  disabled,
  ...triggerProps
}: Props) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const listRef = React.useRef<HTMLDivElement>(null);
  const listId = React.useId();

  const selected = options.find((o) => o.value === value);
  const visible = React.useMemo(() => options.filter((o) => matches(o, query)), [options, query]);

  // Group while preserving the incoming order; ungrouped options keep their own position.
  const sections = React.useMemo(() => {
    const out: { group: string | undefined; items: SearchableOption[] }[] = [];
    for (const o of visible) {
      const last = out[out.length - 1];
      if (last && last.group === o.group) last.items.push(o);
      else out.push({ group: o.group, items: [o] });
    }
    return out;
  }, [visible]);

  function openChange(next: boolean) {
    setOpen(next);
    if (next) {
      setQuery("");
      setActive(Math.max(0, visible.findIndex((o) => o.value === value)));
    }
  }

  function choose(option: SearchableOption) {
    onValueChange(option.value);
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(visible.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const option = visible[active];
      if (option) choose(option);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  React.useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  let index = -1;

  return (
    <Popover open={open} onOpenChange={openChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          data-slot="select-trigger"
          data-placeholder={selected ? undefined : ""}
          disabled={disabled}
          className={cn(
            // min-w-0: as a grid/flex item the trigger's automatic minimum is its min-content
            // width, so a long label (e.g. "11 · November") pushes it out of its column instead
            // of letting the label truncate.
            "flex h-8 w-full min-w-0 items-center justify-between gap-1.5 rounded-lg border border-input bg-transparent py-2 pr-2 pl-2.5 text-sm whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive data-placeholder:text-muted-foreground dark:bg-input/30 dark:hover:bg-input/50 dark:aria-invalid:border-destructive/50",
            className,
          )}
          {...triggerProps}
        >
          <span className="flex min-w-0 flex-1 items-center gap-1.5 truncate text-left">
            {selected?.icon}
            <span className="truncate">{selected ? selected.label : placeholder}</span>
          </span>
          <ChevronDownIcon className="size-4 shrink-0 opacity-50" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-48 gap-0 p-0"
        onOpenAutoFocus={(e) => {
          if (!searchable) return;
          e.preventDefault();
          (e.currentTarget as HTMLElement).querySelector<HTMLInputElement>("input")?.focus();
        }}
      >
        {searchable ? (
          <div className="flex items-center gap-2 border-b px-2.5">
            <Search className="size-4 shrink-0 opacity-50" aria-hidden />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              aria-controls={listId}
              className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
        ) : null}
        <div ref={listRef} id={listId} role="listbox" tabIndex={-1} onKeyDown={onKeyDown} className="max-h-64 overflow-y-auto p-1">
          {visible.length === 0 ? (
            <p className="px-2 py-4 text-center text-sm text-muted-foreground">{emptyText}</p>
          ) : (
            sections.map((section, s) => (
              <div key={`${section.group ?? "_"}-${s}`} role={section.group ? "group" : undefined}>
                {section.group ? (
                  <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">{section.group}</div>
                ) : null}
                {section.items.map((option) => {
                  index += 1;
                  const i = index;
                  const isSelected = option.value === value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      data-index={i}
                      data-active={i === active ? "" : undefined}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => choose(option)}
                      className="flex min-h-9 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none data-active:bg-accent data-active:text-accent-foreground"
                    >
                      {option.icon}
                      <span className="min-w-0 flex-1 truncate">{option.label}</span>
                      {isSelected ? <Check className="size-4 shrink-0" aria-hidden /> : null}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
