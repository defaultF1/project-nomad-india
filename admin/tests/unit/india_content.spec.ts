import * as assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  EMERGENCY_GROUP_ORDER,
  EMERGENCY_NUMBERS_IN,
} from '../../constants/emergency_numbers_in.js'
import {
  INDIA_LANGUAGES,
  INDIA_STRINGS_EN,
  INDIA_TRANSLATIONS,
  hasTranslation,
  t,
} from '../../constants/emergency_i18n.js'
import { FIRST_AID_MANUALS, findFirstAidManual } from '../../constants/first_aid_manuals.js'

test('every emergency number is dialable, grouped, sourced and has an English label', () => {
  const keys = new Set<string>()
  for (const entry of EMERGENCY_NUMBERS_IN) {
    assert.match(entry.dial, /^\d{3,11}$/, `${entry.labelKey} dial`)
    assert.equal(
      entry.number.replace(/\D/g, ''),
      entry.dial,
      `${entry.labelKey} number matches dial`
    )
    assert.ok(EMERGENCY_GROUP_ORDER.includes(entry.group))
    assert.match(entry.source, /^https:\/\//)
    assert.equal(INDIA_STRINGS_EN[entry.labelKey], entry.label, `${entry.labelKey} English label`)
    assert.equal(keys.has(entry.labelKey), false, `${entry.labelKey} is unique`)
    keys.add(entry.labelKey)
  }
})

test('the core numbers are the ones India actually uses', () => {
  const byKey = Object.fromEntries(EMERGENCY_NUMBERS_IN.map((e) => [e.labelKey, e.number]))
  assert.equal(byKey.all, '112')
  assert.equal(byKey.police, '100')
  assert.equal(byKey.fire, '101')
  assert.equal(byKey.ambulance, '108')
  // 102 is the maternal and infant ambulance, not the police.
  assert.equal(byKey.maternal, '102')
})

test('English plus all 22 scheduled languages are offered', () => {
  assert.equal(INDIA_LANGUAGES.length, 23)
  assert.equal(new Set(INDIA_LANGUAGES.map((l) => l.code)).size, 23)
  for (const lang of INDIA_LANGUAGES) {
    if (lang.code === 'en') continue
    assert.ok(INDIA_TRANSLATIONS[lang.code], `${lang.english} has translations`)
  }
})

test('complete languages translate every key; partial ones fall back to English', () => {
  const keys = Object.keys(INDIA_STRINGS_EN)
  for (const lang of INDIA_LANGUAGES) {
    if (lang.code === 'en') continue
    const table = INDIA_TRANSLATIONS[lang.code]
    for (const key of Object.keys(table)) {
      assert.ok(key in INDIA_STRINGS_EN, `${lang.code}.${key} is a known key`)
      assert.ok(table[key].trim().length > 0)
    }
    if (lang.complete) {
      for (const key of keys) assert.ok(table[key], `${lang.code} is missing ${key}`)
    }
  }
  assert.equal(t('hi', 'police'), 'पुलिस')
  assert.equal(t('sat', 'consumer'), 'Consumer helpline')
  assert.equal(hasTranslation('sat', 'consumer'), false)
  assert.equal(t('en', 'police'), 'Police')
  assert.equal(t('xx', 'police'), 'Police')
})

test('first aid manuals point at publisher servers and are not bundled', () => {
  assert.ok(FIRST_AID_MANUALS.length >= 2)
  for (const manual of FIRST_AID_MANUALS) {
    assert.match(manual.id, /^[a-z0-9-]+$/)
    assert.match(manual.url, /^https:\/\/.+\.pdf$/)
    assert.match(manual.sourcePage, /^https:\/\//)
    assert.equal(findFirstAidManual(manual.id), manual)
  }
  assert.equal(findFirstAidManual('../../etc/passwd'), undefined)
})
