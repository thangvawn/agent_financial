import { useState, useEffect, useCallback } from 'react'
import { fetchCheckpoint, gradeCheckpoint, completeCheckpoint } from '../services/learningApi'
import CheckpointCard from './CheckpointCard'
import SocraticHintWidget from './SocraticHintWidget'
import MasteryProposalReview from './MasteryProposalReview'
import { resolveMasteryThreshold } from '../hooks/useMasteryProposal'
import './checkpoint.css'

export default function CourseCheckpointTab({
  lessonId,
  lessonTitle = '',
  sessionId,
  userTier = 'community',
  userRole = 'retail',
  onCompleteLesson,
}) {
  const [checkpoint, setCheckpoint] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [selectedOption, setSelectedOption] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [gradeResult, setGradeResult] = useState(null)
  const [showHint, setShowHint] = useState(false)
  const [activeProposal, setActiveProposal] = useState(null)
  const [completed, setCompleted] = useState(false)

  const loadQuestion = useCallback(async () => {
    if (!lessonId) return
    try {
      setLoading(true)
      setError(null)
      setCheckpoint(null)
      setSelectedOption(null)
      setGradeResult(null)
      setShowHint(false)
      setActiveProposal(null)
      const data = await fetchCheckpoint(sessionId, lessonId)
      setCheckpoint(data)
    } catch (err) {
      setError(err.message || 'Chưa tải được câu hỏi. Hãy thử lại.')
    } finally {
      setLoading(false)
    }
  }, [lessonId, sessionId])

  useEffect(() => {
    loadQuestion()
  }, [loadQuestion])

  const handleSubmit = async ({ checkpointId, response }) => {
    try {
      setIsSubmitting(true)
      setError(null)
      const result = await gradeCheckpoint(sessionId, checkpointId, response)
      setGradeResult(result)

      const threshold = resolveMasteryThreshold({ tier: userTier, role: userRole })
      if (result.passed && result.score >= threshold && result.verified_event_id) {
        const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString()
        setActiveProposal({
          proposal_id: `prop_${Date.now()}`,
          operation: 'complete_learning_checkpoint',
          verified_event_id: result.verified_event_id,
          idempotency_key: `idemp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          lesson_id: lessonId,
          score: result.score,
          threshold,
          risk_class: 'MEDIUM',
          expires_at: expires,
          payload_preview: {
            lesson_id: lessonId,
            verified_event_id: result.verified_event_id,
            score: result.score,
            status: 'completed',
          },
        })
      }
    } catch (err) {
      setError(err.message?.startsWith('Phiên học') ? err.message : 'Chưa chấm được câu trả lời. Hãy gửi lại hoặc tải câu hỏi mới.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmMastery = async ({ verified_event_id, idempotency_key }) => {
    try {
      await completeCheckpoint(sessionId, verified_event_id, idempotency_key)
      setCompleted(true)
      setActiveProposal(null)
      if (typeof onCompleteLesson === 'function') {
        onCompleteLesson(lessonId)
      }
    } catch (err) {
      setError(err.message?.startsWith('Phiên học') ? err.message : 'Chưa lưu được kết quả. Hãy thử xác nhận lại.')
    }
  }

  if (loading) {
    return (
      <div className="lh-checkpoint-loading" role="status">
        Đang tải câu hỏi kiểm tra...
      </div>
    )
  }

  return (
    <div className="lh-course-checkpoint-container">
      {error && (
        <div className="lh-checkpoint-error" role="alert">
          <span>{error}</span>
          <button type="button" className="lh-btn-secondary" onClick={loadQuestion}>
            Thử tải lại
          </button>
        </div>
      )}

      {checkpoint && (
        <CheckpointCard
          checkpointId={checkpoint.checkpoint_id}
          lessonId={checkpoint.lesson_id}
          lessonTitle={lessonTitle}
          prompt={checkpoint.prompt}
          options={checkpoint.options}
          optionIds={checkpoint.option_ids}
          selectedOption={selectedOption}
          onSelectOption={setSelectedOption}
          onSubmit={handleSubmit}
          onRequestHint={() => setShowHint((prev) => !prev)}
          onReload={loadQuestion}
          isSubmitting={isSubmitting}
          disabled={completed}
          gradeResult={gradeResult}
        />
      )}

      {showHint && (
        <SocraticHintWidget
          lessonTitle={lessonTitle || lessonId}
          onDismiss={() => setShowHint(false)}
        />
      )}

      {activeProposal && (
        <MasteryProposalReview
          proposal={activeProposal}
          onConfirm={handleConfirmMastery}
          onReject={() => setActiveProposal(null)}
        />
      )}

      {completed && (
        <div className="lh-checkpoint-done" role="status">
          <span>✓ Đã hoàn thành mốc kiểm tra và lưu tiến độ bài học.</span>
          <button
            type="button"
            className="lh-btn-secondary"
            onClick={() => {
              setCompleted(false)
              loadQuestion()
            }}
          >
            Làm thêm câu khác
          </button>
        </div>
      )}
    </div>
  )
}
