/**
 * A tab's scene is see-through so the mesh shows. Only the focused tab is displayed, on every platform: the web build
 * keeps the other tabs drawn underneath, so they showed through each other (T11-20), and a phone could still draw the
 * tab being left for a frame under the see-through one it switched to (owner's phone feedback, 30 Dec 2026: "one
 * screen on top of another"). So no screen ever renders behind a see-through one.
 */
export function sceneStyleFor(_os: string, focused: boolean) {
  return { backgroundColor: 'transparent', ...(!focused ? { display: 'none' as const } : null) };
}
