import { LogicalPosition } from "@tauri-apps/api/dpi";
import { Menu } from "@tauri-apps/api/menu";
import type { MenuSpec } from "@/types/shell/menu";

type MenuEntry = NonNullable<NonNullable<Parameters<typeof Menu.new>[0]>["items"]>[number];

// Windows reads "&" as a mnemonic marker; "&&" shows a literal ampersand (folder names).
const label = (text: string) => text.replaceAll("&", "&&");

// Plain option objects, not MenuItem.new(): the menu owns its items, so one resource per popup.
function entry(spec: MenuSpec): MenuEntry {
  switch (spec.kind) {
    case "item":
      return {
        text: label(spec.text),
        enabled: spec.enabled ?? true,
        accelerator: spec.accelerator,
        action: spec.run,
      };
    case "check":
      return { text: label(spec.text), checked: spec.checked, action: spec.run };
    case "submenu":
      return { text: label(spec.text), items: spec.items.map(entry) };
    case "separator":
      return { item: "Separator" };
  }
}

let shown: Menu | null = null;

/** Opens a native menu at (x, y), logical pixels from the window's client area. */
export async function popupMenu(items: MenuSpec[], x: number, y: number): Promise<void> {
  const menu = await Menu.new({ items: items.map(entry) });
  // Dropping a menu drops its item handlers, and a click can arrive after popup() resolves,
  // so the previous menu is closed only when the next one opens.
  const previous = shown;
  shown = menu;
  await previous?.close();
  await menu.popup(new LogicalPosition(x, y));
}
