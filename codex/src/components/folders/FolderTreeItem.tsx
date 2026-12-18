import type { CSSProperties, MouseEvent } from "react";
import Icon from "@/components/common/Icon";
import { folderRowId } from "@/lib/folders/folder-row-id";
import type { FolderTreeItemProps } from "@/types/library/folder-tree";

const DISCLOSURE_SELECTOR = "[data-disclosure]";

export default function FolderTreeItem({
  row,
  count,
  active,
  tabbable,
  onSelect,
  onToggle,
  onKeyDown,
}: FolderTreeItemProps) {
  const style: CSSProperties & { "--depth": number } = { "--depth": row.depth };

  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    const onGlyph = event.target instanceof Element && event.target.closest(DISCLOSURE_SELECTOR);
    if (row.hasChildren && onGlyph) {
      onToggle(row.id);
    } else {
      onSelect(row.id);
    }
  };

  return (
    <div
      role="treeitem"
      id={folderRowId(row.id)}
      data-folder-id={row.id}
      className="folder-row"
      aria-level={row.depth + 1}
      aria-setsize={row.setSize}
      aria-posinset={row.posInSet}
      aria-expanded={row.hasChildren ? row.open : undefined}
      aria-selected={active}
      tabIndex={tabbable ? 0 : -1}
      style={style}
      onClick={handleClick}
      onKeyDown={(event) => onKeyDown(event, row)}
    >
      <span className="folder-disclosure" data-disclosure="" aria-hidden="true">
        {row.hasChildren ? (
          <span className="folder-chevron" data-open={row.open}>
            <Icon name="chevron-right" />
          </span>
        ) : null}
      </span>
      <Icon name="folder" />
      <span className="folder-name">{row.name}</span>
      <span className="nav-count">{count}</span>
    </div>
  );
}
