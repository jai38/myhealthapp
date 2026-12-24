/**
 * A tab's scene is see-through so the mesh shows. A phone detaches the other tabs; the web build keeps them drawn
 * underneath, so they showed through each other (T11-20): there the unfocused ones are not displayed.
 */
export function sceneStyleFor(os: string, focused: boolean) {
  return { backgroundColor: 'transparent', ...(os === 'web' && !focused ? { display: 'none' as const } : null) };
}
