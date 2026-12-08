/** Minimal compile-time declarations for DSH packages supplied by the Host at runtime. */

declare module '*.module.css' {
  const classes: Record<string, string>
  export default classes
}

declare module '@deepseek-ai/cordis' {
  export interface Context {
    readonly logger: { info(message: string): void, warn(message: string): void }
    /**
     * Registers a teardown-bound effect. The factory returns a disposer, a
     * generator yielding disposers, or nothing.
     */
    effect(factory: () => unknown, label?: string): () => Promise<void>
    on(name: string, listener: (...args: any[]) => any): () => void
    get(name: string): unknown
    inject(names: readonly string[], callback: (ctx: Context) => void): void
  }

  /** The Host supplies `Context` as a class, so it is importable as a value. */
  export class Context {}
}

declare module '@deepseek-ai/schemastery' {
  /** A schema over `T`; only the type parameter is modeled here. */
  interface Schema<T = any> {
    (data?: any): T
  }
  const Schema: any
  export default Schema
}

declare module '@deepseek-ai/dsh-client-ui-slots' {
  /** Minimal observable API for host-provided standard-kit data sources. */
  export interface HostObservable<T> {
    getSnapshot(): T
    subscribe(fn: () => void): () => void
  }

  /** Declared locale namespaces, keyed by namespace name to its key union. */
  export interface LocaleNamespaceMap {}

  /** Locale share: the framework-injected `t` seat of a declared namespace. */
  export type PropsLocale<N> = N extends keyof LocaleNamespaceMap & string
    ? { t: (key: LocaleNamespaceMap[N] & string, params?: Record<string, unknown>) => string }
    : object

  /** Selector hook bound from one observable source. */
  type SnapshotSelectorHook<T> = <Selected>(selector: (value: T) => Selected) => Selected

  /** Selector-hook share synthesized from an entry's hooks compartment. */
  type PropsHooks<HS extends object> = {
    [N in keyof HS & string as `use${Capitalize<N>}`]:
    SnapshotSelectorHook<HS[N] extends HostObservable<infer T> ? T : never>
  }

  /** The component-side view of an inject face. */
  export type InjectFace<I extends object> =
    I extends { hooks: infer HS extends object } ? Omit<I, 'hooks'> & PropsHooks<HS> : I
}

declare module '@deepseek-ai/dsh-client-ui-primitives' {
  import type { ReactElement, ReactNode } from 'react'

  /** Sizing and class props common to every primitive icon. */
  export interface IconProps {
    size?: number
    className?: string
  }

  /** Microphone glyph, 16px. */
  export function IconMicrophoneOutlineRegular(props?: IconProps): ReactElement

  /** Hover/focus label attached to a single anchor element. */
  export function Tooltip(props: {
    label: ReactNode | (() => ReactNode)
    side?: 'top' | 'right' | 'bottom' | 'left'
    children: ReactElement
  }): ReactElement
}
