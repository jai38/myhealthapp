// The consent sentences with document links: a link's touch area is its own box in the wrapped row, so it cannot
// cover another word (a 13 dp hitSlop did: tapping the sentence opened the Terms). Layout itself is not measured here.
import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { describe, expect, it, vi } from 'vitest';
import { S01MobileNumber } from '../../features/signin/S01MobileNumber';
import { S03CreateAccount } from '../../features/signin/S03CreateAccount';
import { EMPTY_S03 } from '../../features/signin/signinModel';

function s01(onToggle: () => void) {
  return <S01MobileNumber region="IN" phone="" onPhoneChange={vi.fn()} termsAccepted={false} onToggleTerms={onToggle} status="idle" onContinue={vi.fn()} />;
}

function s03(onChange: () => void) {
  return <S03CreateAccount region="IN" phone="9876543210" form={EMPTY_S03} onChange={onChange} showErrors={false} status="idle" onContinue={vi.fn()} today={{ year: 2026, month: 11, day: 27 }} dobOpen={false} onDobOpenChange={vi.fn()} />;
}

type Box = { minHeight?: number; margin?: number; marginTop?: number; marginBottom?: number; marginVertical?: number; position?: string; height?: number };

const SCREENS = [
  { row: 's01-terms', view: s01, plain: ['I ', 'agree ', 'the ', 'and '], links: ['s01-terms-link', 's01-privacy-link'] },
  { row: 's03-consent', view: s03, plain: ['I ', 'consent ', 'health ', 'India. '], links: ['s03-learn-more'] },
];

describe.each(SCREENS)('$row sentence', ({ row, view, plain, links }) => {
  it('ticks the box from any word that is not a link', async () => {
    const toggle = vi.fn();
    await render(view(toggle));
    for (const word of plain) await fireEvent.press(within(screen.getByTestId(row)).getAllByText(word)[0]!);
    expect(toggle).toHaveBeenCalledTimes(plain.length);
  });

  it.each(links)('%s opens the sheet and leaves the box alone', async (id) => {
    const toggle = vi.fn();
    await render(view(toggle));
    await fireEvent.press(screen.getByTestId(id));
    expect(await screen.findByTestId('legal-document')).toBeTruthy();
    expect(toggle).not.toHaveBeenCalled();
  });

  it('gives every link word a 44 dp box of its own that reaches over no other word', async () => {
    await render(view(vi.fn()));
    const words = within(screen.getByTestId(row)).getByTestId(links[0]!).parent!;
    // A wrapping row: its lines, and so the boxes in them, cannot overlap.
    expect(StyleSheet.flatten(words.props.style)).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' });
    const pressable = words.queryAll((n) => n !== words && typeof n.props.onPress === 'function');
    expect(pressable.length).toBeGreaterThanOrEqual(links.length);
    for (const link of pressable) {
      const style = StyleSheet.flatten(link.props.style) as Box;
      expect(style.minHeight).toBeGreaterThanOrEqual(44);
    }
    // Nothing is stretched or pulled outside its box.
    for (const node of words.queryAll((n) => n !== words)) {
      expect(node.props.hitSlop).toBeUndefined();
      const style = (StyleSheet.flatten(node.props.style) ?? {}) as Box;
      for (const key of ['margin', 'marginTop', 'marginBottom', 'marginVertical', 'position', 'height'] as const) expect(style[key]).toBeUndefined();
    }
  });
});
