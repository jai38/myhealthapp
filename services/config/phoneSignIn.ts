// WhatsApp/SMS phone sign-in is the only sign-in in a production build (go-live T6-03). Email
// sign-in stays only in dev and local builds, which are not shipped to users.
//
//   prod                       always phone sign-in; no flag can change this
//   dev / local + flag "on"    phone sign-in
//   dev / local otherwise      email sign-in (dev tooling only)
import { readEnvInput, resolveAppEnv, type EnvInput } from './environment';

export function isPhoneSignInEnabled(
  input: EnvInput & { phoneSignIn?: string } = { ...readEnvInput(), phoneSignIn: process.env.EXPO_PUBLIC_PHONE_SIGN_IN },
): boolean {
  if (resolveAppEnv(input) === 'prod') return true;
  return (input.phoneSignIn ?? '').trim().toLowerCase() === 'on';
}
