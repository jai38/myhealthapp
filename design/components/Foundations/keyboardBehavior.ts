// How a screen makes room for the on-screen keyboard. Android apps now draw edge to edge, so the
// window no longer shrinks when the keyboard opens: without padding the keyboard covers footer
// buttons (S02's Verify). Both phone platforms pad; web has no on-screen keyboard to avoid.
export function keyboardBehavior(os: string): 'padding' | undefined {
  return os === 'ios' || os === 'android' ? 'padding' : undefined;
}
