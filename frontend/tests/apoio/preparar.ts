import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// O jsdom não tem estas partes do navegador.
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
window.scrollTo = vi.fn() as typeof window.scrollTo
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true }
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; this.dispatchEvent(new Event('close')) }

afterEach(() => { cleanup(); localStorage.clear(); location.hash = '' })
