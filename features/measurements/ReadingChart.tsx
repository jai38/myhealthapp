// The simple SVG chart for one reading type (HM-01 §11.6, §13.2). A line (two for blood pressure) joining
// readings in one unit, a light value scale, the first and last dates. No bands, no "normal" zone, no
// averages, no trend line, no judging colours (D3). Each point is a 44 pt target that opens the reading.
// Blood pressure uses a solid and a dashed line with a word legend, so it never relies on colour alone.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { Text } from '../../design/components/Foundations/Text';
import { size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { chartSummary, linePath, otherUnitNotes, place, type ChartData, type Plot } from './chartModel';
import { readingSpoken, shortDate, unitLabel } from './measurementsModel';
import type { Reading } from '../../services/measurements/measurements-types';

const HEIGHT = 180;
const SCALE_WIDTH = 40;
const MAX_TARGETS = 120;

export interface ReadingChartProps {
  data: ChartData;
  now: Date;
  onPoint: (reading: Reading) => void;
  testID?: string;
}

export function ReadingChart({ data, now, onPoint, testID = 'hm-chart' }: ReadingChartProps) {
  const { color: c } = useTheme();
  const [width, setWidth] = useState(320);
  const notes = otherUnitNotes(data);
  if (data.kind === 'none') return notes.length > 0 ? <Notes notes={notes} testID={testID} /> : null;

  const plot: Plot = { width, height: HEIGHT, left: SCALE_WIDTH, right: 14, top: 12, bottom: 12 };
  const placed = place(data, plot);
  const ink = c.action.blue;
  const first = data.points[0]!.reading;
  const last = data.points[data.points.length - 1]!.reading;
  const yAt = (v: number) => plot.top + (plot.height - plot.top - plot.bottom) * (1 - (v - data.yMin) / (data.yMax - data.yMin || 1));
  const summary = chartSummary(data, now);
  const unit = data.unit ? unitLabel(data.unit) : '';

  return (
    <View testID={testID} style={styles.wrap}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${summary}${data.kind === 'one' ? `. ${t('hm.detail.chartFewOne')}` : ''}`}
        testID={`${testID}-plot`}
        style={{ height: HEIGHT }}
        onLayout={(e) => setWidth(Math.max(200, Math.round(e.nativeEvent.layout.width)))}
      >
        <Svg width={width} height={HEIGHT} pointerEvents="none">
          {/* A light value scale: two plain guide lines, no bands and no zones. */}
          <Path d={`M${plot.left} ${yAt(data.yMax)} H${width - plot.right} M${plot.left} ${yAt(data.yMin)} H${width - plot.right}`} stroke={c.bg.divider} strokeWidth={1} fill="none" />
          {data.kind === 'line' ? <Path d={linePath(placed, (p) => p.y)} stroke={ink} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
          {data.kind === 'line' && data.twoLines ? (
            <Path d={linePath(placed, (p) => p.y2)} stroke={ink} strokeWidth={2.5} strokeDasharray="6 5" fill="none" strokeLinejoin="round" strokeLinecap="round" />
          ) : null}
          <G>
            {placed.map((p) => (
              <Circle key={p.id} cx={p.x} cy={p.y} r={4} fill={c.bg.surface} stroke={ink} strokeWidth={2} />
            ))}
            {data.twoLines
              ? placed.map((p) => (p.y2 === null ? null : <Rect key={`${p.id}-d`} x={p.x - 3.5} y={p.y2 - 3.5} width={7} height={7} fill={c.bg.surface} stroke={ink} strokeWidth={2} />))
              : null}
          </G>
        </Svg>
        <Text variant="caption" tabular style={[styles.scale, { top: yAt(data.yMax) - 9, color: c.text.tertiary }]} testID={`${testID}-scale-high`}>
          {t('hm.chart.scaleHigh', { value: data.yMax })}
        </Text>
        <Text variant="caption" tabular style={[styles.scale, { top: yAt(data.yMin) - 9, color: c.text.tertiary }]} testID={`${testID}-scale-low`}>
          {t('hm.chart.scaleLow', { value: data.yMin })}
        </Text>
        {placed.slice(-MAX_TARGETS).map((p) => {
          const point = data.points.find((x) => x.id === p.id)!;
          return (
            <Pressable
              key={p.id}
              testID={`${testID}-point-${p.id}`}
              accessibilityRole="button"
              accessibilityLabel={readingSpoken(point.reading, now)}
              onPress={() => onPoint(point.reading)}
              style={[styles.target, { left: p.x - size.touchMin / 2, top: (p.y2 === null ? p.y : (p.y + p.y2) / 2) - size.touchMin / 2, height: p.y2 === null ? size.touchMin : Math.max(size.touchMin, Math.abs(p.y2 - p.y) + 20) }]}
            />
          );
        })}
      </View>
      <View style={styles.axis} testID={`${testID}-dates`}>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('hm.detail.chartFirstLast', { first: shortDate(first.takenAt, now, first.timeKnown), last: shortDate(last.takenAt, now, last.timeKnown) })}
        </Text>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {unit}
        </Text>
      </View>
      {data.twoLines ? (
        <View testID={`${testID}-legend`} style={styles.legend}>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('hm.chart.legendSystolic')}
          </Text>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('hm.chart.legendDiastolic')}
          </Text>
        </View>
      ) : null}
      {data.kind === 'one' ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID={`${testID}-few`}>
          {t('hm.detail.chartFewOne')}
        </Text>
      ) : (
        <Text variant="caption" style={{ color: c.text.tertiary }}>
          {t('hm.chart.tapPoint')}
        </Text>
      )}
      <Notes notes={notes} testID={testID} />
    </View>
  );
}

function Notes({ notes, testID }: { notes: string[]; testID: string }) {
  const { color: c } = useTheme();
  if (notes.length === 0) return null;
  return (
    <View testID={`${testID}-other-units`} style={styles.legend}>
      {notes.map((n) => (
        <Text key={n} variant="caption" style={{ color: c.text.secondary }}>
          {n}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs },
  scale: { position: 'absolute', left: 0, width: SCALE_WIDTH - 6, textAlign: 'right' },
  target: { position: 'absolute', width: size.touchMin },
  axis: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  legend: { gap: 2 },
});
