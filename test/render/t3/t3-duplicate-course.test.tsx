// T3-11: a retry after a lost reply must name the same course, and a changed form must not. Synthetic data only.
import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react-native';
import { useClientCourseId } from '../../../features/medicines/useClientCourseId';

describe('T3-11 client course id', () => {
  it('the same form sent twice carries one uuid; a changed form carries another', async () => {
    const { result } = await renderHook(() => useClientCourseId());
    const a = result.current({ nameAsWritten: 'Testmed A' });
    const again = result.current({ nameAsWritten: 'Testmed A' });
    const changed = result.current({ nameAsWritten: 'Testmed B' });
    expect(a.clientCourseId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(again.clientCourseId).toBe(a.clientCourseId);
    expect(changed.clientCourseId).not.toBe(a.clientCourseId);
  });
});
