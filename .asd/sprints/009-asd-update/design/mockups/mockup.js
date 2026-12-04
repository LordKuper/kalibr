document.addEventListener('click', async (event) => {
  const trigger = event.target.closest('[data-open], [data-close], [data-copy], [data-switch]');
  if (!trigger) return;
  if (trigger.dataset.open) {
    trigger.closest('dialog')?.close();
    document.getElementById(trigger.dataset.open)?.showModal();
  }
  if (trigger.hasAttribute('data-close')) trigger.closest('dialog')?.close();
  if (trigger.dataset.switch) {
    event.preventDefault();
    for (const id of ['sign-in', 'recovery']) document.getElementById(id).hidden = id !== trigger.dataset.switch;
  }
  if (trigger.dataset.copy) {
    const input = document.getElementById(trigger.dataset.copy);
    input.select();
    const status = trigger.closest('dialog')?.querySelector('[data-status]') ?? document.querySelector('[data-copy-status]');
    try { await navigator.clipboard.writeText(input.value); status.textContent = 'Ссылка скопирована'; }
    catch { status.textContent = 'Ссылка выделена. Скопируйте её вручную.'; }
  }
});
