import type { ReactNode } from 'react'
import { useUiNoticeStore } from '../store/uiNoticeStore'

export function UiNoticeHost() {
  const notice = useUiNoticeStore((state) => state.notice)
  const clearNotice = useUiNoticeStore((state) => state.clearNotice)

  if (!notice) return null

  return (
    <div className={`ui-notice-host ui-notice-host-${notice.tone}`} role="status" aria-live="polite">
      <p className={`ui-notice ui-notice-${notice.tone}`}>{notice.message}</p>
      <button type="button" className="ui-notice-dismiss" onClick={clearNotice}>
        Dismiss
      </button>
    </div>
  )
}

type InlineNoticeProps = {
  tone?: 'error' | 'warning' | 'info' | 'success'
  children: ReactNode
  className?: string
}

export function InlineNotice({ tone = 'info', children, className }: InlineNoticeProps) {
  return (
    <p
      className={`ui-notice ui-notice-inline ui-notice-${tone}${className ? ` ${className}` : ''}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      {children}
    </p>
  )
}
