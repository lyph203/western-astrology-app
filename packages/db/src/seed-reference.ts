import {
  ASTRO_ELEMENTS_LIST,
  INTENT_WEIGHTS_LIST,
  MAJOR_ASPECTS_LIST,
  NUMEROLOGY_MATRIX_LIST,
  PLANETARY_DAYS,
  PLANETS_LIST,
  WHOLE_SIGN_HOUSES,
  ZODIAC_SIGNS
} from '@western-astro/core';
import type { WesternAstroDb } from './client.js';
import {
  refAstroElements,
  refIntentWeights,
  refMajorAspects,
  refNumerologyNumbers,
  refPlanetaryDays,
  refPlanets,
  refWholeSignHouses,
  refZodiacSigns
} from './schema.js';

export interface SeedReferenceSummary {
  readonly refAstroElements: number;
  readonly refPlanets: number;
  readonly refZodiacSigns: number;
  readonly refPlanetaryDays: number;
  readonly refMajorAspects: number;
  readonly refNumerologyNumbers: number;
  readonly refIntentWeights: number;
  readonly refWholeSignHouses: number;
}

export async function seedReferenceTables(db: WesternAstroDb): Promise<SeedReferenceSummary> {
  // 1. ref_astro_elements
  for (const el of ASTRO_ELEMENTS_LIST) {
    await db
      .insert(refAstroElements)
      .values({
        element: el.element,
        nameVi: el.nameVi,
        counterElement: el.counterElement,
        colorsJson: [...el.colors],
        lightingVi: el.lightingVi,
        materialsVi: el.materialsVi,
        spaceActionsVi: [...el.spaceActionsVi]
      })
      .onConflictDoUpdate({
        target: refAstroElements.element,
        set: {
          nameVi: el.nameVi,
          counterElement: el.counterElement,
          colorsJson: [...el.colors],
          lightingVi: el.lightingVi,
          materialsVi: el.materialsVi,
          spaceActionsVi: [...el.spaceActionsVi]
        }
      });
  }

  // 2. ref_planets
  for (const p of PLANETS_LIST) {
    const dignitiesJson = {
      domicileSigns: [...p.domicileSigns],
      exaltationSign: p.exaltationSign,
      detrimentSigns: [...p.detrimentSigns],
      fallSign: p.fallSign,
      retrogradeTier: p.retrogradeTier
    };
    await db
      .insert(refPlanets)
      .values({
        id: p.id,
        nameVi: p.nameVi,
        tier: p.tier,
        chaldeanIdx: p.chaldeanIdx,
        weekday: p.weekday,
        element: p.element,
        dignitiesJson,
        planetaryNumbers: [...p.planetaryNumbers],
        colorsJson: [...p.colors]
      })
      .onConflictDoUpdate({
        target: refPlanets.id,
        set: {
          nameVi: p.nameVi,
          tier: p.tier,
          chaldeanIdx: p.chaldeanIdx,
          weekday: p.weekday,
          element: p.element,
          dignitiesJson,
          planetaryNumbers: [...p.planetaryNumbers],
          colorsJson: [...p.colors]
        }
      });
  }

  // 3. ref_zodiac_signs
  for (const z of ZODIAC_SIGNS) {
    await db
      .insert(refZodiacSigns)
      .values({
        id: z.id,
        signCode: z.signId,
        nameVi: z.nameVi,
        element: z.element,
        modality: z.modality,
        polarity: z.polarity,
        classicalRuler: z.classicalRuler,
        modernCoRuler: z.modernCoRuler,
        colorsJson: [...z.colors]
      })
      .onConflictDoUpdate({
        target: refZodiacSigns.id,
        set: {
          signCode: z.signId,
          nameVi: z.nameVi,
          element: z.element,
          modality: z.modality,
          polarity: z.polarity,
          classicalRuler: z.classicalRuler,
          modernCoRuler: z.modernCoRuler,
          colorsJson: [...z.colors]
        }
      });
  }

  // 4. ref_planetary_days
  for (const d of PLANETARY_DAYS) {
    await db
      .insert(refPlanetaryDays)
      .values({
        weekday: d.weekday,
        weekdayNameVi: d.weekdayNameVi,
        rulerPlanet: d.rulerPlanet,
        element: d.element,
        dayNumbers: [...d.dayNumbers],
        colorsJson: [...d.colors]
      })
      .onConflictDoUpdate({
        target: refPlanetaryDays.weekday,
        set: {
          weekdayNameVi: d.weekdayNameVi,
          rulerPlanet: d.rulerPlanet,
          element: d.element,
          dayNumbers: [...d.dayNumbers],
          colorsJson: [...d.colors]
        }
      });
  }

  // 5. ref_major_aspects
  for (const a of MAJOR_ASPECTS_LIST) {
    await db
      .insert(refMajorAspects)
      .values({
        aspectType: a.aspectType,
        nameVi: a.nameVi,
        angleDeg: a.angleDeg,
        defaultOrb: a.defaultOrb.toFixed(1),
        luminaryBonusOrb: a.luminaryBonusOrb.toFixed(1),
        polarity: a.polarity,
        baseScoreWeight: a.baseScoreWeight
      })
      .onConflictDoUpdate({
        target: refMajorAspects.aspectType,
        set: {
          nameVi: a.nameVi,
          angleDeg: a.angleDeg,
          defaultOrb: a.defaultOrb.toFixed(1),
          luminaryBonusOrb: a.luminaryBonusOrb.toFixed(1),
          polarity: a.polarity,
          baseScoreWeight: a.baseScoreWeight
        }
      });
  }

  // 6. ref_numerology_numbers
  for (const n of NUMEROLOGY_MATRIX_LIST) {
    await db
      .insert(refNumerologyNumbers)
      .values({
        num: n.num,
        linkedPlanet: n.linkedPlanet,
        keywordsVi: n.keywordsVi,
        harmoniousWith: [...n.harmoniousWith],
        challengingWith: [...n.challengingWith],
        colorsJson: [...n.colors]
      })
      .onConflictDoUpdate({
        target: refNumerologyNumbers.num,
        set: {
          linkedPlanet: n.linkedPlanet,
          keywordsVi: n.keywordsVi,
          harmoniousWith: [...n.harmoniousWith],
          challengingWith: [...n.challengingWith],
          colorsJson: [...n.colors]
        }
      });
  }

  // 7. ref_intent_weights
  for (const w of INTENT_WEIGHTS_LIST) {
    await db
      .insert(refIntentWeights)
      .values({
        intent: w.intent,
        planetaryDayWeight: w.planetaryDayWeight.toFixed(2),
        transitsWeight: w.transitsWeight.toFixed(2),
        elementalWeight: w.elementalWeight.toFixed(2),
        numerologyWeight: w.numerologyWeight.toFixed(2),
        favoredPlanets: [...w.favoredPlanets],
        favoredNumbers: [...w.favoredNumbers],
        vocMoonPenalty: w.vocMoonPenalty
      })
      .onConflictDoUpdate({
        target: refIntentWeights.intent,
        set: {
          planetaryDayWeight: w.planetaryDayWeight.toFixed(2),
          transitsWeight: w.transitsWeight.toFixed(2),
          elementalWeight: w.elementalWeight.toFixed(2),
          numerologyWeight: w.numerologyWeight.toFixed(2),
          favoredPlanets: [...w.favoredPlanets],
          favoredNumbers: [...w.favoredNumbers],
          vocMoonPenalty: w.vocMoonPenalty
        }
      });
  }

  // 8. ref_whole_sign_houses
  for (const h of WHOLE_SIGN_HOUSES) {
    await db
      .insert(refWholeSignHouses)
      .values({
        houseNumber: h.houseNumber,
        domainVi: h.domainVi,
        primaryIntents: [...h.primaryIntents],
        visibilityAxis: h.visibilityAxis
      })
      .onConflictDoUpdate({
        target: refWholeSignHouses.houseNumber,
        set: {
          domainVi: h.domainVi,
          primaryIntents: [...h.primaryIntents],
          visibilityAxis: h.visibilityAxis
        }
      });
  }

  return {
    refAstroElements: ASTRO_ELEMENTS_LIST.length,
    refPlanets: PLANETS_LIST.length,
    refZodiacSigns: ZODIAC_SIGNS.length,
    refPlanetaryDays: PLANETARY_DAYS.length,
    refMajorAspects: MAJOR_ASPECTS_LIST.length,
    refNumerologyNumbers: NUMEROLOGY_MATRIX_LIST.length,
    refIntentWeights: INTENT_WEIGHTS_LIST.length,
    refWholeSignHouses: WHOLE_SIGN_HOUSES.length
  };
}
