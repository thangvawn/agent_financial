import MarkdownIt from 'markdown-it'
import { tex } from '@mdit/plugin-tex'
import katex from 'katex'

// Chat content is untrusted. Markdown generates the HTML; KaTeX handles only math tokens.
const md = new MarkdownIt({ html: false, breaks: true })
const escape = md.utils.escapeHtml
const pendingMath = '<span class="chat-document__pending" role="status" aria-label="Đang nhận công thức">…</span>'

function equation(source, displayMode, env) {
  try {
    return katex.renderToString(source, {
      displayMode, output: 'htmlAndMathml', trust: false, strict: 'ignore',
      maxExpand: 500, maxSize: 20,
    })
  } catch (error) {
    if (!(error instanceof katex.ParseError)) throw error
    if (env.streaming) return pendingMath
    return '<code class="chat-document__unparsed">' + escape(source) + '</code>'
  }
}

md.use(tex, { delimiters: 'all', render: equation })

// The standard TeX block rules handle delimiters on their own lines. LLMs also
// emit display math immediately after prose. Keep incomplete spans out of the
// document during streaming, without interpreting math inside Markdown code.
md.inline.ruler.before('math_inline_bracket', 'chat_math_span', (state, silent) => {
  const { src, pos, posMax } = state
  const marker = src.slice(pos, pos + 2)
  const display = marker === '\\[' || marker === '$$'
  const bracket = marker === '\\[' || marker === '\\('
  const singleDollar = !display && src[pos] === '$'
  if (silent || (!display && !bracket && !singleDollar)) return false
  if (singleDollar && (!state.env.streaming || /[\s\d]/.test(src[pos + 1] || ' ') || /[\p{L}\d$]/u.test(src[pos - 1] || ' '))) return false

  const open = singleDollar ? '$' : marker
  const close = bracket ? (display ? '\\]' : '\\)') : open
  let end = src.indexOf(close, pos + open.length)
  while (end >= 0 && end < posMax) {
    let back = end
    while (back > pos && src[back - 1] === '\\') back--
    if ((end - back) % 2 === 0) break
    end = src.indexOf(close, end + close.length)
  }
  if (end >= 0 && end + close.length <= posMax) {
    if (!display) return false
    const token = state.push('chat_display_math', 'math', 0)
    token.content = src.slice(pos + open.length, end)
    state.pos = end + close.length
    return true
  }
  if (!state.env.streaming) return false
  state.push('chat_pending_math', 'span', 0)
  state.pos = posMax
  return true
})
md.renderer.rules.chat_display_math = (tokens, i, _options, env) => equation(tokens[i].content, true, env)
md.renderer.rules.chat_pending_math = () => pendingMath

// Some stored replies put a TeX equation on a line of its own without delimiters.
// Only consume formula-shaped lines; normal prose and code still use Markdown.
md.block.ruler.before('paragraph', 'chat_equation_line', (state, start, _end, silent) => {
  const line = state.src.slice(state.bMarks[start] + state.tShift[start], state.eMarks[start]).trim()
  if (!/^(?:\\(?:[dt]?frac|sqrt|sum|prod|int|text|mathrm|operatorname)\b|[\w^{}().+-]+\s*=.*\\[a-zA-Z])/.test(line)) return false
  if (silent) return true
  const token = state.push('math_block', 'math', 0)
  token.content = line
  token.map = [start, start + 1]
  state.line = start + 1
  return true
}, { alt: ['paragraph'] })

const renderFence = md.renderer.rules.fence
md.renderer.rules.fence = (tokens, i, options, env, renderer) => {
  const token = tokens[i]
  if (/^(?:math|latex|tex)$/i.test(token.info.trim())) return equation(token.content.trim(), true, env)
  return renderFence(tokens, i, options, env, renderer)
}
md.renderer.rules.table_open = () => '<div class="chat-document__table"><table>'
md.renderer.rules.table_close = () => '</table></div>\n'
// A source image is represented by its description, without a remote request.
md.renderer.rules.image = (tokens, i) => escape(tokens[i].content)
md.renderer.rules.link_open = (tokens, i, options, _env, renderer) => {
  tokens[i].attrSet('target', '_blank')
  tokens[i].attrSet('rel', 'noopener noreferrer')
  return renderer.renderToken(tokens, i, options)
}

export function renderChatDocument(text, streaming = false) {
  return md.render(text, { streaming })
}
