import type { Bootstrap, RunRequest } from './types';
import { $, esc } from './utils';
import { assetPicker, bindAssetPicker, officeSymbol } from './asset-picker';
import { icon } from './icons';
import { bindModelPickers } from './model-picker';

export function openRunDialog(
  bootstrap: Bootstrap | undefined,
  showToast: (msg: string) => void,
  ticker?: string
): void {
  if (!bootstrap) {
    showToast('Đang tải cấu hình máy chủ.');
    return;
  }
  const defaults = bootstrap.defaults;
  const demo = bootstrap.mode === 'demo';
  const analystChoices = [
    ['market', 'Giá & kỹ thuật'],
    ['social', 'Tâm lý thị trường'],
    ['news', 'Tin tức'],
    ['fundamentals', 'Cơ bản']
  ];

  $('#run-dialog .eyebrow').textContent = demo ? 'DEMO' : 'PHIÊN NGHIÊN CỨU';
  $('#run-dialog .dialog-description').textContent = demo
    ? 'Phiên chạy ngoại tuyến theo kịch bản có sẵn. Báo cáo mẫu bằng tiếng Anh.'
    : '';
  $('#run-dialog .dialog-description').hidden = !demo;
  $('#run-fields').innerHTML = modelFields(bootstrap) + `
    <div class="form-grid">
      <div class="office-asset-field"><label for="run-asset">Tài sản</label>${assetPicker('run-asset', ticker || defaults.ticker)}</div>
      <label>Ngày phân tích
        <input type="date" name="date" value="${esc(defaults.date)}" max="${esc(defaults.date)}" required>
      </label>
    </div>
    <fieldset>
      <legend>Nhóm phân tích</legend>
      <div class="analyst-choices">
        ${analystChoices
          .map(
            ([id, label]) => `
          <label class="check-choice">
            <input type="checkbox" name="analysts" value="${id}" ${defaults.analysts.includes(id) ? 'checked' : ''}>
            <span>${label}</span>
          </label>`
          )
          .join('')}
      </div>
    </fieldset>` + runSettings(bootstrap);

  const assetInput = $<HTMLInputElement>('#run-asset');
  assetInput.required = true;
  bindAssetPicker(assetInput);
  $('#form-error').hidden = true;
  const submit = $<HTMLButtonElement>('#submit-run');
  submit.innerHTML = `${icon('play')}${demo ? 'Bắt đầu minh họa' : 'Bắt đầu phân tích'}`;
  submit.disabled = !demo;
  const dialog = $<HTMLDialogElement>('#run-dialog');
  dialog.showModal();
  dialog.scrollTop = 0;
  if (!demo) bindModelPickers($('#run-fields'), defaults);
}

function modelFields(bootstrap: Bootstrap): string {
  if (bootstrap.mode === 'demo') return '';
  const {defaults} = bootstrap;
  const providers = [...new Set([...bootstrap.providers, defaults.provider])];
  const options = providers.map(id => {
    const name = bootstrap.provider_labels?.[id] || id;
    const unavailable = bootstrap.provider_configured?.[id] === false;
    return `<option value="${esc(id)}" ${id === defaults.provider ? 'selected' : ''}>${esc(name)}${unavailable ? ' · Chưa cấu hình' : ''}</option>`;
  });
  return `<fieldset class="run-models">
    <legend>Model cho phiên mới</legend>
    <div class="form-grid">
      <label class="full-width">Nhà cung cấp
        <select name="provider">${options.join('')}</select>
      </label>
      <label>Mô hình nhanh
        <select id="run-quick-model" name="quick_model" required aria-describedby="model-status" disabled><option value="">Đang tải mô hình…</option></select>
      </label>
      <label>Mô hình suy luận
        <select id="run-deep-model" name="deep_model" required aria-describedby="model-status" disabled><option value="">Đang tải mô hình…</option></select>
      </label>
      <div class="full-width model-status-row"><p id="model-status" role="status" aria-live="polite"></p><button id="reload-models" type="button" hidden>Tải lại</button></div>
    </div>
  </fieldset>`;
}

function runSettings(bootstrap: Bootstrap): string {
  const { defaults } = bootstrap;
  if (bootstrap.mode === 'demo') {
    // The scripted worker shares the live request schema but uses no model.
    return `
      <input type="hidden" name="provider" value="${esc(defaults.provider)}">
      <input type="hidden" name="quick_model" value="demo-scripted">
      <input type="hidden" name="deep_model" value="demo-scripted">
      <input type="hidden" name="depth" value="1">
      <input type="hidden" name="language" value="English">`;
  }
  return `
    <div class="form-grid">
      <label>Độ sâu tranh luận
        <select name="depth">
          ${[1, 2, 3, 4, 5]
            .map(
              depth => `
            <option value="${depth}" ${depth === defaults.depth ? 'selected' : ''}>${depth} vòng</option>`
            )
            .join('')}
        </select>
      </label>
      <label>Ngôn ngữ báo cáo
        <input name="language" value="${esc(defaults.language || 'Vietnamese')}" required maxlength="60">
      </label>
    </div>
    <p class="form-note">
      ${icon('info')}<span>Với crypto, phân tích báo cáo tài chính sẽ được bỏ qua.</span>
    </p>`;
}

export async function submitRunForm(
  event: SubmitEvent,
  createSession: (request: RunRequest) => Promise<string>,
  onSuccess: (newId: string) => Promise<void>
): Promise<void> {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  const data = new FormData(form);
  const error = $('#form-error');
  error.hidden = true;

  const request: RunRequest = {
    ticker: officeSymbol(String(data.get('ticker') || '')),
    date: String(data.get('date') || ''),
    analysts: data.getAll('analysts').map(String),
    provider: String(data.get('provider') || ''),
    quick_model: String(data.get('quick_model') || '').trim(),
    deep_model: String(data.get('deep_model') || '').trim(),
    depth: Number(data.get('depth')),
    language: String(data.get('language') || '').trim()
  };

  if (!request.analysts.length) {
    error.textContent = 'Chọn ít nhất một nhóm phân tích.';
    error.hidden = false;
    return;
  }
  if (!request.quick_model || !request.deep_model || form.querySelector('select[name$="_model"]:disabled')) {
    error.textContent = 'Chọn đủ hai mô hình sau khi danh sách tải xong.';
    error.hidden = false;
    return;
  }

  const button = $<HTMLButtonElement>('#submit-run');
  const idleLabel = button.innerHTML;
  button.disabled = true;
  form.dataset.submitting = 'true';
  button.textContent = 'Đang tạo phiên…';

  try {
    const newId = await createSession(request);
    $<HTMLDialogElement>('#run-dialog').close();
    await onSuccess(newId);
  } catch (reason) {
    error.textContent = reason instanceof Error ? reason.message : 'Không thể bắt đầu phiên.';
    error.hidden = false;
  } finally {
    delete form.dataset.submitting;
    button.disabled = [...form.querySelectorAll<HTMLSelectElement>('select[name$="_model"]')].some(select => select.disabled || !select.value);
    button.innerHTML = idleLabel;
  }
}
