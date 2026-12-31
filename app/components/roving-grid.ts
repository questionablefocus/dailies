import { type KeyboardEvent, useEffect, useRef } from "react";

/** What a game can ask of its grid: to take focus, on the cell that takes Tab focus. */
export interface GridHandle {
  focus(): void;
}

/** A cell's place in a square grid. */
export type GridPosition = readonly [row: number, column: number];

export type Direction = "up" | "down" | "left" | "right";

const DIRECTION_OF_KEY: Readonly<Record<string, Direction>> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

const STEPS: Readonly<Record<Direction, GridPosition>> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};

/** The position one step away in a direction, stopping at the edge of a `size` × `size` grid. */
export function stepFrom([row, column]: GridPosition, direction: Direction, size: number): GridPosition {
  const clamp = (index: number) => Math.min(size - 1, Math.max(0, index));
  const [rows, columns] = STEPS[direction];
  return [clamp(row + rows), clamp(column + columns)];
}

/** What `useRovingGrid` puts on each cell: its place, whether it's the tab stop, and the arrow keys. */
export interface RovingCellProps {
  "data-cell": string;
  tabIndex: number;
  onFocus(): void;
  onKeyDown(event: KeyboardEvent): void;
}

/**
 * A grid of cells that is one tab stop: the selected cell, which the game owns. Arrow keys pressed on a cell select the
 * next one, and focus follows the selection while it is in the grid, so arrows never act (or stop the page scrolling)
 * anywhere else. Spread `cellProps(position)` on each cell and put `container` on the element holding them.
 */
export function useRovingGrid<Container extends HTMLElement>({
  size,
  selected,
  onSelect,
  step = (position, direction) => stepFrom(position, direction, size),
}: {
  size: number;
  selected: GridPosition;
  onSelect: (position: GridPosition) => void;
  /** Where an arrow key goes from a cell: by default the next cell that way, stopping at the edge. */
  step?: (position: GridPosition, direction: Direction) => GridPosition;
}) {
  const container = useRef<Container>(null);
  const [selectedRow, selectedColumn] = selected;
  const focusSelected = () =>
    container.current?.querySelector<HTMLElement>(`[data-cell="${selectedRow},${selectedColumn}"]`)?.focus();

  useEffect(() => {
    if (container.current?.contains(document.activeElement)) {
      container.current.querySelector<HTMLElement>(`[data-cell="${selectedRow},${selectedColumn}"]`)?.focus();
    }
  }, [selectedRow, selectedColumn]);

  function cellProps(position: GridPosition): RovingCellProps {
    return {
      "data-cell": position.join(","),
      tabIndex: position[0] === selectedRow && position[1] === selectedColumn ? 0 : -1,
      onFocus: () => onSelect(position),
      onKeyDown: (event: KeyboardEvent) => {
        const direction = DIRECTION_OF_KEY[event.key];
        if (!direction) return;
        event.preventDefault();
        onSelect(step(position, direction));
      },
    };
  }

  return { container, cellProps, focusSelected };
}
