import { esc } from './utils';

const assets = [
  ['BTC-USD', 'Bitcoin', 'Tiền mã hóa'],
  ['AAPL', 'Apple', 'Cổ phiếu Mỹ'],
  ['ETH-USD', 'Ethereum', 'Tiền mã hóa'],
  ['MSFT', 'Microsoft', 'Cổ phiếu Mỹ'],
  ['NVDA', 'NVIDIA', 'Cổ phiếu Mỹ'],
  ['SPY', 'SPDR S&P 500 ETF', 'Quỹ ETF'],
  ['GLD', 'SPDR Gold Shares', 'Quỹ ETF vàng'],
  ['SOL-USD', 'Solana', 'Tiền mã hóa'],
  ['FPT.VN','Tập đoàn FPT','Cổ phiếu Việt Nam'],
  ['HPG.VN','Hòa Phát','Cổ phiếu Việt Nam'],
  ['MWG.VN','Thế Giới Di Động','Cổ phiếu Việt Nam'],
  ['SSI.VN','Chứng khoán SSI','Cổ phiếu Việt Nam'],
  ['VCB.VN','Vietcombank','Cổ phiếu Việt Nam'],
  ['VIC.VN','Vingroup','Cổ phiếu Việt Nam'],
];

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/đ/g,'d').trim();
export function officeSymbol(value: string) {
  const text = fold(value);
  return assets.find(([code,name]) => fold(code) === text || (code.endsWith('.VN') && fold(code.slice(0,-3)) === text) || fold(name) === text)?.[0] ?? value.trim().toUpperCase();
}

export function assetPicker(id: string, value = '') {
  return `<div class="office-asset"><input id="${id}" name="ticker" type="text" role="combobox" aria-label="Tìm tài sản theo tên hoặc mã"
    aria-controls="${id}-list" aria-autocomplete="list" aria-expanded="false" placeholder="Tìm tên hoặc mã tài sản"
    value="${esc(value)}" maxlength="40" autocomplete="off" spellcheck="false">
    <div class="office-asset-options" hidden><span>Gợi ý tài sản</span><div role="listbox" aria-label="Gợi ý tài sản" id="${id}-list"></div></div></div>`;
}

export function bindAssetPicker(input: HTMLInputElement) {
  const host = input.parentElement!;
  const popup = host.querySelector<HTMLElement>('.office-asset-options')!;
  const list = host.querySelector<HTMLElement>('[role=listbox]')!;
  let matches = assets, index = -1;
  function close() {
    popup.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    index = -1;
  }
  function show(all = false) {
    const query = fold(input.value);
    matches = all ? assets : assets.filter(row => fold(row.join(' ')).includes(query));
    index = -1;
    input.removeAttribute('aria-activedescendant');
    if (!matches.length) { close(); return; }
    list.innerHTML = matches.map(([code, name, group], i) =>
      `<div role="option" id="${input.id}-${i}" data-code="${esc(code)}" aria-selected="false"><strong>${esc(name)}</strong><small>${esc(code)} · ${esc(group)}</small></div>`).join('');
    popup.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    list.scrollTop = 0;
  }
  function choose(code: string) {
    input.value = code;
    input.setCustomValidity('');
    close();
  }
  input.addEventListener('focus', () => { input.select(); show(true); });
  input.addEventListener('click', () => { if (popup.hidden) show(true); });
  input.addEventListener('blur', close);
  input.addEventListener('input', () => { input.setCustomValidity(''); show(); });
  list.addEventListener('mousedown', e => e.preventDefault());
  list.addEventListener('click', e => {
    const row = (e.target as Element).closest<HTMLElement>('[data-code]');
    if (row?.dataset.code) choose(row.dataset.code);
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (popup.hidden) show();
      if (!matches.length) return;
      index = e.key === 'ArrowDown' ? (index + 1) % matches.length : (index < 1 ? matches.length-1 : index-1);
      const option = list.children[index];
      for (const row of list.children) row.setAttribute('aria-selected', String(row === option));
      input.setAttribute('aria-activedescendant', option.id);
      option.scrollIntoView({block:'nearest'});
    } else if (e.key === 'Enter' && index >= 0) {
      e.preventDefault(); choose(matches[index][0]);
    } else if (e.key === 'Escape' && !popup.hidden) {
      e.preventDefault(); e.stopPropagation(); close();
    }
  });
}
