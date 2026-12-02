import {officeFetch} from './transport';
/** Provider-scoped dropdowns; stale discovery responses cannot replace a new selection. */
interface ModelOption { id: string; label: string }
interface ModelChoices { provider: string; quick: ModelOption[]; deep: ModelOption[]; warning: string }
interface SavedModels { quick: string; deep: string }

let disposePrevious: (() => void) | undefined;

export function bindModelPickers(root: HTMLElement, defaults: { provider: string; quick_model: string; deep_model: string }): void {
  disposePrevious?.();
  const provider = root.querySelector<HTMLSelectElement>('[name="provider"]')!;
  const quick = root.querySelector<HTMLSelectElement>('[name="quick_model"]')!;
  const deep = root.querySelector<HTMLSelectElement>('[name="deep_model"]')!;
  const status = root.querySelector<HTMLElement>('#model-status')!;
  const retry = root.querySelector<HTMLButtonElement>('#reload-models')!;
  const form = root.closest('form')!;
  const submit = form.querySelector<HTMLButtonElement>('#submit-run')!;
  const saved = new Map<string, SavedModels>([[defaults.provider, { quick: defaults.quick_model, deep: defaults.deep_model }]]);
  let selectedProvider = provider.value;
  let controller: AbortController | undefined;
  let disposed = false;

  const dispose = () => { disposed = true; controller?.abort(); };
  disposePrevious = dispose;
  root.closest('dialog')?.addEventListener('close', dispose, { once: true });

  function fill(select: HTMLSelectElement, choices: ModelOption[], preferred?: string): void {
    select.replaceChildren(...choices.map(choice => new Option(choice.label, choice.id)));
    if (!choices.length) select.add(new Option('Chưa có mô hình', ''));
    if (preferred && choices.some(choice => choice.id === preferred)) select.value = preferred;
    select.disabled = !choices.length;
  }

  async function load(): Promise<void> {
    controller?.abort();
    const request = new AbortController();
    controller = request;
    const requestedProvider = provider.value;
    const preferred = saved.get(requestedProvider);
    submit.disabled = true;
    retry.hidden = true;
    for (const select of [quick, deep]) {
      select.replaceChildren(new Option('Đang tải mô hình…', ''));
      select.disabled = true;
    }
    status.textContent = 'Đang tải danh sách mô hình…';
    try {
      const response = await officeFetch(`/models?provider=${encodeURIComponent(requestedProvider)}`, { signal: request.signal });
      if (!response.ok) throw new Error('Không tải được danh sách mô hình. Hãy thử tải lại.');
      const choices = await response.json() as ModelChoices;
      if (disposed || request.signal.aborted || provider.value !== requestedProvider) return;
      if (choices.provider !== requestedProvider) throw new Error('Danh sách mô hình không khớp nhà cung cấp.');
      fill(quick, choices.quick, preferred?.quick);
      fill(deep, choices.deep, preferred?.deep);
      const missing = !quick.value || !deep.value;
      status.textContent = choices.warning || (missing ? 'Chưa có đủ model cho hai vai trò.' : '');
      retry.hidden = !(missing || choices.warning);
    } catch (error) {
      if (disposed || request.signal.aborted) return;
      // Only offer models returned by the selected provider.
      fill(quick, []);
      fill(deep, []);
      status.textContent = error instanceof Error ? error.message : 'Không tải được danh sách mô hình.';
      retry.hidden = false;
    } finally {
      if (!disposed && !request.signal.aborted) {
        submit.disabled = !quick.value || !deep.value || form.dataset.submitting === 'true';
      }
    }
  }

  const remember = () => {
    if (quick.value && deep.value) saved.set(selectedProvider, { quick: quick.value, deep: deep.value });
  };
  quick.onchange = remember;
  deep.onchange = remember;
  provider.onchange = () => { remember(); selectedProvider = provider.value; void load(); };
  retry.onclick = () => { remember(); void load(); };
  void load();
}
