// Plan v2 Phase 9 T9: the extra words the HM-01 screens (H1 to H4), Health Details and Implants need on
// top of measurements.ts (T11). Same rules: HM-01 v1.3.3 wording, no high, low or normal anywhere
// (AT-HM-08), no judgement. Merged into the catalog in en.ts. Plurals use a One suffix.
export const measurementUiStrings = {
  // Records home row (R-00, D1: counts, and the newest one's type and date only)
  'hm.row.readingsOne': '1 reading',
  'hm.row.readings': '{count} readings',
  'hm.row.latest': 'Latest: {type} · {date}',
  'hm.row.latestLab': 'Latest: Lab result · {date}',
  'hm.row.labsOne': '1 lab result',
  'hm.row.labs': '{count} lab results',

  // Types in a sentence ("1280 mmHg looks unusual for blood pressure.")
  'hm.typeLower.bloodPressure': 'blood pressure',
  'hm.typeLower.bloodSugar': 'blood sugar',
  'hm.typeLower.weight': 'weight',
  'hm.typeLower.temperature': 'temperature',
  'hm.typeLower.pulse': 'pulse',
  'hm.typeLower.spo2': 'oxygen level (SpO2)',
  'hm.typeLower.other': 'this reading',

  // H1
  'hm.list.loadFailed': 'Your readings didn’t load. Check your connection and try again.',
  'hm.list.offline': 'You’re offline · showing readings saved on this phone.',
  'hm.list.cardA11y': '{type}, latest {value}, {when}, {source}, {count}',
  'hm.list.units': 'Units',

  // H2
  'hm.type.latest': 'Latest reading',
  'hm.type.unitNote': 'Shown in {unit}, as you entered it.',
  'hm.type.chartTitle': 'Chart',
  'hm.type.rangeLabel': 'Range',
  'hm.type.noChart': 'Other readings are listed below. They aren’t charted.',
  'hm.type.historyEmpty': 'No readings in this range yet.',
  'hm.type.showMore': 'Show more',
  'hm.type.loadFailed': 'Your readings didn’t load. Check your connection and try again.',
  'hm.type.otherUnitList': 'Other units',
  'hm.type.timingAll': 'All',
  'hm.chart.tapPoint': 'Tap a point to see the reading.',
  'hm.chart.point': '{value}, {when}, {source}',
  'hm.chart.legendSystolic': 'Upper (systolic): solid line',
  'hm.chart.legendDiastolic': 'Lower (diastolic): dashed line',
  'hm.chart.scaleHigh': '{value}',
  'hm.chart.scaleLow': '{value}',
  'hm.chart.a11y': '{summary}',

  // Reading details sheet (§4)
  'hm.sheet.title': 'Reading',
  'hm.sheet.when': 'Date and time',
  'hm.sheet.dateOnly': 'Date',
  'hm.sheet.timing': 'Timing',
  'hm.sheet.notes': 'Notes',
  'hm.sheet.source': 'Source',
  'hm.sheet.doctorNote': 'Corrected on its record, not here.',
  'hm.sheet.close': 'Close',
  'hm.sheet.deleteFailed': 'Couldn’t delete it. The reading is back in your history.',

  // Sources (§2)
  'hm.source.aDoctor': 'Recorded by a doctor',
  'hm.source.recordedByNoDate': 'Recorded by {doctor}',

  // H3
  'hm.add.valueFor': '{type}, {unit}',
  'hm.add.otherValue': 'Value',
  'hm.add.otherUnit': 'Unit',
  'hm.add.otherNamePlaceholder': 'e.g. Peak flow',
  'hm.add.position': 'Position',
  'hm.add.noType': 'Pick what you measured.',
  'hm.add.changeUnits': 'Not your unit? Change in Units',
  'hm.add.unitIsFixed': 'Your unit for this reading is {unit}. Change it in Units.',
  'hm.add.whenPick': 'Change date and time',
  'hm.add.whenEarlierTitle': 'What time today?',
  'hm.add.whenPickTitle': 'Date and time',
  'hm.add.whenDone': 'Done',
  'hm.add.whenFuture': 'That time is in the future. It was set to now.',
  'hm.add.whenIncomplete': 'Enter the date and the time.',
  'hm.add.saving': 'Saving',
  'hm.add.saveFailed': 'Couldn’t save. Check your connection and try again.',
  'hm.add.timeRefused': 'That time is in the future. Pick a time that has passed.',
  'hm.add.editTitle': 'Edit Reading',
  'hm.add.notEditable': 'This reading came from a doctor’s note. Correct it on its record.',
  'hm.add.savedChanges': 'Reading updated',
  'hm.add.deleted': 'Reading deleted',
  'hm.add.valueInvalid': 'Enter a number.',
  'hm.add.beatsHint': 'beats/min',
  'hm.add.fromRecord': 'From your visit note',

  // Checks (§6, §12.5, §13.3)
  'hm.check.keepBelow': 'Edit the number, or save it as it is.',
  'hm.duplicate.body': 'Same type, value and time. Add it again only if it’s a different reading.',

  // Fix a wrong unit (§12.2, §14.3)
  'hm.unitFix.body': 'This changes the label only. The number stays {value}.',
  'hm.unitFix.currentIs': 'Saved as {unit}',
  'hm.unitFix.save': 'Save Unit',
  'hm.unitFix.useFromNowTitle': 'Use {unit} from now on?',
  'hm.unitFix.failed': 'Couldn’t change it. Check your connection and try again.',

  // H4 Units (§12.1)
  'hm.units.heightDefault': 'Height on Health Details',
  'hm.units.weightDefault': 'Weight on your profile',
  'hm.units.cm': 'cm',
  'hm.units.ftin': 'ft and in',
  'hm.units.kg': 'kg',
  'hm.units.lb': 'lb',
  'hm.units.defaultsNote': 'Where height and weight start on your profile. Saved values stay as you entered them; nothing is converted.',
  'hm.units.notSet': 'Not set yet',
  'hm.units.setByFirst': 'Set by your first reading.',
  'hm.units.bpFixed': 'Blood pressure, pulse and oxygen level have one unit each.',
  'hm.units.loadFailed': 'Your units didn’t load. Check your connection and try again.',
  'hm.units.saveFailed': 'Couldn’t save. Check your connection and try again.',
  'hm.units.row': 'Units for readings',
  'hm.units.rowDetail': 'Weight, blood sugar and temperature',

  // Today quick action
  'hm.quickAdd': 'Add Reading',

  // Health Details (PR-03 v1.2, D12, D13)
  'hm.profile.latestReading': 'Latest reading · {date}',
  'hm.profile.update': 'Update',
  'hm.profile.updateA11y': 'Update weight',
  'hm.profile.lastChanged': 'Last changed {date} · was {was}',
  'hm.profile.wasAddedByYou': '{value} (added by you)',
  'hm.profile.weightSpoken': 'Weight, {value}, {source}',

  // Implants (PR-03 v1.2, D16)
  'hm.implant.fromRecord': 'From your hospital record',
  'hm.implant.fromRecordAt': 'From your hospital record · {hospital}',
  'hm.implant.takenOut': 'Taken out {when}',
  'hm.implant.takenOutNoDate': 'Taken out',
  'hm.implant.whenOutTitle': 'When was it taken out?',
  'hm.implant.whenOutYear': 'Year · optional',
  'hm.implant.whenOutMonth': 'Month · optional',
  'hm.implant.errorOutYear': 'Enter a year from 1900 to this year, or leave it blank.',
  'hm.implant.errorOutFuture': 'That date is in the future.',
  'hm.implant.errorOutBefore': 'That is before it was put in.',
  'hm.implant.errorOutMonthNeedsYear': 'Add the year too, or clear the month.',
  'hm.implant.suggestOne': 'Your hospital record mentions 1 implant',
  'hm.implant.suggestMany': 'Your hospital record mentions {count} implants',
  'hm.implant.review': 'Review',
  'hm.implant.reviewTitle': 'From your hospital records',
  'hm.implant.reviewLead': 'Nothing is added unless you tap Add. Check it first.',
  'hm.implant.add': 'Add',
  'hm.implant.notAnImplant': 'This Isn’t an Implant',
  'hm.implant.dismissedShow': 'Show dismissed ({count})',
  'hm.implant.dismissedHide': 'Hide dismissed ({count})',
  'hm.implant.dismissedTitle': 'Not implants',
  'hm.implant.restoreSuggestion': 'Restore',
  'hm.implant.suggestFailed': 'Couldn’t do that. Check your connection and try again.',
  'hm.implant.suggestionFrom': '{record} · {date}',
  'hm.implant.recordSays': 'Your record says: {wording}',
  'hm.implant.procedureHint': 'Your record lists a procedure on {date}. Fill in the date only if it is right.',
  'hm.implant.noSuggestions': 'No suggestions.',
} as const;
