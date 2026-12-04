export function enhanceGamePicker(select) {
  const label = select.labels[0];
  const picker = document.createElement('div');
  picker.className = 'game-picker';

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.id = select.id + '-picker';
  trigger.className = 'game-picker-trigger';
  trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('aria-expanded', 'false');

  const value = document.createElement('span');
  value.id = select.id + '-value';
  trigger.append(value);
  label.id ||= select.id + '-label';
  label.htmlFor = trigger.id;
  trigger.setAttribute('aria-labelledby', label.id + ' ' + value.id);

  const list = document.createElement('ul');
  list.id = select.id + '-choices';
  list.className = 'game-picker-list';
  list.hidden = true;
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-labelledby', label.id);
  trigger.setAttribute('aria-controls', list.id);

  const options = Array.from(select.options, (option, index) => {
    const item = document.createElement('li');
    item.id = list.id + '-' + index;
    item.setAttribute('role', 'option');
    item.textContent = option.label;
    item.onclick = () => commit(index);
    list.append(item);
    return item;
  });

  select.hidden = true;
  select.after(picker);
  picker.append(trigger, list);

  let active = -1;
  function refresh() {
    value.textContent = select.selectedOptions[0]?.label ?? '';
    for (const [index, item] of options.entries())
      item.setAttribute('aria-selected', String(index === select.selectedIndex));
  }

  function close() {
    list.hidden = true;
    options[active]?.classList.remove('is-active');
    active = -1;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.removeAttribute('aria-activedescendant');
  }

  function show(index = select.selectedIndex) {
    if (!options.length) return;
    options[active]?.classList.remove('is-active');
    active = Math.max(0, Math.min(options.length - 1, index));
    const item = options[active];
    list.hidden = false;
    item.classList.add('is-active');
    trigger.setAttribute('aria-expanded', 'true');
    trigger.setAttribute('aria-activedescendant', item.id);

    const bounds = list.getBoundingClientRect();
    const choice = item.getBoundingClientRect();
    if (choice.top < bounds.top) list.scrollTop += choice.top - bounds.top;
    if (choice.bottom > bounds.bottom) list.scrollTop += choice.bottom - bounds.bottom;
  }

  function commit(index) {
    if (index !== select.selectedIndex) {
      select.selectedIndex = index;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    close();
  }

  trigger.onclick = () => list.hidden ? show() : close();
  trigger.onkeydown = event => {
    const { key } = event;
    const open = !list.hidden;
    if (key === 'Tab') {
      if (open) commit(active);
      return;
    }
    if (key === 'Escape' && !open) return;
    const letter = key.length === 1 && key !== ' ' && !event.altKey && !event.ctrlKey && !event.metaKey;
    if (!letter && !['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' ', 'Escape'].includes(key)) return;
    event.preventDefault();
    event.stopPropagation();
    if (key === 'Escape') close();
    else if (key === 'Enter' || key === ' ') {
      if (open) commit(active);
      else show();
    } else if (key === 'Home') show(0);
    else if (key === 'End') show(options.length - 1);
    else if (key === 'ArrowDown' || key === 'ArrowUp')
      show(open ? active + (key === 'ArrowDown' ? 1 : -1) : select.selectedIndex);
    else {
      const initial = key.toLocaleLowerCase();
      const start = open ? active : select.selectedIndex;
      for (let offset = 1; offset <= options.length; offset++) {
        const index = (start + offset) % options.length;
        if (options[index].textContent.toLocaleLowerCase().startsWith(initial)) {
          show(index);
          break;
        }
      }
    }
  };
  // Keep DOM focus on the combobox while a pointer selects an option.
  list.onmousedown = event => event.preventDefault();
  trigger.onblur = close;
  select.addEventListener('change', refresh);
  refresh();
  function destroy() {
    select.removeEventListener('change', refresh);
    label.htmlFor = select.id;
    select.hidden = false;
    picker.remove();
  }
  return { close, refresh, destroy };
}
