// Older saved books may only have a URL, before content_role was recorded.
export function needsBookPdf(item) {
  if (item?.origin !== 'catalog' || item.kind !== 'book') return false
  return ['notes', 'sample'].includes(item.content_role) ||
    /^\/learning-assets\/books\/(?:[^/?#]+-notes\.html|northstar-sample-reader\.pdf)(?:[?#].*)?$/i.test(item.source_url)
}
