// Arrow keys within a group of buttons that has one tab stop.

export function rove(el, selector, pick) {
  el.addEventListener("keydown", (e) => {
    const items = [...el.querySelectorAll(selector)];
    const at = items.indexOf(e.target);
    if (at < 0) return;
    const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = (to + items.length) % items.length;
    pick(items[next]);
    // Picking may have redrawn the group.
    const again = el.querySelectorAll(selector)[next];
    if (again) again.focus();
  });
}
