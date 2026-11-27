"use client";

import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  tabs: TabItem[];
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  orientation?: "horizontal" | "vertical";
  className?: string;
}

export function Tabs({
  tabs,
  value,
  onValueChange,
  label,
  orientation = "horizontal",
  className,
}: TabsProps) {
  const instanceId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeTab = tabs.find((tab) => tab.id === value && !tab.disabled);
  const selectedTab = activeTab ?? tabs.find((tab) => !tab.disabled);
  if (!selectedTab) return null;

  const tabElementId = (index: number) => `${instanceId}-tab-${index}`;
  const panelElementId = (index: number) => `${instanceId}-panel-${index}`;
  const selectedIndex = tabs.findIndex((tab) => tab.id === selectedTab.id);
  const enabledIndexes = tabs.reduce<number[]>((indexes, tab, index) => {
    if (!tab.disabled) indexes.push(index);
    return indexes;
  }, []);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (enabledIndexes.length === 0) return;
    const forwardKey = orientation === "horizontal" ? "ArrowRight" : "ArrowDown";
    const backwardKey = orientation === "horizontal" ? "ArrowLeft" : "ArrowUp";
    const currentPosition = enabledIndexes.indexOf(selectedIndex);
    let nextPosition = currentPosition;
    if (event.key === forwardKey) {
      nextPosition = (currentPosition + 1) % enabledIndexes.length;
    } else if (event.key === backwardKey) {
      nextPosition =
        (currentPosition - 1 + enabledIndexes.length) % enabledIndexes.length;
    } else if (event.key === "Home") nextPosition = 0;
    else if (event.key === "End") nextPosition = enabledIndexes.length - 1;
    else return;

    if (enabledIndexes.length === 0) return;
    event.preventDefault();
    const nextIndex = enabledIndexes[nextPosition];
    onValueChange(tabs[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <div className={cn("min-w-0", className)}>
      <div
        role="tablist"
        aria-label={label}
        aria-orientation={orientation}
        className={cn(
          "flex gap-1 border-b border-surface-border",
          orientation === "vertical" && "flex-col border-b-0 border-l"
        )}
      >
        {tabs.map((tab, index) => {
          const selected = tab.id === selectedTab.id;
          return (
            <button
              key={tab.id}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              id={tabElementId(index)}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelElementId(index)}
              disabled={tab.disabled}
              tabIndex={selected ? 0 : -1}
              onClick={() => onValueChange(tab.id)}
              onKeyDown={handleKeyDown}
              className={cn(
                "min-h-11 rounded-t-control border-b-2 border-transparent px-3 text-sm font-medium text-text-muted",
                "motion-safe:transition-colors hover:bg-surface-hover hover:text-text",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                "disabled:cursor-not-allowed disabled:opacity-50",
                orientation === "vertical" &&
                  "rounded-l-control rounded-tr-none border-b-0 border-l-2",
                selected && "border-brand text-brand-fg"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {tabs.map((tab, index) => (
        <div
          key={tab.id}
          id={panelElementId(index)}
          role="tabpanel"
          aria-labelledby={tabElementId(index)}
          tabIndex={tab.id === selectedTab.id ? 0 : -1}
          hidden={tab.id !== selectedTab.id}
          className="pt-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
}
