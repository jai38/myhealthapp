// Plan v2 Phase 9 T11: HM-01 Health Measurements (H1 list, H2 one type, H3 Add Reading, H4 Units, the
// unusual-value check, lab results and the simple charts). Words come from HM-01 v1.3.3 (§16 final
// wording, which overrides earlier sections) and §11 to §15. No high, low or normal wording anywhere
// (AT-HM-08). Merged into the catalog in en.ts. Plurals use a One suffix.
export const measurementStrings = {
  // ---- H1: list ----
  'hm.title': 'Health Measurements',
  'hm.addReading': '+ Add Reading',
  'hm.addReadingButton': 'Add Reading',
  'hm.search': 'Search',
  'hm.yourReadings': 'Your readings',
  'hm.empty.body': 'Add one from a home device. Results from your lab reports appear here once you confirm them.',
  'hm.readingsCount.one': '1 reading',
  'hm.readingsCount.other': '{count} readings',
  'hm.labResults': 'Lab results',
  'hm.labEmpty': 'Upload a lab report and confirm the results to see them here.',
  'hm.addHealthRecord': 'Add Health Record',
  'hm.seeAllTests': 'See all tests ({count})',
  'hm.searchTests': 'Search by test name',

  // ---- Reading types (§3, §13, §14, §16) ----
  'hm.type.bloodPressure': 'Blood pressure',
  'hm.type.bloodSugar': 'Blood sugar',
  'hm.type.weight': 'Weight',
  'hm.type.temperature': 'Temperature',
  'hm.type.pulse': 'Pulse (heart rate)',
  'hm.type.spo2': 'Oxygen level (SpO2)',
  'hm.type.other': 'Other',
  'hm.bp.upper': 'Upper (systolic)',
  'hm.bp.lower': 'Lower (diastolic)',
  'hm.bp.pulseOptional': 'Pulse (optional)',
  'hm.unit.mmHg': 'mmHg',
  'hm.unit.mgdL': 'mg/dL',
  'hm.unit.mmolL': 'mmol/L',
  'hm.unit.kg': 'kg',
  'hm.unit.lb': 'lb',
  'hm.unit.celsius': '°C',
  'hm.unit.fahrenheit': '°F',
  'hm.unit.bpm': 'beats/min',
  'hm.unit.percent': '%',
  'hm.unit.shownAs': 'Shown in {unit}, as you entered it.',
  'hm.pulseFromBp': 'From BP reading',

  // ---- H3: Add Reading ----
  'hm.add.title': 'Add Reading',
  'hm.add.type': 'Type',
  'hm.add.value': 'Value',
  'hm.add.when': 'Date and time *',
  'hm.add.whenNow': 'Now',
  'hm.add.whenEarlierToday': 'Earlier today',
  'hm.add.whenYesterday': 'Yesterday',
  'hm.add.timing': 'Timing',
  'hm.add.notes': 'Notes',
  'hm.add.other': 'Name of what was measured',
  'hm.add.saveAndAddAnother': 'Save & Add Another',
  'hm.add.save': 'Save',
  'hm.add.saved': '{type} added · {value}',
  'hm.add.undo': 'Undo',
  'hm.discard.title': 'Discard this reading? What you’ve entered won’t be saved.',
  'hm.discard.discard': 'Discard',
  'hm.discard.keepEditing': 'Keep Editing',

  // ---- Timing / context (§5, §13 item 10) ----
  'hm.context.fasting': 'Fasting',
  'hm.context.beforeMeal': 'Before a meal',
  'hm.context.afterMeal': 'After a meal (about 2 h)',
  'hm.context.anyOtherTime': 'Any other time',
  'hm.context.bedtime': 'Bedtime',
  'hm.context.sitting': 'Sitting',
  'hm.context.standing': 'Standing',
  'hm.context.lyingDown': 'Lying down',
  'hm.context.whenTaken': 'When was this taken?',

  // ---- §6 and §12: checks (typo checks, never a judgement) ----
  'hm.check.title': 'Check this number.',
  'hm.check.unusual': '{value} looks unusual for {type}.',
  'hm.check.order': 'Check the order: the first number is usually the higher one.',
  'hm.check.weightChange': 'This is very different from your last reading ({last}). Check the number.',
  'hm.check.edit': 'Edit',
  'hm.check.saveAnyway': 'Save Anyway',
  'hm.duplicate.title': 'You already added this reading.',
  'hm.duplicate.addAnyway': 'Add Anyway',
  'hm.duplicate.cancel': 'Cancel',

  // ---- H2: one type ----
  'hm.detail.history': 'History',
  'hm.detail.chart': 'Chart',
  'hm.detail.chartRange1M': '1M',
  'hm.detail.chartRange3M': '3M',
  'hm.detail.chartRange1Y': '1Y',
  'hm.detail.chartRangeAll': 'All',
  'hm.detail.chartFewOne': 'Add more readings to see a line.',
  'hm.detail.chartOtherUnit': 'Readings in {other} aren’t shown in this {unit} chart.',
  'hm.detail.chartSummary': '{count} readings from {from} to {to}; latest {latest}',
  'hm.detail.chartFirstLast': 'First {first} · Last {last}',
  'hm.detail.chartSystolic': 'Upper (systolic)',
  'hm.detail.chartDiastolic': 'Lower (diastolic)',
  'hm.detail.contextFilter': 'Timing',
  'hm.detail.open': 'Open Source Record',
  'hm.detail.edit': 'Edit',
  'hm.detail.delete': 'Delete',
  'hm.detail.fixUnit': 'Fix a wrong unit',
  'hm.detail.latest': 'Latest',

  // ---- Source labels (§2) ----
  'hm.source.addedByYou': 'Added by you',
  'hm.source.fromLab': 'From {lab} · report {date}',
  'hm.source.recordedBy': 'Recorded by {doctor} · {date}',

  // ---- Delete and unit fixes (§12, §14) ----
  'hm.delete.title': 'Delete this reading? It will be removed from your history and chart.',
  'hm.delete.confirm': 'Delete',
  'hm.delete.cancel': 'Cancel',
  'hm.unitFix.title': 'Fix a wrong unit',
  'hm.unitFix.useFromNow': 'Use {unit} from now on?',
  'hm.unitFix.yes': 'Yes',
  'hm.unitFix.no': 'No',

  // ---- Weight rule (§11.2, §12.5) ----
  'hm.weight.notAdded': 'Not added',

  // ---- H4: Units ----
  'hm.units.title': 'Units',
  'hm.units.weight': 'Weight',
  'hm.units.bloodSugar': 'Blood sugar',
  'hm.units.temperature': 'Temperature',

  // ---- Lab results (§3, §11.1, §12.4, §13.4, §14.6, §15) ----
  'hm.lab.asPrinted': 'As printed',
  'hm.lab.range': 'Lab range {range}',
  'hm.lab.flagHigh': 'H · High, as marked by the lab',
  'hm.lab.flagShort': 'H · from the lab',
  'hm.lab.sensitive': 'Sensitive result · tap to view',
  'hm.lab.rangeNote': 'Each result shows its own lab’s range.',
  'hm.lab.openReport': 'Open Source Report',
  'hm.lab.sameTestAs': 'Same test as…',
  'hm.lab.sameTestQuestion': 'Which test is the same as {name}?',
  'hm.lab.joinQuestion': 'Join {name} with which test?',
  'hm.lab.onlyIfSame': 'Only join if it’s the same test.',
  'hm.lab.separate': 'Separate Tests',
  'hm.lab.resultCount.one': '1 result',
  'hm.lab.resultCount.other': '{count} results',

} as const;
