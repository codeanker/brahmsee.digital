import { makeApp } from '../../util/make-app.js'
import { authorize, authorizeAccount } from './middleware/authorize.js'
import { abrechnungslaufCsv, abrechnungslaufNamenslisten } from './abrechnungslauf.js'
import { veranstaltungBelegungsplan } from './belegungsplan.sheet.js'
import { veranstaltungCrew } from './crew.sheet.js'
import { veranstaltungFehlende } from './fehlende.sheet.js'
import { veranstaltungBuchungen, veranstaltungFinanzplan } from './finanzen.sheet.js'
import { veranstaltungKuechenliste } from './kuechenliste.sheet.js'
import { veranstaltungPhotoArchive } from './photos.archive.js'
import { veranstaltungRechnungsimport } from './rechnungsimport.csv.js'
import { rundmailNichtErreicht } from './rundmail.sheet.js'
import { veranstaltungTeilnehmendenliste } from './teilnehmendenliste.sheet.js'
import { veranstaltungTshirts } from './tshirts.sheet.js'
import { veranstaltungUnterschriftenliste } from './unterschriftenliste.sheet.js'
import { veranstaltungUnvertraeglichkeiten } from './unvertraeglichkeiten.sheet.js'
import { veranstaltungVerpflegung } from './verpflegung.sheet.js'
import { zelteinsaetzeSheet } from './zelteinsaetze.sheet.js'

const exportRouter = makeApp()
  .get('/sheet/teilnehmendenliste', authorize('exporte.adressen'), veranstaltungTeilnehmendenliste)
  .get('/sheet/unterschriftenliste', authorize('exporte.adressen'), veranstaltungUnterschriftenliste)
  .get('/sheet/verpflegung', authorize('exporte.ansehen'), veranstaltungVerpflegung)
  .get('/sheet/fehlende', authorize('exporte.adressen'), veranstaltungFehlende)
  .get('/sheet/belegungsplan', authorize('unterbringung.ansehen'), veranstaltungBelegungsplan)
  .get('/sheet/kuechenliste', authorize('verpflegung.ansehen'), veranstaltungKuechenliste)
  .get('/sheet/unvertraeglichkeiten', authorize('verpflegung.ansehen'), veranstaltungUnvertraeglichkeiten)
  .get('/sheet/rundmail', authorize('exporte.adressen'), rundmailNichtErreicht)
  .get('/sheet/crew', authorize('crew.ansehen'), veranstaltungCrew)
  .get('/sheet/tshirts', authorize('tshirts.ansehen'), veranstaltungTshirts)
  .get('/sheet/zelteinsaetze', authorizeAccount('stammdaten.ansehen'), zelteinsaetzeSheet)
  .get('/archive/photos', authorize('exporte.ansehen'), veranstaltungPhotoArchive)
  .get('/sheet/finanzplan', authorize('finanzen.ansehen'), veranstaltungFinanzplan)
  .get('/sheet/buchungen', authorize('finanzen.ansehen'), veranstaltungBuchungen)
  .get('/csv/abrechnungslauf', authorize('finanzen.ansehen'), abrechnungslaufCsv)
  .get('/archive/namenslisten', authorize('finanzen.ansehen'), abrechnungslaufNamenslisten)
  .get('/csv/rechnungsimport', authorize('exporte.adressen'), veranstaltungRechnungsimport)

export { exportRouter }
