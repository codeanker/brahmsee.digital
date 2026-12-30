import { makeApp } from '../../util/make-app.js'
import { authorize } from './middleware/authorize.js'
import { veranstaltungFehlende } from './fehlende.sheet.js'
import { veranstaltungPhotoArchive } from './photos.archive.js'
import { veranstaltungRechnungsimport } from './rechnungsimport.csv.js'
import { veranstaltungTeilnehmendenliste } from './teilnehmendenliste.sheet.js'
import { veranstaltungUnterschriftenliste } from './unterschriftenliste.sheet.js'
import { veranstaltungVerpflegung } from './verpflegung.sheet.js'

const exportRouter = makeApp()
  .get('/sheet/teilnehmendenliste', authorize('exporte.adressen'), veranstaltungTeilnehmendenliste)
  .get('/sheet/unterschriftenliste', authorize('exporte.adressen'), veranstaltungUnterschriftenliste)
  .get('/sheet/verpflegung', authorize('exporte.ansehen'), veranstaltungVerpflegung)
  .get('/sheet/fehlende', authorize('exporte.adressen'), veranstaltungFehlende)
  .get('/archive/photos', authorize('exporte.ansehen'), veranstaltungPhotoArchive)
  .get('/csv/rechnungsimport', authorize('exporte.adressen'), veranstaltungRechnungsimport)

export { exportRouter }
