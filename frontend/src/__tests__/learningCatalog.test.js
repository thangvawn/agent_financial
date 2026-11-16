import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import { CORE_NAV_FLOW, EXTENDED_NAV_FLOW } from '../app/productRegistry.js'
import { AUTHENTICATED_LANDING_VIEW } from '../app/appShellSession.js'
import { DEMO_COURSES } from '../features/learn-hub/content/demoCourses.js'
import { COURSE_PRACTICE_MAP, getCoursePracticePlan } from '../features/learn-hub/content/coursePracticeMap.js'
import { buildA4StudySheetHtml } from '../features/learn-hub/utils/a4StudySheetBuilder.js'
import {
  generateSyntheticOHLCV,
  runDeterministicBacktest,
} from '../features/simulation-lab/utils/quantaBacktestSimulator.js'

describe('Learn Hub fallback catalog & practice bridge', () => {
  it('keeps the displayed lesson count aligned with the rendered lessons', () => {
    for (const course of DEMO_COURSES) {
      const lessonCount = (course.sections || []).reduce(
        (total, section) => total + (section.lessons || []).length,
        0,
      )
      assert.equal(
        course.lesson_count,
        lessonCount,
        `${course.course_id} lesson_count must match its fallback lessons`,
      )
    }
  })

  it('keeps the BCTC course discoverable by the financial-statement practice lab', () => {
    const course = DEMO_COURSES.find((item) => item.course_id === 'bctc-301')
    assert.ok(course, 'BCTC course must remain in the fallback catalog')
    assert.equal(course.category, 'analysis')
    assert.match(course.description, /tư duy tài chính/i)
  })

  it('provides explicit Vietnamese practice plans and VN30 tickers for all 10 courses', () => {
    assert.equal(DEMO_COURSES.length, 10)
    for (const course of DEMO_COURSES) {
      assert.ok(COURSE_PRACTICE_MAP[course.course_id], `Missing practice plan for ${course.course_id}`)
      const plan = getCoursePracticePlan(course.course_id)
      assert.ok(Array.isArray(plan.tickers) && plan.tickers.length >= 2)
      assert.ok(plan.prompt.length > 15)
    }
  })

  it('supports configurable slippageBps in simulation while defaulting to 0', () => {
    const bars = generateSyntheticOHLCV('FPT', 200)
    const zeroSlip = runDeterministicBacktest('', {}, bars)
    const withSlip = runDeterministicBacktest('', {}, bars, { slippageBps: 15 })

    assert.equal(zeroSlip.assumptions.slippage, 0)
    assert.equal(zeroSlip.assumptions.slippageBps, 0)
    assert.equal(withSlip.assumptions.slippageBps, 15)
    assert.ok(Math.abs(withSlip.assumptions.slippage - 0.0015) < 1e-9)
    if (zeroSlip.trades.length > 0 && withSlip.trades.length > 0) {
      assert.ok(withSlip.trades[0].entryPrice > zeroSlip.trades[0].entryPrice)
    }
  })

  it('keeps public wedge navigation focused on 3 core pillars and defaults landing to learning', () => {
    assert.deepEqual(
      CORE_NAV_FLOW.map((item) => item.view),
      ['learning', 'guided_investing', 'global_terminal'],
    )
    assert.deepEqual(
      EXTENDED_NAV_FLOW.map((item) => item.view),
      ['news', 'pro_lab'],
    )
    assert.equal(AUTHENTICATED_LANDING_VIEW, 'learning')
  })

  it('builds XSS-safe A4 printable Vietnamese study sheets with VN30 practice context', () => {
    const html = buildA4StudySheetHtml({
      courseTitle: 'BCTC Thực chiến',
      lessonId: 'bctc-l1',
      lessonTitle: 'Bộ 3 BCTC',
      noteText: 'Lưu ý <script>alert(1)</script> dòng tiền CFO',
      practicePlan: getCoursePracticePlan('bctc-301'),
    })
    assert.match(html, /@page \{ size: A4 portrait;/)
    assert.match(html, /FPT, HPG/)
    assert.ok(!html.includes('<script>alert(1)</script>'))
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
  })
})
