import type { Prisma, ReisekostenStand } from '@prisma/client'
import { TRPCError } from '@trpc/server'
import z from 'zod'

import { dayjs, formatCent } from '@codeanker/helpers'

import config from '../../config.js'
import prisma from '../../prisma.js'
import { defineProtectedMutateProcedure, defineProtectedQueryProcedure } from '../../types/defineProcedure.js'
import logActivity from '../../util/activity.js'
import { mailVorschau } from '../../util/mail.js'
import { hatRechtFuer, heute, requireVeranstaltung } from '../../util/zugriff.js'
import { vorOrt } from '../crew/aufenthalt.js'
import { requireCrewAnmeldung } from '../crew/requireCrew.js'
import { ladeAussehen } from '../email/aussehen.js'
import { baueAutomatisch, ladeText, sendeAutomatisch } from '../email/automatisch.js'
import { mailVeranstaltungSelect } from '../email/werte.js'
import { accountName, personName } from '../finanzen/laden.js'
import { tagSchema } from '../veranstaltung/veranstaltung.schema.js'
import { abgabefrist } from './rechnen.js'
import { ladeSaetze, requireSatz } from './saetze.js'

const recht = 'finanzen.freigeben'
const veranstaltungId = z.string().uuid()

/** Stand einer Person über alle ihre Abrechnungen. Was noch Arbeit macht, zählt zuerst. */
function standVon(freigabe: { erlaubt: boolean; gesendetAm: Date | null; abrechnungen: { stand: ReisekostenStand; ausgezahlt: boolean }[] } | null) {
  if (!freigabe) return 'NICHT_FREIGEGEBEN'
  const hat = (stand: ReisekostenStand) => freigabe.abrechnungen.some((abrechnung) => abrechnung.stand === stand)
  if (hat('EINGEREICHT')) return 'ZU_PRUEFEN'
  if (hat('ZURUECKGEGEBEN')) return 'ZURUECKGEGEBEN'
  if (freigabe.abrechnungen.some(({ stand, ausgezahlt }) => stand === 'FREIGEGEBEN' && !ausgezahlt)) return 'FREIGEGEBEN'
  if (hat('FREIGEGEBEN')) return 'ERSTATTET'
  if (!freigabe.erlaubt) return 'NICHT_FREIGEGEBEN'
  return freigabe.gesendetAm ? 'GESENDET' : 'OHNE_FORMULAR'
}

/** Die ganze Crew mit ihrer Freigabe */
export const reisekostenFreigabenProcedure = defineProtectedQueryProcedure({
  key: 'freigaben',
  recht: 'finanzen.ansehen',
  inputSchema: z.strictObject({ veranstaltungId }),
  async handler({ ctx, input: { veranstaltungId } }) {
    requireVeranstaltung(ctx, 'finanzen.ansehen', veranstaltungId)
    const [{ ende, name }, anmeldungen, saetze] = await Promise.all([
      prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltungId }, select: { ende: true, name: true } }),
      prisma.anmeldung.findMany({
        where: {
          unterveranstaltung: { veranstaltungId, type: 'CREW' },
          OR: [{ status: 'BESTAETIGT' }, { reisekostenfreigabe: { abrechnungen: { some: {} } } }],
        },
        orderBy: [{ person: { firstname: 'asc' } }, { person: { lastname: 'asc' } }, { id: 'asc' }],
        select: {
          id: true,
          accountId: true,
          anreise: true,
          abreise: true,
          uebernachtungsTage: true,
          crewAufgabe: { select: { name: true } },
          person: { select: { id: true, firstname: true, lastname: true, photoId: true, account: { select: { id: true } } } },
          reisekostenfreigabe: {
            include: {
              termine: { orderBy: { datum: 'asc' }, select: { name: true, datum: true } },
              von: accountName,
              abrechnungen: { select: { stand: true, buchung: { select: { auszahlungId: true } } } },
            },
          },
        },
      }),
      ladeSaetze(),
    ])
    const satz = requireSatz(saetze, ende)
    return {
      veranstaltungId,
      name,
      materialJeKm: satz.materialJeKm,
      beispiel: satz.beispiel,
      frist: abgabefrist(ende, satz.frist),
      bearbeitbar: hatRechtFuer(ctx, recht, { veranstaltungId }),
      crew: anmeldungen.map(({ person, accountId, reisekostenfreigabe, crewAufgabe, anreise, abreise, uebernachtungsTage, id }) => {
        const zeit = vorOrt({ anreise, abreise, naechte: uebernachtungsTage })
        const { account, ...rest } = person
        const abrechnungen = (reisekostenfreigabe?.abrechnungen ?? []).map(({ stand, buchung }) => ({
          stand,
          ausgezahlt: !!buchung?.auszahlungId,
        }))
        return {
          anmeldungId: id,
          person: rest,
          aufgabe: crewAufgabe?.name ?? null,
          /** Ohne Konto kann niemand das Formular öffnen */
          hatKonto: accountId !== null || account !== null,
          vorschlag: { hinfahrtAm: zeit?.von ?? null, rueckfahrtAm: zeit?.bis ?? null },
          stand: standVon(reisekostenfreigabe && { ...reisekostenfreigabe, abrechnungen }),
          freigabe: reisekostenfreigabe && {
            erlaubt: reisekostenfreigabe.erlaubt,
            material: reisekostenfreigabe.material,
            transportiert: reisekostenfreigabe.transportiert,
            hinfahrtAm: reisekostenfreigabe.hinfahrtAm,
            rueckfahrtAm: reisekostenfreigabe.rueckfahrtAm,
            termine: reisekostenfreigabe.termine,
            weitereFahrten: reisekostenfreigabe.weitereFahrten,
            nachricht: reisekostenfreigabe.nachricht,
            abgabeBis: reisekostenfreigabe.abgabeBis,
            gesendetAm: reisekostenfreigabe.gesendetAm,
          },
        }
      }),
    }
  },
})

const formularSchema = z.strictObject({
  erlaubt: z.boolean(),
  material: z.boolean(),
  transportiert: z.string().trim().max(200),
  hinfahrtAm: tagSchema.nullable(),
  rueckfahrtAm: tagSchema.nullable(),
  termine: z.array(z.strictObject({ name: z.string().trim().min(1).max(100), datum: tagSchema })).max(20),
  weitereFahrten: z.boolean(),
  nachricht: z.string().trim().max(1000),
  abgabeBis: tagSchema.nullable(),
})

/** Die Daten der Fahrt und die Frist, wie sie ohne eigene Angabe im Formular stehen */
async function vorgabe(anmeldung: Awaited<ReturnType<typeof requireCrewAnmeldung>>) {
  const { ende } = await prisma.veranstaltung.findUniqueOrThrow({
    where: { id: anmeldung.veranstaltungId },
    select: { ende: true },
  })
  const zeit = vorOrt({ ...anmeldung, naechte: anmeldung.uebernachtungsTage })
  const { frist } = requireSatz(await ladeSaetze(), ende)
  return { hinfahrtAm: zeit?.von ?? null, rueckfahrtAm: zeit?.bis ?? null, abgabeBis: abgabefrist(ende, frist) }
}

const notiere = (causerId: string, anmeldungId: string, description: string) =>
  logActivity({ type: 'UPDATE', description, subjectType: 'anmeldung', subjectId: anmeldungId, causerId })

/** Gibt Personen frei oder nimmt die Freigabe zurück, ohne etwas zu verschicken */
export const reisekostenErlaubenProcedure = defineProtectedMutateProcedure({
  key: 'erlauben',
  recht,
  inputSchema: z.strictObject({
    anmeldungIds: z.array(z.string().uuid()).min(1).max(500),
    erlaubt: z.boolean().optional(),
    material: z.boolean().optional(),
  }),
  async handler({ ctx, input: { anmeldungIds, erlaubt, material } }) {
    const anmeldungen = await Promise.all(anmeldungIds.map((id) => requireCrewAnmeldung(ctx, recht, id)))
    for (const anmeldung of anmeldungen) {
      const daten = { ...(erlaubt === undefined ? {} : { erlaubt }), ...(material === undefined ? {} : { material }) }
      await prisma.reisekostenfreigabe.upsert({
        where: { anmeldungId: anmeldung.id },
        create: { anmeldungId: anmeldung.id, vonId: ctx.accountId, ...(await vorgabe(anmeldung)), ...daten },
        update: { ...daten, vonId: ctx.accountId },
      })
      if (erlaubt !== undefined) {
        await notiere(ctx.accountId, anmeldung.id, erlaubt ? 'Für Reisekosten freigegeben' : 'Freigabe für Reisekosten zurückgenommen')
      }
    }
  },
})

/** Speichert die Angaben für das persönliche Formular */
export const reisekostenFormularSpeichernProcedure = defineProtectedMutateProcedure({
  key: 'formularSpeichern',
  recht,
  inputSchema: z.strictObject({ anmeldungId: z.string().uuid(), daten: formularSchema }),
  async handler({ ctx, input: { anmeldungId, daten } }) {
    await requireCrewAnmeldung(ctx, recht, anmeldungId)
    const { termine, transportiert, nachricht, ...rest } = daten
    if (rest.hinfahrtAm && rest.rueckfahrtAm && rest.rueckfahrtAm < rest.hinfahrtAm) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Die Rückfahrt liegt vor der Hinfahrt.' })
    }
    const data = { ...rest, transportiert: transportiert || null, nachricht: nachricht || null, vonId: ctx.accountId }
    await prisma.$transaction(async (tx) => {
      const { id } = await tx.reisekostenfreigabe.upsert({
        where: { anmeldungId },
        create: { anmeldungId, ...data },
        update: data,
      })
      await tx.reisekostenTermin.deleteMany({ where: { freigabeId: id } })
      await tx.reisekostenTermin.createMany({ data: termine.map((termin) => ({ ...termin, freigabeId: id })) })
    })
    await notiere(ctx.accountId, anmeldungId, 'Reisekostenformular geändert')
  },
})

const mailSelect = {
  id: true,
  anmeldungId: true,
  material: true,
  transportiert: true,
  nachricht: true,
  abgabeBis: true,
  anmeldung: {
    select: {
      accountId: true,
      person: { select: { firstname: true, lastname: true, email: true, account: { select: { id: true } } } },
      unterveranstaltung: {
        select: { veranstaltung: { select: mailVeranstaltungSelect } },
      },
    },
  },
} satisfies Prisma.ReisekostenfreigabeSelect

type Empfang = Prisma.ReisekostenfreigabeGetPayload<{ select: typeof mailSelect }>
type Mailangaben = Pick<Empfang, 'material' | 'transportiert' | 'nachricht' | 'abgabeBis'>

async function mailWerte(empfang: Empfang, angaben: Mailangaben = empfang) {
  const { person, unterveranstaltung } = empfang.anmeldung
  const { veranstaltung } = unterveranstaltung
  const satz = requireSatz(await ladeSaetze(), veranstaltung.ende)
  return {
    texte: {
      vorname: person.firstname,
      gliederung: 'Schleswig-Holstein',
      anlassDerFahrt: angaben.material
        ? `Du hast bei „${veranstaltung.name}“ Material gefahren. Dafür kannst du deine Kilometer abrechnen.`
        : `Du kannst deine Fahrten zu „${veranstaltung.name}“ abrechnen.`,
      transportiert: (angaben.material && angaben.transportiert) || '',
      satz: angaben.material ? `${formatCent(satz.materialJeKm)} je km` : 'Kilometerpauschale laut Reisekostenordnung',
      abgabeBis: angaben.abgabeBis ? dayjs(angaben.abgabeBis).format('D. MMMM YYYY') : '',
      nachricht: angaben.nachricht ?? '',
    },
    links: { FORMULAR: `${config.clientUrl}/reisekosten/${empfang.id}` },
    grund: `Du bekommst diese E-Mail, weil du bei „${veranstaltung.name}“ in der Crew bist. Das Formular gilt nur für dich.`,
  }
}

/** Verschickt den Link zum Formular. Wer kein Konto hat, bekommt nichts und steht in der Antwort. */
export const reisekostenFormularSendenProcedure = defineProtectedMutateProcedure({
  key: 'formularSenden',
  recht,
  inputSchema: z.strictObject({ veranstaltungId, anmeldungIds: z.array(z.string().uuid()).min(1).max(500) }),
  async handler({ ctx, input: { veranstaltungId, anmeldungIds } }) {
    requireVeranstaltung(ctx, recht, veranstaltungId)
    const freigaben = await prisma.reisekostenfreigabe.findMany({
      where: {
        erlaubt: true,
        anmeldung: { id: { in: anmeldungIds }, status: 'BESTAETIGT', unterveranstaltung: { veranstaltungId, type: 'CREW' } },
      },
      select: mailSelect,
    })
    if (!(await ladeText(veranstaltungId, 'REISEKOSTENFORMULAR')).aktiv) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Diese E-Mail ist unter „E-Mails“ abgeschaltet.' })
    }
    const ohneKonto: string[] = []
    let verschickt = 0
    for (const freigabe of freigaben) {
      const { accountId, person } = freigabe.anmeldung
      if (accountId === null && person.account === null) {
        ohneKonto.push(personName(person))
        continue
      }
      const verschicktAn = await sendeAutomatisch({
        anlass: 'REISEKOSTENFORMULAR',
        veranstaltungId,
        an: person.email,
        werte: await mailWerte(freigabe),
      })
      if (!verschicktAn) continue
      await prisma.reisekostenfreigabe.update({ where: { id: freigabe.id }, data: { gesendetAm: new Date() } })
      await notiere(ctx.accountId, freigabe.anmeldungId, 'Reisekostenformular verschickt')
      verschickt++
    }
    return { verschickt, ohneKonto }
  },
})

/** So sieht die E-Mail mit den Angaben aus, die gerade in der Blende stehen */
export const reisekostenFormularVorschauProcedure = defineProtectedQueryProcedure({
  key: 'formularVorschau',
  recht,
  inputSchema: z.strictObject({
    anmeldungId: z.string().uuid(),
    daten: formularSchema.pick({ material: true, transportiert: true, nachricht: true, abgabeBis: true }),
  }),
  async handler({ ctx, input: { anmeldungId, daten } }) {
    await requireCrewAnmeldung(ctx, recht, anmeldungId)
    const anmeldung = await prisma.anmeldung.findUniqueOrThrow({
      where: { id: anmeldungId },
      select: mailSelect.anmeldung.select,
    })
    const { veranstaltung } = anmeldung.unterveranstaltung
    const { variables, subject, template, rahmen } = baueAutomatisch(
      await ladeText(veranstaltung.id, 'REISEKOSTENFORMULAR'),
      veranstaltung,
      await ladeAussehen(veranstaltung.id),
      await mailWerte({ id: 'vorschau', anmeldungId, anmeldung, ...daten }, daten)
    )
    return { html: (await mailVorschau(template, { ...variables, subject }, rahmen)) ?? '' }
  },
})

/** Letzter Tag zum Einreichen, ohne Frist leer */
export const istAbgelaufen = (abgabeBis: Date | null) => abgabeBis !== null && abgabeBis < heute()
