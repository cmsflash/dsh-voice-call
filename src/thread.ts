/**
 * The link between a call and the Session it speaks for: one follow stream for
 * the life of the call, and prompts delivered as steering messages.
 * @module @dsh-external/dsh-voice-call/thread
 */

import { randomUUID } from 'node:crypto'

/** The two `sessionController` methods a call uses. */
export interface SessionControl {
  prompt(request: {
    requestId: string
    sessionId: string
    mode: 'queue' | 'steer'
    content: readonly { type: 'text', text: string }[]
    clientTimeZone?: string
  }, signal: AbortSignal): Promise<unknown>
  follow(request: {
    address: { kind: 'session', sessionId: string }
    maxMessages?: number
    stepDetail?: 'collapsed' | 'full'
  }, signal: AbortSignal): AsyncIterable<FollowFrame>
}

interface FollowFrame {
  readonly type: string
  readonly cursor?: number
  readonly projections?: { readonly values?: { readonly title?: unknown } }
  readonly records?: readonly { readonly event?: SessionEvent }[]
  readonly event?: SessionEvent
}

interface SessionEvent {
  readonly type: string
  readonly seq: number
  readonly data: any
}

/** What a call hears from its thread. */
export interface ThreadListener {
  /** The follow stream opened: the thread's title and its latest messages. */
  opened(intro: { title: string, recent: readonly string[] }): void
  /** The thread wrote user-visible text. */
  said(text: string): void
  /** The thread started a tool call. */
  doing(line: string): void
  turnStart(): void
  turnEnd(reason: string): void
  /** The stream ended without the call asking for it. */
  failed(error: unknown): void
}

/** Shorten `text` to `max` characters, marking the cut. */
export function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)} …` : text
}

/** The user-visible text of one assistant message, without its reasoning. */
export function visibleText(message: { content?: readonly { type: string, text?: string }[] } | undefined): string {
  return (message?.content ?? [])
    .filter(part => part.type === 'text' && typeof part.text === 'string')
    .map(part => part.text)
    .join('\n')
    .trim()
}

/** One spoken-progress line for a tool call: its name and its own description when it has one. */
export function toolLine(data: { name?: string, arguments?: string }): string {
  let detail = ''
  try {
    const args = JSON.parse(data.arguments ?? '{}') as Record<string, unknown>
    const first = args.description ?? args.title ?? args.file_path ?? args.pattern
    if (typeof first === 'string') detail = first
  } catch {
    // Arguments still streaming or not JSON: the tool name alone is the line.
  }
  return detail === '' ? `running ${data.name ?? 'a tool'}` : `running ${data.name ?? 'a tool'}: ${clip(detail, 120)}`
}

/**
 * Follow one Session until `signal` aborts.
 *
 * @param control - the Host's session controller.
 * @param sessionId - the Session the call speaks for.
 * @param recentMessages - how many of its latest messages introduce it.
 * @param listener - receives the thread's activity in log order.
 * @param signal - ends the stream.
 */
export async function followThread(
  control: SessionControl,
  sessionId: string,
  recentMessages: number,
  listener: ThreadListener,
  signal: AbortSignal,
): Promise<void> {
  let cursor = -1
  let opened = false
  try {
    const frames = control.follow({
      address: { kind: 'session', sessionId },
      maxMessages: Math.max(recentMessages * 2, 2),
      stepDetail: 'collapsed',
    }, signal)
    for await (const frame of frames) {
      if (frame.type === 'snapshot') {
        cursor = frame.cursor ?? -1
        const recent: string[] = []
        for (const record of frame.records ?? []) {
          if (record.event?.type !== 'assistant/message') continue
          const text = visibleText(record.event.data?.message)
          if (text !== '') recent.push(text)
        }
        const title = frame.projections?.values?.title
        opened = true
        listener.opened({
          title: typeof title === 'string' && title !== '' ? title : 'untitled thread',
          recent: recentMessages > 0 ? recent.slice(-recentMessages) : [],
        })
        continue
      }
      const event = frame.event
      if (frame.type !== 'event' || event === undefined || !opened || event.seq <= cursor) continue
      cursor = event.seq
      if (event.type === 'assistant/message') {
        const text = visibleText(event.data?.message)
        if (text !== '') listener.said(text)
      } else if (event.type === 'tool/call') {
        listener.doing(toolLine(event.data ?? {}))
      } else if (event.type === 'turn/start') {
        listener.turnStart()
      } else if (event.type === 'turn/end') {
        listener.turnEnd(typeof event.data?.reason?.kind === 'string' ? event.data.reason.kind : 'ended')
      }
    }
    if (!signal.aborted) listener.failed(new Error('the thread stream ended'))
  } catch (error: unknown) {
    if (!signal.aborted) listener.failed(error)
  }
}

/** The wording around each request a call sends into its thread. */
export interface RequestWording {
  /** First line: says where the text came from. Empty omits it. */
  readonly header: string
  /** Last line: tells the thread how its reply is used. Empty omits it. */
  readonly footer: string
  /** Add the person's words as recognized, after the request. */
  readonly includeSpokenWords: boolean
}

/** The wording a call uses when the deployment configures none. */
export const DEFAULT_REQUEST: RequestWording = {
  header: '[voice call: the user spoke; the call\'s speech model wrote this request]',
  footer: 'Your reply is summarised aloud: lead with the answer, and write a short line before each long step.',
  includeSpokenWords: true,
}

/**
 * The text of one request as the thread receives it.
 * @param prompt - the request as the speech model worded it.
 * @param spoken - the person's last utterance as recognized, or '' when unknown.
 * @param wording - the configured header, footer and whether to quote the words.
 * @returns the message text.
 */
export function requestText(prompt: string, spoken: string, wording: RequestWording): string {
  return [
    ...wording.header === '' ? [] : [wording.header, ''],
    prompt,
    ...wording.includeSpokenWords && spoken !== '' ? ['', `The user's words as recognized: "${spoken}"`] : [],
    ...wording.footer === '' ? [] : ['', wording.footer],
  ].join('\n')
}

/**
 * Send one spoken request into the thread as a steering message.
 *
 * @param control - the Host's session controller.
 * @param sessionId - the Session the call speaks for.
 * @param prompt - the request as the speech model worded it.
 * @param spoken - the person's last utterance as recognized, or '' when unknown.
 * @param wording - the wording around the request.
 * @param signal - cancels delivery.
 */
export async function promptThread(
  control: SessionControl,
  sessionId: string,
  prompt: string,
  spoken: string,
  wording: RequestWording,
  signal: AbortSignal,
): Promise<void> {
  await control.prompt({
    requestId: randomUUID(),
    sessionId,
    mode: 'steer',
    content: [{ type: 'text', text: requestText(prompt, spoken, wording) }],
  }, signal)
}
