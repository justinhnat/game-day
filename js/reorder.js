// Drag the handle (mouse or touch), or focus it and use the arrow keys, to reorder tiles.
export function sortable(root, onSave) {
  const items = () => [...root.querySelectorAll('[data-sort]')];
  const save = () => onSave(items().map((el) => el.dataset.sort));
  const move = (item, target) => {
    const list = items();
    target[list.indexOf(item) < list.indexOf(target) ? 'after' : 'before'](item);
  };

  root.addEventListener('pointerdown', (e) => {
    const grip = e.target.closest('.grip');
    if (!grip || e.button) return;
    e.preventDefault();
    const item = grip.closest('[data-sort]');
    item.classList.add('dragging');
    let last = null; // the tile just swapped with, so it can't flicker back and forth
    const onMove = (ev) => {
      const target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-sort]');
      if (target !== last && target && target !== item && root.contains(target)) move(item, target);
      last = target === item ? null : target;
      if (ev.clientY < 80) scrollBy(0, -12);
      else if (ev.clientY > innerHeight - 110) scrollBy(0, 12);
    };
    const onEnd = () => {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onEnd);
      removeEventListener('pointercancel', onEnd);
      item.classList.remove('dragging');
      save();
    };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onEnd);
    addEventListener('pointercancel', onEnd);
  });

  root.addEventListener('keydown', (e) => {
    const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
    const grip = e.target.closest('.grip');
    if (!step || !grip) return;
    e.preventDefault();
    const item = grip.closest('[data-sort]');
    const list = items();
    const target = list[list.indexOf(item) + step];
    if (!target) return;
    move(item, target);
    grip.focus();
    save();
  });
}
