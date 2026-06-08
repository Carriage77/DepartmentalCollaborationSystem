"use client";

import { Check, ChevronDown, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type MultiSelectOption = {
  label: string;
  value: string;
  helper?: string;
};

export function MultiSelectDropdown({
  emptyText = "未选择",
  options,
  placeholder = "请选择",
  value,
  onChange,
}: {
  emptyText?: string;
  options: MultiSelectOption[];
  placeholder?: string;
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const selectedOptions = useMemo(
    () => options.filter((option) => value.includes(option.value)),
    [options, value],
  );

  function toggle(optionValue: string) {
    if (value.includes(optionValue)) {
      onChange(value.filter((item) => item !== optionValue));
    } else {
      onChange([...value, optionValue]);
    }
  }

  function clear(event?: React.MouseEvent | React.KeyboardEvent) {
    event?.stopPropagation();
    onChange([]);
  }

  return (
    <div className="relative">
      <Button
        aria-expanded={open}
        className="h-auto min-h-9 w-full justify-between px-3 py-2 text-left"
        type="button"
        variant="outline"
        onClick={() => setOpen((current) => !current)}
      >
        <span className="flex min-w-0 flex-1 flex-wrap gap-1">
          {selectedOptions.length === 0 ? (
            <span className="text-muted-foreground">{placeholder}</span>
          ) : (
            selectedOptions.slice(0, 3).map((option) => (
              <Badge key={option.value} tone="blue">{option.label}</Badge>
            ))
          )}
          {selectedOptions.length > 3 ? <Badge tone="neutral">+{selectedOptions.length - 3}</Badge> : null}
        </span>
        <span className="ml-2 flex shrink-0 items-center gap-1">
          {selectedOptions.length > 0 ? (
            <span
              className="grid h-5 w-5 place-items-center rounded hover:bg-muted"
              role="button"
              tabIndex={0}
              title="清空"
              onClick={clear}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") clear(event);
              }}
            >
              <X className="h-3.5 w-3.5" />
            </span>
          ) : null}
          <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition", open && "rotate-180")} />
        </span>
      </Button>

      {open ? (
        <div className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-md border border-border bg-card p-1 shadow-lg">
          {options.length === 0 ? (
            <div className="px-3 py-2 text-sm text-muted-foreground">{emptyText}</div>
          ) : (
            options.map((option) => {
              const checked = value.includes(option.value);
              return (
                <button
                  className={cn(
                    "flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm hover:bg-muted",
                    checked && "bg-secondary",
                  )}
                  key={option.value}
                  type="button"
                  onClick={() => toggle(option.value)}
                >
                  <span className={cn("grid h-4 w-4 place-items-center rounded border border-border", checked && "border-primary bg-primary text-primary-foreground")}>
                    {checked ? <Check className="h-3 w-3" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{option.label}</span>
                    {option.helper ? <span className="block truncate text-xs text-muted-foreground">{option.helper}</span> : null}
                  </span>
                </button>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}
