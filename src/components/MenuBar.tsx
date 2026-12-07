import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';

export interface MenuEntry {
  type?: 'item' | 'divider' | 'label';
  label?: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  children?: MenuEntry[];
}

export interface TopMenuGroup {
  id: string;
  label: string;
  items: MenuEntry[];
}

interface MenuBarProps {
  menus: TopMenuGroup[];
}

export const MenuBar: React.FC<MenuBarProps> = ({ menus }) => {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [openSubIndex, setOpenSubIndex] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
        setOpenSubIndex(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuId(null);
        setOpenSubIndex(null);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const activeMenu = menus.find((m) => m.id === openMenuId);

  return (
    <div ref={containerRef} className="relative flex items-center bg-zinc-100 dark:bg-zinc-900 border-b border-zinc-300 dark:border-zinc-800 px-1.5 h-9 select-none">
      <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
        {menus.map((menu) => {
          const isOpen = openMenuId === menu.id;
          return (
            <button
              key={menu.id}
              type="button"
              onClick={() => {
                setOpenMenuId(isOpen ? null : menu.id);
                setOpenSubIndex(null);
              }}
              onMouseEnter={() => {
                if (openMenuId && openMenuId !== menu.id) {
                  setOpenMenuId(menu.id);
                  setOpenSubIndex(null);
                }
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                isOpen
                  ? 'bg-emerald-600 text-white'
                  : 'text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-800'
              }`}
            >
              {menu.label}
            </button>
          );
        })}
      </div>

      {activeMenu && (
        <div
          className="fixed sm:absolute left-2 sm:left-1 top-10 sm:top-9 z-50 w-72 max-w-[calc(100vw-16px)] max-h-[75vh] overflow-y-auto rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-2xl py-1 text-xs text-zinc-800 dark:text-zinc-100"
        >
          {activeMenu.items.map((item, idx) => {
            if (item.type === 'divider') {
              return <div key={`div-${idx}`} className="my-1 border-t border-zinc-200 dark:border-zinc-800" />;
            }
            if (item.type === 'label') {
              return (
                <div key={`lbl-${idx}`} className="px-3 py-1 text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                  {item.label}
                </div>
              );
            }
            const hasChildren = Boolean(item.children && item.children.length > 0);
            const subOpen = openSubIndex === idx;

            return (
              <div key={`${item.label}-${idx}`} className="relative">
                <button
                  type="button"
                  disabled={item.disabled}
                  onClick={() => {
                    if (hasChildren) {
                      setOpenSubIndex(subOpen ? null : idx);
                      return;
                    }
                    item.onClick?.();
                    setOpenMenuId(null);
                    setOpenSubIndex(null);
                  }}
                  className="w-full flex items-center justify-between px-3 py-1.5 text-left hover:bg-emerald-600 hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  <span className="flex items-center gap-2 truncate">
                    <span className="w-3.5 text-center font-bold">{item.checked ? '✓' : ''}</span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0 ml-3">
                    {item.shortcut && <span className="text-[10px] opacity-65 font-mono">{item.shortcut}</span>}
                    {hasChildren && <ChevronRight className="w-3.5 h-3.5 opacity-70" />}
                  </span>
                </button>

                {hasChildren && subOpen && (
                  <div className="bg-zinc-50 dark:bg-zinc-950 border-y border-zinc-200 dark:border-zinc-800 pl-4 py-0.5">
                    {item.children!.map((sub, sIdx) =>
                      sub.type === 'divider' ? (
                        <div key={`subdiv-${sIdx}`} className="my-1 border-t border-zinc-200 dark:border-zinc-800" />
                      ) : (
                        <button
                          key={`${sub.label}-${sIdx}`}
                          type="button"
                          disabled={sub.disabled}
                          onClick={() => {
                            sub.onClick?.();
                            setOpenMenuId(null);
                            setOpenSubIndex(null);
                          }}
                          className="w-full flex items-center justify-between px-3 py-1.5 text-left hover:bg-emerald-600 hover:text-white disabled:opacity-40"
                        >
                          <span className="flex items-center gap-2 truncate">
                            <span className="w-3 text-center font-bold">{sub.checked ? '✓' : ''}</span>
                            <span className="truncate">{sub.label}</span>
                          </span>
                          {sub.shortcut && <span className="text-[10px] opacity-65 font-mono ml-2">{sub.shortcut}</span>}
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
