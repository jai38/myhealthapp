// D9: one "Other / Self-describe" gender button (S03 board). The API keeps both values: typed words send
// SELF_DESCRIBE with the text, an empty box sends OTHER. Synthetic data only (Asha Test, @seed.ayoreni.test).
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { en } from '../../design/strings';
import { S03CreateAccount } from '../../features/signin/S03CreateAccount';
import { PersonalDetailsScreen } from '../../features/personal/PersonalDetailsScreen';
import { accountBody, genderFromChoice, genderToChoice, EMPTY_S03, OTHER_CHOICE, type S03Form } from '../../features/signin/signinModel';
import { formFromAccount, profilePatch } from '../../features/personal/personalModel';

afterEach(cleanup);

const TODAY = { year: 2026, month: 12, day: 19 };
const base: S03Form = { ...EMPTY_S03, fullName: 'Asha Test', dateOfBirth: { year: 1992, month: 3, day: 14 }, healthDataConsent: true };
const sel = (id: string) => screen.getByTestId(id).props.accessibilityState?.checked;

function S03Harness({ start, seen }: { start: S03Form; seen: { form: S03Form } }) {
  const [form, setForm] = React.useState(start);
  seen.form = form;
  return (
    <ThemeProvider scheme="light">
      <S03CreateAccount phone="+919999900001" form={form} onChange={setForm} showErrors={false} status="idle" onContinue={() => {}} today={TODAY} dobOpen={false} onDobOpenChange={() => {}} />
    </ThemeProvider>
  );
}

describe('D9 gender model', () => {
  it('both stored values map to the one button; the other options are unchanged', () => {
    expect(genderToChoice('OTHER')).toBe(OTHER_CHOICE);
    expect(genderToChoice('SELF_DESCRIBE')).toBe(OTHER_CHOICE);
    expect(genderToChoice('MALE')).toBe('MALE');
    expect(genderToChoice('FEMALE')).toBe('FEMALE');
    expect(genderToChoice('PREFER_NOT_TO_SAY')).toBe('PREFER_NOT_TO_SAY');
    expect(genderToChoice(null)).toBeNull();
    expect(genderFromChoice('MALE', 'ignored')).toBe('MALE');
    expect(genderFromChoice('PREFER_NOT_TO_SAY', '')).toBe('PREFER_NOT_TO_SAY');
    expect(genderFromChoice(undefined, '')).toBeNull();
  });
  it('S03 body: empty box sends OTHER with no description; typed text sends SELF_DESCRIBE with the text', () => {
    const empty = accountBody({ ...base, gender: genderFromChoice(OTHER_CHOICE, '')! });
    expect(empty.gender).toBe('OTHER');
    expect(empty).not.toHaveProperty('genderSelfDescription');
    const typed = accountBody({ ...base, gender: genderFromChoice(OTHER_CHOICE, ' Testself '), genderSelfDescription: ' Testself ' });
    expect(typed.gender).toBe('SELF_DESCRIBE');
    expect(typed.genderSelfDescription).toBe('Testself');
    expect(accountBody({ ...base, gender: 'MALE', genderSelfDescription: 'ignored' })).not.toHaveProperty('genderSelfDescription');
  });
  it('Personal details: a stored OTHER or SELF_DESCRIBE loads as the one choice; SELF_DESCRIBE keeps its text', () => {
    const other = formFromAccount({ fullName: 'Asha Test', dateOfBirth: '1992-03-14', gender: 'OTHER', email: '' });
    const self = formFromAccount({ fullName: 'Asha Test', dateOfBirth: '1992-03-14', gender: 'SELF_DESCRIBE', genderSelfDescription: 'Testself', email: '' });
    expect(genderToChoice(other.gender)).toBe(OTHER_CHOICE);
    expect(genderToChoice(self.gender)).toBe(OTHER_CHOICE);
    expect(self.genderSelfDescription).toBe('Testself');
    expect(profilePatch(other, other)).toBeNull();
    expect(profilePatch(self, self)).toBeNull();
    expect(profilePatch({ ...other, gender: 'SELF_DESCRIBE', genderSelfDescription: 'Testself' }, other)).toEqual({ gender: 'SELF_DESCRIBE', genderSelfDescription: 'Testself' });
    expect(profilePatch({ ...self, gender: 'OTHER', genderSelfDescription: '' }, self)).toEqual({ gender: 'OTHER' });
    expect(profilePatch({ ...other, gender: 'MALE' }, other)).toEqual({ gender: 'MALE' });
  });
});

describe('D9 S03 gender buttons', () => {
  it('shows one "Other / Self-describe" button and no separate Other or Self-describe', async () => {
    await render(<S03Harness start={base} seen={{ form: base }} />);
    expect(screen.getByText('Other / Self-describe')).toBeTruthy();
    expect(screen.queryByText('Self-describe')).toBeNull();
    expect(screen.queryByText('Other')).toBeNull();
    expect(screen.queryByTestId('s03-self')).toBeNull();
  });
  it('choosing it shows the optional box; empty sends OTHER, typing sends SELF_DESCRIBE, clearing goes back to OTHER', async () => {
    const seen = { form: base };
    await render(<S03Harness start={base} seen={seen} />);
    await act(async () => fireEvent.press(screen.getByTestId(`s03-gender-${OTHER_CHOICE}`)));
    expect(screen.getByTestId('s03-self')).toBeTruthy();
    expect(screen.getByText(en['s03.selfDescribeHint'])).toBeTruthy();
    expect(seen.form.gender).toBe('OTHER');
    await act(async () => fireEvent.changeText(screen.getByTestId('s03-self'), 'Testself'));
    expect(seen.form.gender).toBe('SELF_DESCRIBE');
    expect(accountBody(seen.form)).toMatchObject({ gender: 'SELF_DESCRIBE', genderSelfDescription: 'Testself' });
    await act(async () => fireEvent.changeText(screen.getByTestId('s03-self'), ''));
    expect(seen.form.gender).toBe('OTHER');
    expect(accountBody(seen.form).gender).toBe('OTHER');
    expect(accountBody(seen.form)).not.toHaveProperty('genderSelfDescription');
  });
  it('a stored OTHER shows the one button selected', async () => {
    await render(<S03Harness start={{ ...base, gender: 'OTHER' }} seen={{ form: base }} />);
    expect(sel(`s03-gender-${OTHER_CHOICE}`)).toBe(true);
  });
  it('a stored SELF_DESCRIBE shows the one button selected with its text', async () => {
    await render(<S03Harness start={{ ...base, gender: 'SELF_DESCRIBE', genderSelfDescription: 'Testself' }} seen={{ form: base }} />);
    expect(sel(`s03-gender-${OTHER_CHOICE}`)).toBe(true);
    expect(screen.getByTestId('s03-self')).toHaveProp('value', 'Testself');
  });
  it('the other options send their own value and show no box', async () => {
    const seen = { form: base };
    await render(<S03Harness start={base} seen={seen} />);
    for (const v of ['MALE', 'FEMALE', 'PREFER_NOT_TO_SAY'] as const) {
      await act(async () => fireEvent.press(screen.getByTestId(`s03-gender-${v}`)));
      expect(seen.form.gender).toBe(v);
      expect(screen.queryByTestId('s03-self')).toBeNull();
      expect(accountBody(seen.form).gender).toBe(v);
    }
  });
});

describe('D9 Personal details gender buttons', () => {
  const account = (gender: string, genderSelfDescription?: string) => ({
    phone: '+919999900001', profileComplete: true, hasRecoveryCode: true, fullName: 'Asha Test', dateOfBirth: '1992-03-14',
    gender, ...(genderSelfDescription ? { genderSelfDescription } : {}), email: 'asha@seed.ayoreni.test', updatedAt: '2026-12-01T08:00:00.000Z',
  });
  const client = (a: unknown) => ({ account: vi.fn().mockResolvedValue(a), patchProfile: vi.fn().mockResolvedValue({ ...(a as object), updatedAt: '2026-12-19T10:00:00.000Z' }) });
  const open = async (c: ReturnType<typeof client>) => {
    await render(<ThemeProvider scheme="light"><PersonalDetailsScreen onBack={() => {}} onContactSupport={() => {}} client={c as never} now={() => new Date(2026, 11, 19)} /></ThemeProvider>);
    await screen.findByTestId('personal-name');
  };
  const id = (s: string) => screen.getByTestId(s);

  it('a stored OTHER shows the one button selected with an empty box', async () => {
    await open(client(account('OTHER')));
    expect(sel(`personal-gender-${OTHER_CHOICE}`)).toBe(true);
    expect(id('personal-self')).toHaveProp('value', '');
    expect(screen.queryByText('Self-describe')).toBeNull();
  });
  it('a stored SELF_DESCRIBE shows the one button selected with its text in the box', async () => {
    await open(client(account('SELF_DESCRIBE', 'Testself')));
    expect(sel(`personal-gender-${OTHER_CHOICE}`)).toBe(true);
    expect(id('personal-self')).toHaveProp('value', 'Testself');
  });
  it('typing in the box saves SELF_DESCRIBE with the text; no other gender shows a box', async () => {
    const c = client(account('OTHER'));
    await open(c);
    await act(async () => fireEvent.changeText(id('personal-self'), 'Testself'));
    await act(async () => fireEvent.press(id('personal-save')));
    await waitFor(() => expect(c.patchProfile).toHaveBeenCalledTimes(1));
    expect(c.patchProfile).toHaveBeenCalledWith({ gender: 'SELF_DESCRIBE', genderSelfDescription: 'Testself' }, '2026-12-01T08:00:00.000Z');
  });
  it('Male, Female and Prefer not to say are unchanged', async () => {
    const c = client(account('FEMALE'));
    await open(c);
    expect(screen.queryByTestId('personal-self')).toBeNull();
    await act(async () => fireEvent.press(id('personal-gender-MALE')));
    expect(screen.queryByTestId('personal-self')).toBeNull();
    await act(async () => fireEvent.press(id('personal-save')));
    await waitFor(() => expect(c.patchProfile).toHaveBeenCalledWith({ gender: 'MALE' }, '2026-12-01T08:00:00.000Z'));
  });
});
