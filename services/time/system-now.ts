// One stable clock for default props and hook arguments. A default written inline (`now = () => Date.now()`)
// is a new function on every render; put in a dependency list it re-runs the effect each render, and a load
// effect then reloads forever (on a phone that flooded the API and the gateway throttled every screen).
export const systemNow = (): number => Date.now();
